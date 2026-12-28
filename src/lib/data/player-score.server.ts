/** A signed-in player's solves across every game, and the score they add up to. */
import { and, db, eq, gamesAttempts, puzzleAttempts, sql } from "~/lib/infrastructure/db";

import {
  computePlayerScore,
  punchlinePoints,
  scoopPoints,
  scramblePoints,
  type PlayerScore,
  type Solve,
} from "../player/score";

const onePuzzle = [
  puzzleAttempts.hominemUserId,
  puzzleAttempts.game,
  puzzleAttempts.dateUtc,
  puzzleAttempts.number,
];
/** A solved puzzle is settled; later guesses change nothing. */
const unsolved = sql`${puzzleAttempts.solvedAt} is null`;

/** Records one full Hot Type guess. */
export async function recordScrambleGuess(
  userId: string,
  dateUtc: string,
  number: number,
  correct: boolean,
): Promise<void> {
  const mistakes = correct ? 0 : 1;
  const solvedAt = correct ? new Date() : null;
  await db
    .insert(puzzleAttempts)
    .values({ hominemUserId: userId, game: "scramble", dateUtc, number, mistakes, solvedAt })
    .onConflictDoUpdate({
      target: onePuzzle,
      set: { mistakes: sql`${puzzleAttempts.mistakes} + ${mistakes}`, solvedAt },
      setWhere: unsolved,
    });
}

/** Starts the Punchline clock. The first letter counts, so later calls change nothing. */
export async function recordPunchlineStart(userId: string, dateUtc: string): Promise<void> {
  await db
    .insert(puzzleAttempts)
    .values({ hominemUserId: userId, game: "punchline", dateUtc, startedAt: new Date() })
    .onConflictDoNothing();
}

/** Stops the Punchline clock. */
export async function recordPunchlineSolve(
  userId: string,
  dateUtc: string,
  changes: number,
): Promise<void> {
  const solvedAt = new Date();
  await db
    .insert(puzzleAttempts)
    .values({ hominemUserId: userId, game: "punchline", dateUtc, mistakes: changes, solvedAt })
    .onConflictDoUpdate({
      target: onePuzzle,
      set: { mistakes: changes, solvedAt },
      setWhere: unsolved,
    });
}

export async function loadPlayerScore(userId: string, timeZone: string): Promise<PlayerScore> {
  const [scoops, puzzles] = await Promise.all([
    db
      .select({
        guesses: gamesAttempts.guesses,
        guessedAt: gamesAttempts.guessedAt,
        updatedAt: gamesAttempts.updatedAt,
      })
      .from(gamesAttempts)
      .where(and(eq(gamesAttempts.hominemUserId, userId), eq(gamesAttempts.status, "solved"))),
    db
      .select({
        game: puzzleAttempts.game,
        mistakes: puzzleAttempts.mistakes,
        startedAt: puzzleAttempts.startedAt,
        solvedAt: puzzleAttempts.solvedAt,
      })
      .from(puzzleAttempts)
      .where(eq(puzzleAttempts.hominemUserId, userId)),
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
    ...puzzles.flatMap(({ game, mistakes, startedAt, solvedAt }) => {
      if (!solvedAt) return [];
      const seconds = startedAt ? (solvedAt.getTime() - startedAt.getTime()) / 1000 : null;
      const points =
        game === "punchline" ? punchlinePoints(seconds, mistakes) : scramblePoints(mistakes);
      return [{ kind: game, at: solvedAt, points }];
    }),
  ];
  return computePlayerScore(solves, timeZone);
}
