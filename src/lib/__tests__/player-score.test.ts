import { beforeEach, describe, expect, it } from "vitest";

import { db, eq, puzzleAttempts } from "~/lib/infrastructure/db";

import {
  loadPlayerScore,
  recordPunchlineSolve,
  recordPunchlineStart,
  recordScrambleGuess,
} from "../data/player-score.server";
import { punchlinePoints } from "../player/score";

const USER = "player-score-test";

beforeEach(async () => {
  await db.delete(puzzleAttempts).where(eq(puzzleAttempts.hominemUserId, USER));
});

describe("recordScrambleGuess", () => {
  it("counts misses until the solve, then leaves it alone", async () => {
    await recordScrambleGuess(USER, "2026-03-10", 1, false);
    expect(await loadPlayerScore(USER, "UTC")).toMatchObject({ streak: 0, todayPoints: 0 });

    await recordScrambleGuess(USER, "2026-03-10", 1, true);
    await recordScrambleGuess(USER, "2026-03-10", 1, false);
    await recordScrambleGuess(USER, "2026-03-10", 1, true);

    expect(await loadPlayerScore(USER, "UTC")).toMatchObject({ streak: 1, todayPoints: 125 });
  });
});

describe("punchlinePoints", () => {
  it.each([
    [60, 0, 160],
    [180, 3, 160],
    [420, 5, 134],
    [720, 8, 100],
    [3600, 50, 100],
    [null, 0, 125],
  ])("%s seconds and %s changes is %s", (seconds, changes, points) => {
    expect(punchlinePoints(seconds, changes)).toBe(points);
  });
});

describe("recording a Punchline", () => {
  it("scores a timed solve once", async () => {
    await recordPunchlineStart(USER, "2026-03-10");
    expect(await loadPlayerScore(USER, "UTC")).toMatchObject({ streak: 0, todayPoints: 0 });

    await recordPunchlineSolve(USER, "2026-03-10", 4);
    await recordPunchlineSolve(USER, "2026-03-10", 9);

    expect(await loadPlayerScore(USER, "UTC")).toMatchObject({ streak: 1, todayPoints: 155 });
  });

  it("pays no speed bonus for a solve it never saw start", async () => {
    await recordPunchlineSolve(USER, "2026-03-11", 0);

    expect(await loadPlayerScore(USER, "UTC")).toMatchObject({ todayPoints: 125 });
  });
});

describe("the shared attempts table", () => {
  it("keeps each game's puzzle for a date apart", async () => {
    await recordScrambleGuess(USER, "2026-03-10", 1, true);
    await recordPunchlineSolve(USER, "2026-03-10", 0);

    expect(await loadPlayerScore(USER, "UTC")).toMatchObject({ todayPoints: 275 });
  });
});
