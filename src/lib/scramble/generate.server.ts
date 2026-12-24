import { z } from "zod";

import { getPendingArticlesForGame } from "../data/articles.server";
import { getActiveGames } from "../data/games.server";
import {
  findScrambleByDate,
  insertScramble,
  listScrambleAnswersSince,
} from "../data/scramble.server";
import {
  articleToFeedItem,
  getConfiguredMaxTokens,
  getConfiguredReasoningEffort,
  getSystemPromptForGame,
} from "../generation/candidate-generator.server";
import { containsPromptControlText } from "../generation/candidate-validation";
import {
  chatCompletion,
  getConfiguredTextModel,
  type ChatReasoningEffort,
} from "../infrastructure/ai";
import type { Article } from "../infrastructure/db";
import { createLogger } from "../logger.server";
import { addDaysToDateKey } from "../puzzle/date";
import { composeScrambleWords } from "./compose";
import { normalizeLetters } from "./rules";
import type { ScrambleWord } from "./types";

const logger = createLogger();
const DRAFT_PROMPT_PATH = "src/prompts/scramble-generation.md";
const REVIEW_PROMPT_PATH = "src/prompts/scramble-review.md";
const ARTICLES_PER_TOPIC = 3;
const FRESH_HOURS = 48;
const REPEAT_WINDOW_DAYS = 90;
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
});

export type ScrambleCandidate = z.infer<typeof candidateSchema>;

export type ScrambleRejection =
  | "malformed"
  | "not-6-to-8-letters"
  | "already-used"
  | "unknown-article"
  | "clue-empty-or-too-long"
  | "clue-gives-answer-away"
  | "clue-unsafe"
  | "no-word-set"
  | "solver-got-another-word"
  | "not-an-ordinary-word"
  | "not-family-friendly";

interface ScramblePick {
  finalAnswer: string;
  clue: string;
  articleId: number;
  words: ScrambleWord[];
}

/** Everything code can check for free, before paying for a review. */
export function checkCandidate(
  candidate: ScrambleCandidate,
  offered: readonly Article[],
  excluded: ReadonlySet<string>,
  random: () => number = Math.random,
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
  if (containsPromptControlText(clue)) return { rejected: "clue-unsafe" };
  const words = composeScrambleWords(finalAnswer, random);
  if (!words) return { rejected: "no-word-set" };
  return { pick: { finalAnswer, clue, articleId: article.id, words } };
}

async function freshArticles(now: Date): Promise<Article[]> {
  const games = await getActiveGames();
  const batches = await Promise.all(
    games.map((game) => getPendingArticlesForGame(game, ARTICLES_PER_TOPIC)),
  );
  const cutoff = now.getTime() - FRESH_HOURS * 3_600_000;
  return batches.flat().filter((article) => (article.publishedAt?.getTime() ?? 0) >= cutoff);
}

async function askModel(promptPath: string, input: object, name: string, schema: object) {
  const reasoningEffort = getConfiguredReasoningEffort();
  const response = await chatCompletion({
    messages: [
      { role: "system", content: getSystemPromptForGame({ systemPromptPath: promptPath }) },
      { role: "user", content: JSON.stringify(input) },
    ],
    maxTokens: getConfiguredMaxTokens(),
    ...(reasoningEffort ? { reasoningEffort: reasoningEffort as ChatReasoningEffort } : {}),
    responseFormat: { type: "json_schema", jsonSchema: { name, schema, strict: true } },
  });
  const costUsd = response.usage?.cost ?? 0;
  const content = response.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content) throw new Error("LLM returned empty content");
  const cleaned = content.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
  return { json: JSON.parse(cleaned) as unknown, costUsd };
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
          : null;
  return { rejected, costUsd };
}

/**
 * Asks for candidates until one passes every check, telling the model why the
 * earlier ones failed. Writes nothing.
 */
export async function draftScramble(
  dateKey: string,
  offered: readonly Article[],
  used: ReadonlySet<string>,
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
          untrustedArticles: offered.map((article, i) => {
            const { title, description } = articleToFeedItem(article);
            return { article: i + 1, title, description };
          }),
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
        const checked = checkCandidate(parsed.data, offered, excluded);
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

export type ScrambleOutcome = "created" | "exists" | "failed";

/**
 * Gap-fills one date from the freshest headlines across the active topics. A
 * date it can't fill keeps serving a checked-in puzzle.
 */
export async function generateScramble(
  dateKey: string,
  now = new Date(),
): Promise<ScrambleOutcome> {
  if (await findScrambleByDate(dateKey)) return "exists";

  const offered = await freshArticles(now);
  if (offered.length === 0) {
    logger.warn({ event: "scramble.generate.noArticles", dateKey }, "no fresh headlines");
    return "failed";
  }
  const since = addDaysToDateKey(dateKey, -REPEAT_WINDOW_DAYS) ?? dateKey;
  const used = new Set(await listScrambleAnswersSince(since));

  const { pick, costUsd } = await draftScramble(dateKey, offered, used);
  if (!pick) {
    logger.error(
      { event: "scramble.generate.exhausted", dateKey, costUsd },
      "no publishable scramble",
    );
    return "failed";
  }
  await insertScramble({
    ...pick,
    words: pick.words.map((word) => ({ ...word, positions: [...word.positions] })),
    dateUtc: dateKey,
    model: getConfiguredTextModel(),
    costUsd,
  });
  logger.info({ event: "scramble.generate.created", dateKey, costUsd }, "scramble created");
  return "created";
}
