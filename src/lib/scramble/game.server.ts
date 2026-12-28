import { keepWordPuzzle } from "../data/word-puzzles.server";
import { createLogger } from "../logger.server";
import { daysBetweenDateKeys, isDateKey } from "../puzzle/date";
import { SCRAMBLE_PUZZLES } from "./puzzles.server";
import { normalizeLetters } from "./rules";
import type { PublicScramblePuzzle, ScramblePuzzle } from "./types";

const EPOCH_DATE_KEY = "2026-01-01";
const logger = createLogger();

/**
 * The checked-in puzzle that stands in when there's no news-driven one. A day's
 * numbers each get a different one, as long as the list is longer than the day.
 */
export function getFallbackPuzzle(dateKey: string, number = 1): ScramblePuzzle {
  const days = daysBetweenDateKeys(EPOCH_DATE_KEY, dateKey);
  if (days === null) throw new Error(`Invalid date key: ${dateKey}`);
  const count = SCRAMBLE_PUZZLES.length;
  return SCRAMBLE_PUZZLES[(((days + number - 1) % count) + count) % count];
}

/** The slot's puzzle and its saved id, which is null only if the database is down. */
export async function loadScramblePuzzle(
  dateKey: string,
  number = 1,
): Promise<ScramblePuzzle & { rowId: number | null }> {
  const fallback = getFallbackPuzzle(dateKey, number);
  try {
    const row = await keepWordPuzzle("scramble", dateKey, number, fallback);
    const { clue, finalAnswer, words, source } = row.content as unknown as ScramblePuzzle;
    return { clue, finalAnswer, words, ...(source ? { source } : {}), rowId: row.id };
  } catch (error) {
    logger.warn({ event: "scramble.load.failed", dateKey, error: String(error) }, "using fallback");
  }
  return { ...fallback, rowId: null };
}

const puzzleId = (puzzle: ScramblePuzzle) => puzzle.words.map((w) => w.scramble).join("-");

export function toPublicScramble(
  dateKey: string,
  puzzle: ScramblePuzzle,
  number = 1,
): PublicScramblePuzzle {
  return {
    dateKey,
    number,
    id: puzzleId(puzzle),
    fromNews: puzzle.source !== undefined,
    clue: puzzle.clue,
    finalLength: puzzle.finalAnswer.length,
    words: puzzle.words.map(({ scramble, positions }) => ({ scramble, positions })),
  };
}

export function isSamePuzzle(puzzle: ScramblePuzzle, id: string): boolean {
  return puzzleId(puzzle) === id;
}

/** Future puzzles are not checkable, so their answers cannot be probed early. */
export function isPlayableDate(dateKey: string, todayKey: string): boolean {
  return isDateKey(dateKey) && dateKey <= todayKey;
}

export function isWordCorrect(puzzle: ScramblePuzzle, index: number, answer: string): boolean {
  return puzzle.words[index]?.answer === normalizeLetters(answer);
}

/** The puzzle is complete only when every word and the final answer are right. */
export function isScrambleSolved(
  puzzle: ScramblePuzzle,
  words: readonly string[],
  finalAnswer: string,
): boolean {
  return (
    words.length === puzzle.words.length &&
    words.every((word, index) => isWordCorrect(puzzle, index, word)) &&
    normalizeLetters(finalAnswer) === puzzle.finalAnswer
  );
}
