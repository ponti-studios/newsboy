import { z } from "zod";

import {
  insertScramble,
  listDailyWords,
  listRecentStories,
  listScramblesSince,
} from "../data/scramble.server";
import {
  getConfiguredMaxTokens,
  getConfiguredReasoningEffort,
  getSystemPromptForGame,
} from "../generation/candidate-generator.server";
import { containsPromptControlText } from "../generation/candidate-validation";
import { fetchFeedItems } from "../generation/ingest.server";
import {
  chatCompletion,
  getConfiguredTextModel,
  type ChatReasoningEffort,
} from "../infrastructure/ai";
import { createLogger } from "../logger.server";
import { addDaysToDateKey } from "../puzzle/date";
import { composeScrambleWords } from "./compose";
import { normalizeLetters, SCRAMBLES_PER_DAY } from "./rules";
import type { ScrambleSource, ScrambleWord } from "./types";

const logger = createLogger();
const DRAFT_PROMPT_PATH = "src/prompts/scramble-generation.md";
const REVIEW_PROMPT_PATH = "src/prompts/scramble-review.md";
/** BBC's editorial ranking first; the sections only top it up to a full day. */
export const FEEDS = [
  "https://feeds.bbci.co.uk/news/rss.xml",
  "https://feeds.bbci.co.uk/news/world/rss.xml",
  "https://feeds.bbci.co.uk/news/business/rss.xml",
  "https://feeds.bbci.co.uk/news/technology/rss.xml",
  "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml",
  "https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml",
];
const MAX_STORIES = 60;
const FRESH_HOURS = 48;
const REPEAT_WINDOW_DAYS = 30;
/** This many numbers failing in a row means something's wrong, not bad luck. */
const MAX_FAILURES_IN_A_ROW = 3;
const MAX_ATTEMPTS = 3;
const MAX_CLUE_LENGTH = 100;
const CANDIDATES_PER_ATTEMPT = 5;

const candidateSchema = z.object({
  finalAnswer: z.string(),
  clue: z.string(),
  /** The number of the article the clue is about, as offered in the prompt. */
  article: z.number().int(),
});
const reviewSchema = z.object({
  guess: z.string(),
  ordinaryWord: z.boolean(),
  familyFriendly: z.boolean(),
  playful: z.boolean(),
});

export type ScrambleCandidate = z.infer<typeof candidateSchema>;

export type ScrambleRejection =
  | "malformed"
  | "not-6-to-8-letters"
  | "already-used"
  | "unknown-article"
  | "clue-empty-or-too-long"
  | "clue-gives-answer-away"
  | "clue-gives-daily-word-away"
  | "clue-unsafe"
  | "no-word-set"
  | "solver-got-another-word"
  | "not-an-ordinary-word"
  | "not-family-friendly"
  | "clue-too-plain";

interface ScramblePick {
  finalAnswer: string;
  clue: string;
  source: ScrambleSource;
  words: ScrambleWord[];
}

/** Everything code can check for free, before paying for a review. */
export function checkCandidate(
  candidate: ScrambleCandidate,
  offered: readonly ScrambleSource[],
  excluded: ReadonlySet<string>,
  random: () => number = Math.random,
  /** The date's Daily Word answers, which this puzzle mustn't hand over. */
  dailyWords: ReadonlySet<string> = new Set(),
): { pick: ScramblePick } | { rejected: ScrambleRejection } {
  const answer = candidate.finalAnswer.trim();
  if (!/^[a-z]{6,8}$/i.test(answer)) return { rejected: "not-6-to-8-letters" };
  const finalAnswer = answer.toUpperCase();
  if (excluded.has(finalAnswer)) return { rejected: "already-used" };
  const article = offered[candidate.article - 1];
  if (!article) return { rejected: "unknown-article" };
  const clue = candidate.clue.trim();
  if (!clue || clue.length > MAX_CLUE_LENGTH) return { rejected: "clue-empty-or-too-long" };
  // The stem catches plurals and tenses. Word by word, so it can't match across a space.
  const stem = finalAnswer.slice(0, 5);
  if (clue.split(/\s+/).some((word) => normalizeLetters(word).includes(stem))) {
    return { rejected: "clue-gives-answer-away" };
  }
  if (clue.split(/\s+/).some((word) => dailyWords.has(normalizeLetters(word)))) {
    return { rejected: "clue-gives-daily-word-away" };
  }
  if (containsPromptControlText(clue)) return { rejected: "clue-unsafe" };
  const words = composeScrambleWords(finalAnswer, random, dailyWords);
  if (!words) return { rejected: "no-word-set" };
  return { pick: { finalAnswer, clue, source: { title: article.title, url: article.url }, words } };
}

export interface Story extends ScrambleSource {
  description: string;
}

