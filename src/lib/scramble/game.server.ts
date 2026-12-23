import { daysBetweenDateKeys, isDateKey } from "../puzzle/date";
import { SCRAMBLE_PUZZLES } from "./puzzles.server";
import { normalizeLetters } from "./rules";
import type { PublicScramblePuzzle, ScramblePuzzle } from "./types";

const EPOCH_DATE_KEY = "2026-01-01";

export function getScramblePuzzle(dateKey: string): ScramblePuzzle {
  const days = daysBetweenDateKeys(EPOCH_DATE_KEY, dateKey);
  if (days === null) throw new Error(`Invalid date key: ${dateKey}`);
  const count = SCRAMBLE_PUZZLES.length;
  return SCRAMBLE_PUZZLES[((days % count) + count) % count];
}

export function toPublicScramble(dateKey: string): PublicScramblePuzzle {
  const puzzle = getScramblePuzzle(dateKey);
  return {
    dateKey,
    clue: puzzle.clue,
    finalLength: puzzle.finalAnswer.length,
    words: puzzle.words.map(({ scramble, positions }) => ({ scramble, positions })),
  };
}

/** Future puzzles are not checkable, so their answers cannot be probed early. */
export function isPlayableDate(dateKey: string, todayKey: string): boolean {
  return isDateKey(dateKey) && dateKey <= todayKey;
}

export function isWordCorrect(dateKey: string, index: number, answer: string): boolean {
  return getScramblePuzzle(dateKey).words[index]?.answer === normalizeLetters(answer);
}

/** The puzzle is complete only when every word and the final answer are right. */
export function isScrambleSolved(
  dateKey: string,
  words: readonly string[],
  finalAnswer: string,
): boolean {
  const puzzle = getScramblePuzzle(dateKey);
  return (
    words.length === puzzle.words.length &&
    words.every((word, index) => isWordCorrect(dateKey, index, word)) &&
    normalizeLetters(finalAnswer) === puzzle.finalAnswer
  );
}
