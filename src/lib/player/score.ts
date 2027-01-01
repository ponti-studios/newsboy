/** Pure scoring and streak rules shared by every game. */
import { addDaysToDateKey, getDateKey } from "../puzzle/date";

export interface Solve {
  kind: "scoop" | "scramble" | "punchline";
  at: Date;
  points: number;
  /** Wrong full guesses in Hot Type, changed letters in Punchline. */
  mistakes?: number;
  /** Punchline's solve time; null if never timed. */
  seconds?: number | null;
}

export interface PlayerScore {
  hotType: { solved: number; clean: number; points: number };
  punchline: { solved: number; bestSeconds: number | null; averageSeconds: number | null };
  /** Days in a row with a solve. Still alive if today hasn't been played yet. */
  streak: number;
  bestStreak: number;
  todayPoints: number;
  /** Every solve ever; what the newsroom rank is earned from. */
  totalPoints: number;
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
  const sum = (list: readonly Solve[]) => list.reduce((total, solve) => total + solve.points, 0);

  const hotType = solves.filter((solve) => solve.kind === "scramble");
  const punchline = solves.filter((solve) => solve.kind === "punchline");
  const times = punchline.flatMap(({ seconds }) => (seconds == null ? [] : [seconds]));

  return {
    hotType: {
      solved: hotType.length,
      clean: hotType.filter((solve) => solve.mistakes === 0).length,
      points: sum(hotType),
    },
    punchline: {
      solved: punchline.length,
      bestSeconds: times.length ? Math.min(...times) : null,
      averageSeconds: times.length
        ? times.reduce((total, time) => total + time, 0) / times.length
        : null,
    },
    streak: alive ? run : 0,
    bestStreak,
    todayPoints: sum(today),
    totalPoints: sum(solves),
    solvedToday: today.length > 0,
    goldToday: (["scoop", "scramble", "punchline"] as const).every((kind) =>
      today.some((solve) => solve.kind === kind),
    ),
  };
}
