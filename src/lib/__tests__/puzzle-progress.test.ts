import { beforeEach, describe, expect, it } from "vitest";

import { db, puzzleAttempts, wordPuzzles } from "~/lib/infrastructure/db";

import { loadPunchlineAccount, saveProgress } from "../data/puzzle-progress.server";

const quip = { quip: "A CAB", cipher: "X YXZ", clue: { cipher: "X", plain: "A" } };

let puzzleId: number;

beforeEach(async () => {
  await db.execute("DELETE FROM labs.games_puzzle_attempts");
  await db.execute("DELETE FROM labs.games_word_puzzles");
  const [row] = await db
    .insert(wordPuzzles)
    .values({ game: "punchline", dateUtc: "2026-12-20" })
    .returning();
  puzzleId = row!.id;
});

const load = () => loadPunchlineAccount("user-1", puzzleId, quip);
const save = (guesses: Record<string, string>, at: number) =>
  saveProgress("user-1", puzzleId, "punchline", { guesses, changes: 0, at });

describe("saveProgress", () => {
  it("keeps the newest board, and starts the Punchline clock", async () => {
    await save({ Y: "C" }, 2000);
    await save({ Y: "B" }, 1000);

    expect(await load()).toMatchObject({ guesses: { Y: "C" }, solved: false, at: 2000 });
    const [row] = await db.select().from(puzzleAttempts);
    expect(row!.startedAt).not.toBeNull();
  });

  it("fills in the answers once solved, whatever a stale device sends", async () => {
    await db.insert(puzzleAttempts).values({ userId: "user-1", puzzleId, solvedAt: new Date() });
    await save({ Y: "Q" }, 3000);

    expect(await load()).toMatchObject({ guesses: { X: "A", Y: "C", Z: "B" }, solved: true });
  });
});
