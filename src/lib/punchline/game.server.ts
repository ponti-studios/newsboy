import { keepWordPuzzle } from "../data/word-puzzles.server";
import { createLogger } from "../logger.server";
import { PUZZLES } from "./puzzles.server";
import type { PublicPunchline, PunchlinePuzzle } from "./types";

const DAY_MS = 86_400_000;
const logger = createLogger();

export function puzzleFor(dateKey: string): PunchlinePuzzle {
  const day = Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / DAY_MS);
  return PUZZLES[day % PUZZLES.length]!;
}

/** The date's puzzle as saved, so adding quips never rewrites the past. */
export async function loadPunchline(
  dateKey: string,
): Promise<PunchlinePuzzle & { rowId: number | null }> {
  const fresh = puzzleFor(dateKey);
  try {
    const row = await keepWordPuzzle("punchline", dateKey, 1, fresh);
    return { ...(row.content as unknown as PunchlinePuzzle), rowId: row.id };
  } catch (error) {
    logger.warn(
      { event: "punchline.load.failed", dateKey, error: String(error) },
      "using fallback",
    );
  }
  return { ...fresh, rowId: null };
}

export function toPublicPunchline(dateKey: string, puzzle = puzzleFor(dateKey)): PublicPunchline {
  const { cipher, clue } = puzzle;
  // The cipher is unique per quip, so it doubles as the puzzle's identity.
  return { dateKey, id: cipher, cipher, clue };
}

export function isSolution(puzzle: PunchlinePuzzle, answer: string): boolean {
  return answer.toUpperCase() === puzzle.quip.toUpperCase();
}
