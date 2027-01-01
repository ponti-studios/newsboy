/** Writes new Punchlines from the day's news. */
import { z } from "zod";

import { findWordPuzzle, keepWordPuzzle, listWordPuzzles } from "../data/word-puzzles.server";
import { containsPromptControlText } from "../generation/candidate-validation";
import { getConfiguredTextModel } from "../infrastructure/ai";
import { createLogger } from "../logger.server";
import { askModel, topStories } from "../scramble/generate.server";
import { PUZZLES } from "./puzzles.server";
import type { PunchlinePuzzle } from "./types";

const logger = createLogger();
const DRAFT_PROMPT_PATH = "src/prompts/punchline-generation.md";
const REVIEW_PROMPT_PATH = "src/prompts/punchline-review.md";
/** Now and then a whole batch gets turned down. */
const ROUNDS = 3;
/** How far back a joke counts as already told. */
const REPEAT_WINDOW = 365;
const CANDIDATES = 8;
const MAX_STORIES = 25;
const MIN_LENGTH = 60;
const MAX_LENGTH = 110;
/** A clue letter that shows up this often gives the solver somewhere to start. */
const MIN_CLUE_HITS = 3;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

// The order is the point: the model settles the pun before it writes the joke.
const candidateSchema = z.object({
  article: z.number().int(),
  idiom: z.string(),
  originalWord: z.string(),
  punWord: z.string(),
  quip: z.string(),
});
const reviewSchema = z.object({
  idiom: z.string(),
  lands: z.boolean(),
  natural: z.boolean(),
  familyFriendly: z.boolean(),
});

export type QuipRejection =
  | "wrong-shape"
  | "wrong-length"
  | "odd-characters"
  | "already-used"
  | "saying-not-twisted"
  | "setup-gives-pun-away"
  | "unsafe"
  | "review-failed"
  | "no-clue-letter"
  | "editor-saw-another-saying"
  | "pun-does-not-land"
  | "reads-badly"
  | "not-family-friendly";

export interface PunchlineDraft {
  quip: string;
  idiom: string;
  source: { title: string; url: string };
  /** Present when it passed every check. */
  puzzle?: PunchlinePuzzle;
  rejected?: QuipRejection;
}

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z ]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");

/** The model drops or curls the apostrophe now and then. */
const tidy = (quip: string) =>
  quip
    .trim()
    .replaceAll("\u2019", "'")
    .replace(/\bId say\b/, "I'd say");

