import { beforeEach, describe, expect, it } from "vitest";

import { db, eq, scrambleAttempts } from "~/lib/infrastructure/db";

import { loadPlayerScore, recordScrambleGuess } from "../data/player-score.server";

const USER = "player-score-test";

describe("recordScrambleGuess", () => {
  beforeEach(async () => {
    await db.delete(scrambleAttempts).where(eq(scrambleAttempts.hominemUserId, USER));
  });

  it("counts misses until the solve, then leaves it alone", async () => {
    await recordScrambleGuess(USER, "2026-03-10", 1, false);
    expect(await loadPlayerScore(USER, "UTC")).toMatchObject({ streak: 0, todayPoints: 0 });

    await recordScrambleGuess(USER, "2026-03-10", 1, true);
    await recordScrambleGuess(USER, "2026-03-10", 1, false);
    await recordScrambleGuess(USER, "2026-03-10", 1, true);

    expect(await loadPlayerScore(USER, "UTC")).toMatchObject({ streak: 1, todayPoints: 125 });
  });
});
