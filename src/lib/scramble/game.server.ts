import { findScrambleByDate } from "../data/scramble.server";
import { createLogger } from "../logger.server";
import { daysBetweenDateKeys, isDateKey } from "../puzzle/date";
import { SCRAMBLE_PUZZLES } from "./puzzles.server";
import { normalizeLetters } from "./rules";
import type { PublicScramblePuzzle, ScramblePuzzle } from "./types";

const EPOCH_DATE_KEY = "2026-01-01";
const logger = createLogger();

/** The checked-in puzzle that stands in when a date has no news-driven one. */
export function getFallbackPuzzle(dateKey: string): ScramblePuzzle {
  const days = daysBetweenDateKeys(EPOCH_DATE_KEY, dateKey);
  if (days === null) throw new Error(`Invalid date key: ${dateKey}`);
  const count = SCRAMBLE_PUZZLES.length;
  return SCRAMBLE_PUZZLES[((days % count) + count) % count];
}

export async function loadScramblePuzzle(dateKey: string): Promise<ScramblePuzzle> {
  try {
    const row = await findScrambleByDate(dateKey);
    if (row) {
      const { clue, finalAnswer, words } = row.puzzle;
      return { clue, finalAnswer, words, source: { title: row.title, url: row.url } };
    }
  } catch (error) {
    logger.warn({ event: "scramble.load.failed", dateKey, error: String(error) }, "using fallback");
  }
  return getFallbackPuzzle(dateKey);
}

const puzzleId = (puzzle: ScramblePuzzle) => puzzle.words.map((w) => w.scramble).join("-");

export function toPublicScramble(dateKey: string, puzzle: ScramblePuzzle): PublicScramblePuzzle {
  return {
    dateKey,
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
