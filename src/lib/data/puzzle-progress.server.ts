/** Saving and restoring a signed-in player's Hot Type and Punchline boards. */
import { and, db, eq, puzzleAttempts, sql } from "~/lib/infrastructure/db";

import type { PunchlineProgress, ScrambleProgress } from "../player/progress";
import { punchlineProgress, scrambleProgress } from "../player/progress";
import type { LocalPunchline } from "../punchline/local-punchline";
import type { PunchlinePuzzle } from "../punchline/types";
import type { LocalScrambleState } from "../scramble/local-scramble";
import type { ScramblePuzzle } from "../scramble/types";
import type { WordGame } from "./word-puzzles.server";

/** Keeps the newest unfinished board. A solved puzzle is settled and left alone. */
export async function saveProgress(
  userId: string,
  puzzleId: number,
  game: WordGame,
  progress: ScrambleProgress | PunchlineProgress,
): Promise<void> {
  // A device with a fast clock mustn't outrank every move made after it.
  const at = Math.min(progress.at, Date.now());
  const value = { ...progress, at };
  await db
    .insert(puzzleAttempts)
    // Punchline is timed, and this can land before the ping that starts the clock.
    .values({
      userId,
      puzzleId,
      progress: value,
      startedAt: game === "punchline" ? new Date() : null,
    })
    .onConflictDoUpdate({
      target: [puzzleAttempts.userId, puzzleAttempts.puzzleId],
      set: { progress: value },
      setWhere: sql`${puzzleAttempts.solvedAt} is null and coalesce((${puzzleAttempts.progress}->>'at')::bigint, 0) < ${at}`,
    });
}

async function findAttempt(userId: string, puzzleId: number) {
  const [row] = await db
    .select()
    .from(puzzleAttempts)
    .where(and(eq(puzzleAttempts.userId, userId), eq(puzzleAttempts.puzzleId, puzzleId)))
    .limit(1);
  return row ?? null;
}

/** The answers are only filled in for someone who has already solved it. */
export async function loadScrambleAccount(
  userId: string,
  puzzleId: number,
  id: string,
  puzzle: ScramblePuzzle,
): Promise<LocalScrambleState | null> {
  const row = await findAttempt(userId, puzzleId);
  if (!row) return null;
  if (row.solvedAt) {
    return {
      id,
      ...(puzzle.source ? { source: puzzle.source } : {}),
      words: puzzle.words.map((word) => word.answer),
      correct: puzzle.words.map(() => true),
      finalAnswer: puzzle.finalAnswer,
      solved: true,
      misses: row.mistakes,
    };
  }
  const saved = scrambleProgress.safeParse(row.progress);
  return saved.success ? { id, solved: false, ...saved.data } : null;
}

export async function loadPunchlineAccount(
  userId: string,
  puzzleId: number,
  puzzle: PunchlinePuzzle,
): Promise<LocalPunchline | null> {
  const row = await findAttempt(userId, puzzleId);
  if (!row) return null;
  const id = puzzle.cipher;
  if (row.solvedAt) {
    const quip = puzzle.quip.toUpperCase();
    const guesses = Object.fromEntries(
      [...puzzle.cipher].flatMap((code, i) => (/[A-Z]/.test(code) ? [[code, quip[i]!]] : [])),
    );
    return { id, guesses, solved: true, changes: row.mistakes };
  }
  const saved = punchlineProgress.safeParse(row.progress);
  return saved.success ? { id, solved: false, ...saved.data } : null;
}
