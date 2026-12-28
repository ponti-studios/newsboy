/** A signed-in player's solves across every game, and the score they add up to. */
import {
  and,
  db,
  eq,
  gamesAttempts,
  punchlineAttempts,
  scrambleAttempts,
  sql,
} from "~/lib/infrastructure/db";

import {
  computePlayerScore,
  punchlinePoints,
  scoopPoints,
  scramblePoints,
  type PlayerScore,
  type Solve,
} from "../player/score";

/** Records one full Hot Type guess. Nothing changes once it's been solved. */
export async function recordScrambleGuess(
  userId: string,
  dateUtc: string,
  number: number,
  correct: boolean,
): Promise<void> {
  const misses = correct ? 0 : 1;
  const solvedAt = correct ? new Date() : null;
  await db
    .insert(scrambleAttempts)
    .values({ hominemUserId: userId, dateUtc, number, misses, solvedAt })
    .onConflictDoUpdate({
      target: [scrambleAttempts.hominemUserId, scrambleAttempts.dateUtc, scrambleAttempts.number],
      set: { misses: sql`${scrambleAttempts.misses} + ${misses}`, solvedAt },
      setWhere: sql`${scrambleAttempts.solvedAt} is null`,
    });
}

/** Starts the clock. The first letter counts, so later calls change nothing. */
export async function recordPunchlineStart(userId: string, dateUtc: string): Promise<void> {
  await db
    .insert(punchlineAttempts)
    .values({ hominemUserId: userId, dateUtc, startedAt: new Date() })
    .onConflictDoNothing();
}

/** Stops the clock. Nothing changes once it's been solved. */
export async function recordPunchlineSolve(
  userId: string,
  dateUtc: string,
  changes: number,
): Promise<void> {
  const solvedAt = new Date();
  await db
    .insert(punchlineAttempts)
    .values({ hominemUserId: userId, dateUtc, changes, solvedAt })
    .onConflictDoUpdate({
      target: [punchlineAttempts.hominemUserId, punchlineAttempts.dateUtc],
      set: { changes, solvedAt },
      setWhere: sql`${punchlineAttempts.solvedAt} is null`,
    });
}

export async function loadPlayerScore(userId: string, timeZone: string): Promise<PlayerScore> {
  const [scoops, scrambles, punchlines] = await Promise.all([
    db
      .select({
        guesses: gamesAttempts.guesses,
        guessedAt: gamesAttempts.guessedAt,
        updatedAt: gamesAttempts.updatedAt,
      })
      .from(gamesAttempts)
      .where(and(eq(gamesAttempts.hominemUserId, userId), eq(gamesAttempts.status, "solved"))),
    db
      .select({ misses: scrambleAttempts.misses, solvedAt: scrambleAttempts.solvedAt })
      .from(scrambleAttempts)
      .where(eq(scrambleAttempts.hominemUserId, userId)),
    db
      .select({
        changes: punchlineAttempts.changes,
        startedAt: punchlineAttempts.startedAt,
        solvedAt: punchlineAttempts.solvedAt,
      })
      .from(punchlineAttempts)
      .where(eq(punchlineAttempts.hominemUserId, userId)),
  ]);

  const solves: Solve[] = [
    ...scoops.map((row) => {
      const last = row.guessedAt.at(-1);
      return {
        kind: "scoop" as const,
        at: last ? new Date(last) : row.updatedAt,
        points: scoopPoints(row.guesses.length),
      };
    }),
    ...scrambles.flatMap(({ misses, solvedAt }) =>
      solvedAt ? [{ kind: "scramble" as const, at: solvedAt, points: scramblePoints(misses) }] : [],
    ),
    ...punchlines.flatMap(({ changes, startedAt, solvedAt }) => {
      if (!solvedAt) return [];
      const seconds = startedAt ? (solvedAt.getTime() - startedAt.getTime()) / 1000 : null;
      return [
        { kind: "punchline" as const, at: solvedAt, points: punchlinePoints(seconds, changes) },
      ];
    }),
  ];
  return computePlayerScore(solves, timeZone);
}
