/** A signed-out player's score, added up from what this device has saved. */
import { punchlineSeconds } from "../punchline/local-punchline";
import { deriveGameStatus } from "../puzzle/rules";
import { isDateKey } from "../puzzle/date";
import { loadLocalGame, STORAGE_PREFIX } from "./local-game";
import {
  computePlayerScore,
  punchlinePoints,
  scoopPoints,
  scramblePoints,
  type PlayerScore,
  type Solve,
} from "./score";

/** Older saves have no solve time, so they count for midday of their puzzle's date. */
const solveTime = (at: unknown, dateKey: string) =>
  new Date(typeof at === "number" && at > 0 ? at : `${dateKey}T12:00:00`);

function readSolve(key: string): Solve | null {
  if (key.startsWith(STORAGE_PREFIX)) {
    const rest = key.slice(STORAGE_PREFIX.length);
    const split = rest.lastIndexOf(":");
    const dateKey = rest.slice(split + 1);
    if (split < 0 || !isDateKey(dateKey)) return null;
    const { guesses, solvedAt } = loadLocalGame(rest.slice(0, split), dateKey);
    if (deriveGameStatus(guesses) !== "solved") return null;
    return { kind: "scoop", at: solveTime(solvedAt, dateKey), points: scoopPoints(guesses.length) };
  }

  const [, kind, dateKey = ""] = key.split(":");
  if ((kind !== "scramble" && kind !== "punchline") || !isDateKey(dateKey)) return null;
  const value = JSON.parse(window.localStorage.getItem(key) ?? "null") as {
    solved?: unknown;
    at?: unknown;
    startedAt?: unknown;
    misses?: unknown;
    changes?: unknown;
  } | null;
  if (value?.solved !== true) return null;
  const mistakes = Number(kind === "scramble" ? value.misses : value.changes) || 0;
  const seconds = kind === "punchline" ? punchlineSeconds(value.startedAt, value.at) : null;
  const points =
    kind === "scramble" ? scramblePoints(mistakes) : punchlinePoints(seconds, mistakes);
  return { kind, at: solveTime(value.at, dateKey), points, mistakes, seconds };
}

export function loadLocalScore(timeZone: string, now = new Date()): PlayerScore {
  const solves: Solve[] = [];
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (!key.startsWith("newsboy:")) continue;
      try {
        const solve = readSolve(key);
        if (solve) solves.push(solve);
      } catch {
        // One mangled save shouldn't wipe the rest of the score.
      }
    }
  } catch {
    // Storage denied: no score to show.
  }
  return computePlayerScore(solves, timeZone, now);
}