const punchOf = (quip: string) => quip.split(/I'd say |I guess /)[1] ?? "";

export type QuipCandidate = Omit<z.infer<typeof candidateSchema>, "article">;

/** Everything code can check for free, before paying for a review. */
export function checkQuip(
  { quip, idiom, originalWord, punWord }: QuipCandidate,
  used: readonly string[],
): QuipRejection | null {
  if (!/^(If|When) .+, (I'd say|I guess) .+\.$/.test(quip)) return "wrong-shape";
  if (quip.length < MIN_LENGTH || quip.length > MAX_LENGTH) return "wrong-length";
  if (!/^[A-Za-z ',.]+$/.test(quip)) return "odd-characters";
  const punch = words(punchOf(quip));
  if (used.some((old) => words(punchOf(old)) === punch)) return "already-used";
  // The punchline has to be the saying with exactly that one word swapped.
  const original = words(originalWord);
  const pun = words(punWord);
  const saying = words(idiom).split(" ");
  const twisted = saying.map((word) => (word === original ? pun : word)).join(" ");
  if (!pun || pun === original || !saying.includes(original) || punch !== twisted) {
    return "saying-not-twisted";
  }
  // The pun has to come as a surprise.
  const setup = words(quip.split(/I'd say |I guess /)[0]!).split(" ");
  if (setup.includes(pun)) return "setup-gives-pun-away";
  if (containsPromptControlText(quip)) return "unsafe";
  return null;
}

/**
 * Swaps every letter for a different one and reveals one pair. Null when no
 * letter turns up often enough to be worth revealing.
 */
export function encipher(quip: string, random: () => number = Math.random): PunchlinePuzzle | null {
  const plain = quip.toUpperCase();
  const shuffled = [...ALPHABET];
  // Sattolo's shuffle: one big cycle, so no letter ever stands for itself.
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * i);
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  const key = (letter: string) => shuffled[ALPHABET.indexOf(letter)]!;

  const hits = new Map<string, number>();
  for (const letter of plain.match(/[A-Z]/g) ?? []) hits.set(letter, (hits.get(letter) ?? 0) + 1);
  // The commonest letters would give away too much, so take the least common useful one.
  const [clue] = [...hits]
    .filter(([, count]) => count >= MIN_CLUE_HITS)
    .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
  if (!clue) return null;

  return {
    quip,
    cipher: plain.replace(/[A-Z]/g, key),
    clue: { cipher: key(clue[0]), plain: clue[0] },
  };
}

async function review(quip: string, idiom: string) {
  const { json, costUsd } = await askModel(
    REVIEW_PROMPT_PATH,
    { joke: quip },
    "punchline_review",
    z.toJSONSchema(reviewSchema),
  );
  const verdict = reviewSchema.parse(json);
  const saw = words(verdict.idiom);
  const meant = words(idiom);
  const rejected: QuipRejection | null =
    !saw || !(saw.includes(meant) || meant.includes(saw))
      ? "editor-saw-another-saying"
      : !verdict.lands
        ? "pun-does-not-land"
        : !verdict.natural
          ? "reads-badly"
          : !verdict.familyFriendly
            ? "not-family-friendly"
            : null;
  return { rejected, costUsd };
}

export async function draftPunchlines(
  now = new Date(),
  told: readonly string[] = [],
): Promise<{ drafts: PunchlineDraft[]; costUsd: number }> {
  const stories = (await topStories(now)).slice(0, MAX_STORIES);
  if (stories.length === 0) throw new Error("The feeds returned no recent stories");
  const used = [...told, ...PUZZLES.map((puzzle) => puzzle.quip)];

  const reply = await askModel(
    DRAFT_PROMPT_PATH,
    {
      usedSayings: used.map(punchOf),
      untrustedArticles: stories.map(({ title, description }, i) => ({
        article: i + 1,
        title,
        description,
      })),
    },
    "punchline_response",
    z.toJSONSchema(z.object({ candidates: z.array(candidateSchema).length(CANDIDATES) })),
  );
  const { candidates } = z.object({ candidates: z.array(candidateSchema) }).parse(reply.json);
  let costUsd = reply.costUsd;

  const drafts = await Promise.all(
    candidates.map(async ({ article, ...candidate }, index): Promise<PunchlineDraft> => {
      const { idiom } = candidate;
      const story = stories[article - 1] ?? stories[0]!;
      const draft = {
        quip: tidy(candidate.quip),
        idiom,
        source: { title: story.title, url: story.url },
      };
      // The same joke twice in one batch is a repeat too.
      const earlier = candidates.slice(0, index).map((other) => tidy(other.quip));
      const failed = checkQuip({ ...candidate, quip: draft.quip }, [...used, ...earlier]);
      if (failed) return { ...draft, rejected: failed };
      const puzzle = encipher(draft.quip);
      if (!puzzle) return { ...draft, rejected: "no-clue-letter" };
      // One bad review mustn't throw out the rest of the batch.
      const verdict = await review(draft.quip, idiom).catch((error: unknown) => {
        logger.warn(
          { event: "punchline.review.failed", error: String(error) },
          "could not review a draft",
        );
        return { rejected: "review-failed" as const, costUsd: 0 };
      });
      costUsd += verdict.costUsd;
      return verdict.rejected ? { ...draft, rejected: verdict.rejected } : { ...draft, puzzle };
    }),
  );

  logger.info(
    {
      event: "punchline.draft.completed",
      passed: drafts.filter((draft) => draft.puzzle).length,
      total: drafts.length,
      costUsd,
    },
    "punchlines drafted",
  );
  return { drafts, costUsd };
}

/**
 * Saves the date's Punchline. If nothing passes, the built-in quip is used when
 * the date is first played.
 */
export async function generatePunchline(dateKey: string, now = new Date()) {
  const result = { created: 0, existing: 0, failed: 0 };
  if ((await findWordPuzzle("punchline", dateKey))?.content) return { ...result, existing: 1 };

  const told = (await listWordPuzzles("punchline", REPEAT_WINDOW)).map(
    (row) => (row.content as unknown as PunchlinePuzzle | null)?.quip ?? "",
  );
  for (let round = 1; round <= ROUNDS; round++) {
    try {
      const { drafts, costUsd } = await draftPunchlines(now, told.filter(Boolean));
      const puzzle = drafts.find((draft) => draft.puzzle)?.puzzle;
      if (!puzzle) continue;
      await keepWordPuzzle("punchline", dateKey, 1, puzzle);
      logger.info(
        {
          event: "punchline.generate.created",
          dateKey,
          model: getConfiguredTextModel(),
          round,
          costUsd,
        },
        "punchline created",
      );
      return { ...result, created: 1 };
    } catch (error) {
      logger.warn(
        { event: "punchline.generate.errored", dateKey, round, error: String(error) },
        "punchline round failed",
      );
    }
  }
  logger.error({ event: "punchline.generate.exhausted", dateKey }, "no publishable punchline");
  return { ...result, failed: 1 };
}
