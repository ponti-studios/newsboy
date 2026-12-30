import { beforeEach, describe, expect, it } from "vitest";

import { db, eq, gamesTopics, puzzleAttempts, wordPuzzles } from "~/lib/infrastructure/db";

import { cleanAll } from "../../data/test-db";
import { createAttempt } from "../data/attempts.server";
import { loadHistoryCalendar } from "../data/history-calendar.server";
import { seedGameWithPuzzles } from "./test-helpers";

beforeEach(async () => {
  await cleanAll();
  await db.execute("DELETE FROM labs.games_puzzle_attempts");
  await db.execute("DELETE FROM labs.games_word_puzzles");
});

describe("loadHistoryCalendar", () => {
  it("lines up all three games with one player's progress", async () => {
    const game = await seedGameWithPuzzles(["2026-12-20", "2026-12-21"]);
    await createAttempt("user-1", game.id, "2026-12-20");
    const [hot, , quip] = await db
      .insert(wordPuzzles)
      .values([
        { game: "scramble", dateUtc: "2026-12-20", number: 1 },
        { game: "scramble", dateUtc: "2026-12-20", number: 2 },
        { game: "punchline", dateUtc: "2026-12-20", number: 1 },
      ])
      .returning();
    await db.insert(puzzleAttempts).values([
      { userId: "user-1", puzzleId: hot!.id, solvedAt: new Date() },
      { userId: "user-1", puzzleId: quip!.id },
      { userId: "someone-else", puzzleId: quip!.id, solvedAt: new Date() },
    ]);

    const calendar = await loadHistoryCalendar("user-1", "2026-12", "2026-12-29");

    expect(calendar.firstKey).toBe("2026-12-20");
    expect(calendar.days["2026-12-20"]).toEqual({
      scoop: { reality: "started" },
      scramble: { 1: "solved", 2: "new" },
      punchline: "started",
    });
    expect(calendar.days["2026-12-21"]).toEqual({
      scoop: { reality: "new" },
      scramble: {},
      punchline: null,
    });
    expect(Object.keys(calendar.days["2026-12-29"]!.scramble)).toHaveLength(10);
  });

  it("keeps a retired topic only where the player has history in it", async () => {
    const retired = await seedGameWithPuzzles(["2026-12-20", "2026-12-21"], { slug: "tmz" });
    await db.update(gamesTopics).set({ active: false }).where(eq(gamesTopics.id, retired.id));
    await createAttempt("user-1", retired.id, "2026-12-20");

    const calendar = await loadHistoryCalendar("user-1", "2026-12", "2026-12-29");

    expect(calendar.topics.map((topic) => topic.slug)).toContain("tmz");
    expect(calendar.days["2026-12-20"]?.scoop).toEqual({ tmz: "started" });
    expect(calendar.days["2026-12-21"]).toBeUndefined();
  });

  it("shows no progress to a signed-out visitor", async () => {
    await seedGameWithPuzzles(["2026-12-20"]);
    const [quip] = await db
      .insert(wordPuzzles)
      .values({ game: "punchline", dateUtc: "2026-12-20" })
      .returning();
    await db
      .insert(puzzleAttempts)
      .values({ userId: "user-1", puzzleId: quip!.id, solvedAt: new Date() });

    const calendar = await loadHistoryCalendar(null, "2026-12", "2026-12-29");

    expect(calendar.days["2026-12-20"]?.punchline).toBe("new");
  });
});
