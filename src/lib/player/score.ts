/** Pure scoring and streak rules shared by every game. */
import { addDaysToDateKey, getDateKey } from "../puzzle/date";

/** Only your best few count, so nobody has to grind every game. */
export const COUNTED_SOLVES = 5;

export interface Solve {
  kind: "scoop" | "scramble" | "punchline";
  at: Date;
  points: number;
}

export interface PlayerScore {
  /** Days in a row with a solve. Still alive if today hasn't been played yet. */
  streak: number;
  bestStreak: number;
  todayPoints: number;
  solvedToday: boolean;
  /** Today has a Scoop, a Hot Type and a Punchline solve. */
  goldToday: boolean;
}

/** 100, plus 10 for each of the six guesses left over. */
export const scoopPoints = (guessCount: number) => 100 + 10 * Math.max(0, 6 - guessCount);

/** 150 clean, 25 off per wrong full guess, never under 75. */
export const scramblePoints = (misses: number) => Math.max(75, 150 - 25 * misses);

/** Full speed bonus up to here... */
const FAST_SECONDS = 3 * 60;
/** ...and none from here on. */
const SLOW_SECONDS = 12 * 60;

/**
 * 100 for cracking it, up to 35 for speed, and up to 25 for clean ink: three
 * changed letters are free, then 5 off each. `seconds` is null if never timed.
 */
export function punchlinePoints(seconds: number | null, changes: number) {
  const left = seconds === null ? 0 : (SLOW_SECONDS - seconds) / (SLOW_SECONDS - FAST_SECONDS);
  const speed = Math.round(35 * Math.min(1, Math.max(0, left)));
  const clean = Math.max(0, 25 - 5 * Math.max(0, changes - 3));
  return 100 + speed + clean;
}

export function computePlayerScore(
  solves: readonly Solve[],
  timeZone: string,
  now = new Date(),
): PlayerScore {
  const todayKey = getDateKey(now, timeZone);
  const days = new Set(solves.map((solve) => getDateKey(solve.at, timeZone)));

  let bestStreak = 0;
  let run = 0;
  let previous = "";
  for (const day of [...days].sort()) {
    run = previous && addDaysToDateKey(previous, 1) === day ? run + 1 : 1;
    previous = day;
    bestStreak = Math.max(bestStreak, run);
  }

  const alive = previous === todayKey || addDaysToDateKey(previous, 1) === todayKey;
  const today = solves.filter((solve) => getDateKey(solve.at, timeZone) === todayKey);
  const todayPoints = today
    .map((solve) => solve.points)
    .sort((a, b) => b - a)
    .slice(0, COUNTED_SOLVES)
    .reduce((sum, points) => sum + points, 0);

  return {
    streak: alive ? run : 0,
    bestStreak,
    todayPoints,
    solvedToday: today.length > 0,
    goldToday: (["scoop", "scramble", "punchline"] as const).every((kind) =>
      today.some((solve) => solve.kind === kind),
    ),
  };
}
