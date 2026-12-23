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

const logger = createLogger();
const PROMPT_PATH = "src/prompts/scramble-generation.md";
const ARTICLES_PER_TOPIC = 3;
const FRESH_HOURS = 48;
const REPEAT_WINDOW_DAYS = 90;
const MAX_ATTEMPTS = 3;

const responseSchema = z.object({
  candidates: z
    .array(z.object({ finalAnswer: z.string(), clue: z.string(), url: z.string() }))
    .min(1)
    .max(5),
});

export type ScrambleCandidate = z.infer<typeof responseSchema>["candidates"][number];

/** Returns the publishable form of a model candidate, or null. */
export function buildScrambleFromCandidate(
  candidate: ScrambleCandidate,
  offered: readonly Article[],
  excluded: ReadonlySet<string>,
  random: () => number = Math.random,
) {
  const finalAnswer = candidate.finalAnswer.toUpperCase();
  const clue = candidate.clue.trim();
  const article = offered.find((item) => item.url === candidate.url);
  if (!article || excluded.has(finalAnswer)) return null;
  if (!clue || clue.length > 140 || containsPromptControlText(clue)) return null;
  // The stem catches plurals and tenses of the answer.
  if (normalizeLetters(clue).includes(finalAnswer.slice(0, 5))) return null;
  const words = composeScrambleWords(finalAnswer, random);
  if (!words) return null;
  return {
    finalAnswer,
    clue,
    articleId: article.id,
    words: words.map((word) => ({ ...word, positions: [...word.positions] })),
  };
}

async function freshArticles(now: Date): Promise<Article[]> {
  const games = await getActiveGames();
  const batches = await Promise.all(
    games.map((game) => getPendingArticlesForGame(game, ARTICLES_PER_TOPIC)),
  );
  const cutoff = now.getTime() - FRESH_HOURS * 3_600_000;
  return batches.flat().filter((article) => (article.publishedAt?.getTime() ?? 0) >= cutoff);
}

async function requestCandidates(dateKey: string, offered: Article[], excluded: Set<string>) {
  const reasoningEffort = getConfiguredReasoningEffort();
  const response = await chatCompletion({
    messages: [
      {
        role: "system",
        content: getSystemPromptForGame({ systemPromptPath: PROMPT_PATH }),
      },
      {
        role: "user",
        content: JSON.stringify({
          dateKey,
          excludedAnswers: [...excluded],
          untrustedArticles: offered.map((article) => {
            const { title, description, link } = articleToFeedItem(article);
            return { title, description, url: link };
          }),
        }),
      },
    ],
    maxTokens: getConfiguredMaxTokens(),
    ...(reasoningEffort ? { reasoningEffort: reasoningEffort as ChatReasoningEffort } : {}),
    responseFormat: {
      type: "json_schema",
      jsonSchema: {
        name: "scramble_response",
        schema: z.toJSONSchema(responseSchema),
        strict: true,
      },
    },
  });
  const content = response.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content) throw new Error("LLM returned empty content");
  const cleaned = content.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
  return {
    candidates: responseSchema.parse(JSON.parse(cleaned)).candidates,
    costUsd: response.usage?.cost ?? null,
  };
}

export type ScrambleOutcome = "created" | "exists" | "failed";

/** Gap-fills one date from the freshest headlines across the active topics. */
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
  const excluded = new Set(await listScrambleAnswersSince(since));
  let costUsd: number | null = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const result = await requestCandidates(dateKey, offered, excluded);
      if (result.costUsd !== null) costUsd = (costUsd ?? 0) + result.costUsd;
      for (const candidate of result.candidates) {
        const puzzle = buildScrambleFromCandidate(candidate, offered, excluded);
        if (!puzzle) {
          excluded.add(candidate.finalAnswer.toUpperCase());
          continue;
        }
        await insertScramble({
          ...puzzle,
          dateUtc: dateKey,
          model: getConfiguredTextModel(),
          costUsd,
        });
        logger.info({ event: "scramble.generate.created", dateKey, costUsd }, "scramble created");
        return "created";
      }
    } catch (error) {
      logger.warn(
        { event: "scramble.generate.attemptFailed", dateKey, attempt, error: String(error) },
        "scramble attempt failed",
      );
    }
  }
  logger.error(
    { event: "scramble.generate.exhausted", dateKey, costUsd },
    "no publishable scramble",
  );
  return "failed";
}
