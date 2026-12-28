import { PUZZLES } from "./puzzles.server";
import type { PublicPunchline, PunchlinePuzzle } from "./types";

const DAY_MS = 86_400_000;

export function puzzleFor(dateKey: string): PunchlinePuzzle {
  const day = Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / DAY_MS);
  return PUZZLES[day % PUZZLES.length]!;
}

export function toPublicPunchline(dateKey: string): PublicPunchline {
  const { cipher, clue } = puzzleFor(dateKey);
  // The cipher is unique per quip, so it doubles as the puzzle's identity.
  return { dateKey, id: cipher, cipher, clue };
}

export function isSolution(puzzle: PunchlinePuzzle, answer: string): boolean {
  return answer.toUpperCase() === puzzle.quip.toUpperCase();
}
