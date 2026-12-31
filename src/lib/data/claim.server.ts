/**
 * Moves signed-out games into an account. Every answer is re-checked against
 * the stored puzzle; only solve times and mistake counts are taken on trust.
 * Whatever the account already has wins.
 */
import { db, gamesAttempts, puzzleAttempts, sql } from "~/lib/infrastructure/db";

import type { Claim } from "../player/claim";
import { decode } from "../punchline/rules";
import { isSolution } from "../punchline/game.server";
import type { PunchlinePuzzle } from "../punchline/types";
import { deriveGameStatus, evaluateGuess } from "../puzzle/rules";
import { isScrambleSolved } from "../scramble/game.server";
import type { ScramblePuzzle } from "../scramble/types";
import { getGameBySlug } from "./games.server";
import { loadPuzzleForDate } from "./puzzles.server";
import { findWordPuzzle } from "./word-puzzles.server";

const DAY_MS = 86_400_000;

/** A believable solve time: not in the future, nor long before the puzzle existed. */
function solveTime(claimed: number | undefined, dateKey: string): Date {
  const now = Date.now();
  const midday = Date.parse(`${dateKey}T12:00:00Z`);
  const fits = claimed !== undefined && claimed <= now && claimed >= midday - 2 * DAY_MS;
  return new Date(fits ? claimed : Math.min(midday, now));
}

async function claimScoop(userId: string, claim: Extract<Claim, { game: "scoop" }>) {
  const game = await getGameBySlug(claim.slug);
  const puzzle = game && (await loadPuzzleForDate(game.id, claim.dateKey));
  if (!game || !puzzle) return false;

  const guesses = [];
  for (const word of claim.words) {
    guesses.push({ word, states: evaluateGuess(puzzle.answer, word) });
    // Nothing counts after the game is decided.
    if (deriveGameStatus(guesses) !== "playing") break;
  }
  const at = solveTime(claim.solvedAt, claim.dateKey);
  const rows = await db
    .insert(gamesAttempts)
    .values({
      hominemUserId: userId,
      gamesTopicId: game.id,
      dateUtc: claim.dateKey,
      guesses,
      guessedAt: guesses.map(() => at.toISOString()),
      status: deriveGameStatus(guesses),
    })
    .onConflictDoNothing()
    .returning();
  return rows.length > 0;
}

async function claimWordPuzzle(userId: string, claim: Exclude<Claim, { game: "scoop" }>) {
  const number = claim.game === "scramble" ? claim.number : 1;
  const puzzle = await findWordPuzzle(claim.game, claim.dateKey, number);
  if (!puzzle?.content) return false;

  if (claim.game === "scramble") {
    const content = puzzle.content as unknown as ScramblePuzzle;
    if (!isScrambleSolved(content, claim.words, claim.finalAnswer)) return false;
  } else {
    const content = puzzle.content as unknown as PunchlinePuzzle;
    if (!isSolution(content, decode(content.cipher, claim.guesses))) return false;
  }

  const solvedAt = solveTime(claim.solvedAt, claim.dateKey);
  const mistakes = claim.game === "scramble" ? claim.misses : claim.changes;
  const startedAt =
    claim.game === "punchline" && claim.startedAt && claim.startedAt <= solvedAt.getTime()
      ? new Date(claim.startedAt)
      : null;
  const rows = await db
    .insert(puzzleAttempts)
    .values({ userId, puzzleId: puzzle.id, mistakes, startedAt, solvedAt })
    // A board the account only started is finished by this one.
    .onConflictDoUpdate({
      target: [puzzleAttempts.userId, puzzleAttempts.puzzleId],
      set: { mistakes, startedAt, solvedAt },
      setWhere: sql`${puzzleAttempts.solvedAt} is null`,
    })
    .returning();
  return rows.length > 0;
}

/** How many games were new to the account. */
export async function claimGuestGames(userId: string, claims: readonly Claim[]): Promise<number> {
  let added = 0;
  for (const claim of claims) {
    const isNew =
      claim.game === "scoop"
        ? await claimScoop(userId, claim)
        : await claimWordPuzzle(userId, claim);
    if (isNew) added++;
  }
  return added;
}