/** Recent written stories from the feeds, in rank order, without repeats. */
export async function topStories(now: Date): Promise<Story[]> {
  const cutoff = now.getTime() - FRESH_HOURS * 3_600_000;
  const feeds = await Promise.allSettled(FEEDS.map((feed) => fetchFeedItems(feed)));
  const stories = new Map<string, Story>();
  for (const feed of feeds) {
    if (feed.status === "rejected") {
      logger.warn({ event: "scramble.feed.failed", error: String(feed.reason) }, "feed failed");
      continue;
    }
    for (const { title, description, link, pubDate } of feed.value) {
      const url = link.split(/[?#]/)[0];
      // Live pages and clips have too little text to clue from.
      if (!url.includes("/articles/") || !(Date.parse(pubDate) >= cutoff)) continue;
      if (!stories.has(url)) stories.set(url, { url, title, description });
    }
  }
  return [...stories.values()].slice(0, MAX_STORIES);
}

export async function askModel(promptPath: string, input: object, name: string, schema: object) {
  const reasoningEffort = getConfiguredReasoningEffort();
  let costUsd = 0;
  // Small models now and then pad the reply with blank space until it's cut off, so ask twice.
  for (let attempt = 1; ; attempt++) {
    const response = await chatCompletion({
      messages: [
        { role: "system", content: getSystemPromptForGame({ systemPromptPath: promptPath }) },
        { role: "user", content: JSON.stringify(input) },
      ],
      maxTokens: getConfiguredMaxTokens(),
      ...(reasoningEffort ? { reasoningEffort: reasoningEffort as ChatReasoningEffort } : {}),
      responseFormat: { type: "json_schema", jsonSchema: { name, schema, strict: true } },
    });
    costUsd += response.usage?.cost ?? 0;
    const content = response.choices?.[0]?.message?.content;
    try {
      if (typeof content !== "string" || !content) throw new Error("LLM returned empty content");
      const cleaned = content.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
      return { json: JSON.parse(cleaned) as unknown, costUsd };
    } catch (error) {
      if (attempt === 2) throw error;
      logger.warn({ event: "generation.reply.unreadable", name }, "asking the model again");
    }
  }
}

/** A schema that only lets the model name an article it was actually given. */
function draftJsonSchema(articleCount: number) {
  return z.toJSONSchema(
    z.object({
      candidates: z
        .array(
          candidateSchema.extend({
            article: z.literal(Array.from({ length: articleCount }, (_, i) => i + 1)),
          }),
        )
        .min(CANDIDATES_PER_ATTEMPT)
        .max(CANDIDATES_PER_ATTEMPT),
    }),
  );
}

/**
 * A blind play-test: a second call sees only what a player sees, so a clue that
 * can't be solved, or letters that spell something better, never gets published.
 */
async function review(pick: ScramblePick) {
  const { json, costUsd } = await askModel(
    REVIEW_PROMPT_PATH,
    {
      clue: pick.clue,
      // Alphabetical order gives nothing away.
      letters: [...pick.finalAnswer].sort().join(""),
    },
    "scramble_review",
    z.toJSONSchema(reviewSchema),
  );
  const verdict = reviewSchema.parse(json);
  const rejected: ScrambleRejection | null =
    normalizeLetters(verdict.guess) !== pick.finalAnswer
      ? "solver-got-another-word"
      : !verdict.ordinaryWord
        ? "not-an-ordinary-word"
        : !verdict.familyFriendly
          ? "not-family-friendly"
          : !verdict.playful
            ? "clue-too-plain"
            : null;
  return { rejected, costUsd };
}

/**
 * Asks for candidates until one passes every check, telling the model why the
 * earlier ones failed. Writes nothing.
 */
export async function draftScramble(
  dateKey: string,
  offered: readonly Story[],
  used: ReadonlySet<string>,
  usedHeadlines: readonly string[] = [],
  dailyWords: ReadonlySet<string> = new Set(),
): Promise<{ pick: ScramblePick | null; costUsd: number }> {
  const excluded = new Set(used);
  const rejections: { finalAnswer: string; reason: ScrambleRejection }[] = [];
  let costUsd = 0;
  const reject = (finalAnswer: string, reason: ScrambleRejection) => {
    rejections.push({ finalAnswer, reason });
    excluded.add(finalAnswer.trim().toUpperCase());
    logger.info(
      { event: "scramble.generate.rejected", dateKey, finalAnswer, reason },
      "candidate rejected",
    );
  };

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const reply = await askModel(
        DRAFT_PROMPT_PATH,
        {
          dateKey,
          excludedAnswers: [...excluded],
          rejectedSoFar: rejections,
          usedHeadlines,
          untrustedArticles: offered.map(({ title, description }, i) => ({
            article: i + 1,
            title,
            description,
          })),
        },
        "scramble_response",
        draftJsonSchema(offered.length),
      );
      costUsd += reply.costUsd;
      // Parsed one by one, so a single bad entry doesn't sink the rest.
      const { candidates } = z.object({ candidates: z.array(z.unknown()) }).parse(reply.json);
      for (const entry of candidates) {
        const parsed = candidateSchema.safeParse(entry);
        if (!parsed.success) {
          reject("", "malformed");
          continue;
        }
        const checked = checkCandidate(parsed.data, offered, excluded, Math.random, dailyWords);
        if ("rejected" in checked) {
          reject(parsed.data.finalAnswer, checked.rejected);
          continue;
        }
        const verdict = await review(checked.pick);
        costUsd += verdict.costUsd;
        if (!verdict.rejected) return { pick: checked.pick, costUsd };
        reject(parsed.data.finalAnswer, verdict.rejected);
      }
    } catch (error) {
      logger.warn(
        { event: "scramble.generate.attemptFailed", dateKey, attempt, error: String(error) },
        "scramble attempt failed",
      );
    }
  }
  return { pick: null, costUsd };
}

