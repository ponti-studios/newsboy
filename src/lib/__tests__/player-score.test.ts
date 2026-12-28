import { beforeEach, describe, expect, it } from "vitest";

import { db, eq, puzzleAttempts } from "~/lib/infrastructure/db";
import { keepWordPuzzle, type WordGame } from "../data/word-puzzles.server";

import {
  loadPlayerScore,
  recordPunchlineSolve,
  recordPunchlineStart,
  recordScrambleGuess,
} from "../data/player-score.server";
import { punchlinePoints } from "../player/score";

const USER = "player-score-test";
const id = async (game: WordGame, date: string) =>
  (await keepWordPuzzle(game, date, 1, { clue: "test" })).id;

beforeEach(async () => {
  await db.delete(puzzleAttempts).where(eq(puzzleAttempts.userId, USER));
});

describe("recordScrambleGuess", () => {
  it("counts misses until the solve, then leaves it alone", async () => {
    await recordScrambleGuess(USER, await id("scramble", "2031-03-10"), false);
    expect(await loadPlayerScore(USER, "UTC")).toMatchObject({ streak: 0, todayPoints: 0 });

    await recordScrambleGuess(USER, await id("scramble", "2031-03-10"), true);
    await recordScrambleGuess(USER, await id("scramble", "2031-03-10"), false);
    await recordScrambleGuess(USER, await id("scramble", "2031-03-10"), true);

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
    await recordPunchlineStart(USER, await id("punchline", "2031-03-10"));
    expect(await loadPlayerScore(USER, "UTC")).toMatchObject({ streak: 0, todayPoints: 0 });

    await recordPunchlineSolve(USER, await id("punchline", "2031-03-10"), 4);
    await recordPunchlineSolve(USER, await id("punchline", "2031-03-10"), 9);

    expect(await loadPlayerScore(USER, "UTC")).toMatchObject({ streak: 1, todayPoints: 155 });
  });

  it("pays no speed bonus for a solve it never saw start", async () => {
    await recordPunchlineSolve(USER, await id("punchline", "2031-03-11"), 0);

    expect(await loadPlayerScore(USER, "UTC")).toMatchObject({ todayPoints: 125 });
  });
});

describe("the shared attempts table", () => {
  it("keeps each game's puzzle for a date apart", async () => {
    await recordScrambleGuess(USER, await id("scramble", "2031-03-10"), true);
    await recordPunchlineSolve(USER, await id("punchline", "2031-03-10"), 0);

    expect(await loadPlayerScore(USER, "UTC")).toMatchObject({ todayPoints: 275 });
  });
});

describe("keepWordPuzzle", () => {
  it("keeps whatever a date first served", async () => {
    const first = await keepWordPuzzle("punchline", "2031-03-20", 1, { quip: "First" });
    const again = await keepWordPuzzle("punchline", "2031-03-20", 1, { quip: "Second" });

    expect(again).toMatchObject({ id: first.id, content: first.content });
  });
});