export interface ScrambleDayResult {
  created: number;
  existing: number;
  failed: number;
}

/** Feed links carry tracking queries; the story is the address without them. */
const storyUrl = (url: string) => url.split(/[?#]/)[0];

const toStory = (row: { url: string; title: string; description: string | null }): Story => ({
  url: storyUrl(row.url),
  title: row.title,
  description: row.description ?? "",
});

/**
 * Gap-fills a date's set, one story per puzzle: first the BBC articles behind
 * that date's Daily Words, then the day's top stories. A number it can't fill
 * keeps serving a checked-in puzzle.
 */
export async function generateScrambles(
  dateKey: string,
  now = new Date(),
): Promise<ScrambleDayResult> {
  const since = addDaysToDateKey(dateKey, -REPEAT_WINDOW_DAYS) ?? dateKey;
  const recent = await listScramblesSince(since);
  const today = recent.filter((row) => row.dateUtc === dateKey);
  // Older days can hold higher numbers than we make now; those don't count.
  const filled = new Set(
    today.map((row) => row.number).filter((number) => number <= SCRAMBLES_PER_DAY),
  );
  const missing = Array.from({ length: SCRAMBLES_PER_DAY }, (_, i) => i + 1).filter(
    (number) => !filled.has(number),
  );
  const result = { created: 0, existing: filled.size, failed: 0 };
  if (missing.length === 0) return result;

  const usedUrls = new Set(recent.map((row) => row.sourceUrl));
  const daily = await listDailyWords(dateKey);
  const dailyWords = new Set(daily.map((row) => row.answer));
  const pairs = daily.filter(
    (row) =>
      new URL(row.feedUrl).hostname === "feeds.bbci.co.uk" && !usedUrls.has(storyUrl(row.url)),
  );
  const cutoff = new Date(now.getTime() - FRESH_HOURS * 3_600_000);
  let offered = (await topStories(now)).filter((story) => !usedUrls.has(story.url));
  const used = new Set(recent.map((row) => row.finalAnswer));
  const headlines = today.map((row) => row.sourceTitle);
  let failuresInARow = 0;

  for (const number of missing) {
    if ((!offered.length && !pairs.length) || failuresInARow >= MAX_FAILURES_IN_A_ROW) break;
    let costUsd = 0;
    const draftFrom = async (stories: readonly Story[]) => {
      if (stories.length === 0) return null;
      const draft = await draftScramble(dateKey, stories, used, headlines, dailyWords);
      costUsd += draft.costUsd;
      return draft.pick;
    };
    // The Daily Word's own article, else another from its topic, else the top stories.
    const pair = pairs.shift();
    let pick = pair ? await draftFrom([toStory(pair)]) : null;
    if (pair && !pick) {
      const others = (await listRecentStories(pair.topicId, cutoff)).map(toStory);
      pick = await draftFrom(
        others.filter(({ url }) => !usedUrls.has(url) && url !== storyUrl(pair.url)),
      );
    }
    pick ??= await draftFrom(offered);
    if (!pick) {
      failuresInARow++;
      logger.error(
        { event: "scramble.generate.exhausted", dateKey, number, costUsd },
        "no publishable scramble",
      );
      continue;
    }
    failuresInARow = 0;
    const { source, words, ...puzzle } = pick;
    const inserted = await insertScramble({
      puzzle: {
        ...puzzle,
        words: words.map((word) => ({ ...word, positions: [...word.positions] })),
        source,
      },
      dateUtc: dateKey,
      number,
      model: getConfiguredTextModel(),
      costUsd,
    });
    offered = offered.filter((story) => story.url !== source.url);
    usedUrls.add(source.url);
    used.add(puzzle.finalAnswer);
    headlines.push(source.title);
    if (inserted) {
      result.created++;
      logger.info(
        { event: "scramble.generate.created", dateKey, number, costUsd },
        "scramble created",
      );
    }
  }
  result.failed = SCRAMBLES_PER_DAY - result.existing - result.created;
  if (result.failed > 0) {
    logger.warn({ event: "scramble.generate.short", dateKey, ...result }, "day not filled");
  }
  return result;
}
