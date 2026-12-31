import { beforeEach, describe, expect, it } from "vitest";

import { cleanAll } from "../../data/test-db";
import { loadNextGame } from "../data/next-game.server";
import { db, gamesAttempts, puzzleAttempts, wordPuzzles } from "../infrastructure/db";
import { SCRAMBLES_PER_DAY } from "../scramble/rules";
import { seedGameWithPuzzles } from "./test-helpers";

const TODAY = "2026-05-20";
const YESTERDAY = "2026-05-19";

beforeEach(cleanAll);

const next = () => loadNextGame("user-1", TODAY);

async function finishScoop(topicId: number, dateUtc: string) {
  await db.insert(gamesAttempts).values({
    hominemUserId: "user-1",
    gamesTopicId: topicId,
    dateUtc,
    status: "solved",
  });
}

/** Saves a day's word puzzles and, if asked, solves them. */
async function words(game: "scramble" | "punchline", dateUtc: string, solved: number[]) {
  const count = game === "scramble" ? SCRAMBLES_PER_DAY : 1;
  const rows = await db
    .insert(wordPuzzles)
    .values(
      Array.from({ length: count }, (_, i) => ({ game, dateUtc, number: i + 1, content: {} })),
    )
    .returning();
  const done = rows.filter((row) => solved.includes(row.number));
  if (done.length === 0) return;
  await db
    .insert(puzzleAttempts)
    .values(done.map((row) => ({ userId: "user-1", puzzleId: row.id, solvedAt: new Date() })));
}

const all = Array.from({ length: SCRAMBLES_PER_DAY }, (_, i) => i + 1);

describe("the next game", () => {
  it("starts with today's Scoop", async () => {
    await seedGameWithPuzzles([TODAY]);

    expect(await next()).toMatchObject({ name: "Scoop: Reality", to: "/reality" });
  });

  it("tries a game not played today before more of one that has been", async () => {
    const topic = await seedGameWithPuzzles([TODAY]);
    await finishScoop(topic.id, TODAY);
    await words("scramble", TODAY, [1]);

    expect(await next()).toMatchObject({ name: "Punchline", to: "/punchline" });
  });

  it("then offers the rest of today's", async () => {
    const topic = await seedGameWithPuzzles([TODAY]);
    await finishScoop(topic.id, TODAY);
    await words("scramble", TODAY, [1]);
    await words("punchline", TODAY, [1]);

    expect(await next()).toMatchObject({ to: "/scramble?n=2" });
  });

  it("goes back to the newest unplayed once today is cleared", async () => {
    const topic = await seedGameWithPuzzles(["2026-05-17", YESTERDAY, TODAY]);
    await finishScoop(topic.id, TODAY);
    await finishScoop(topic.id, YESTERDAY);
    await words("scramble", TODAY, all);
    await words("punchline", TODAY, [1]);

    expect(await next()).toMatchObject({ to: "/reality/2026-05-17", dateKey: "2026-05-17" });
  });

  it("has nothing once everything is done", async () => {
    await words("scramble", TODAY, all);
    await words("punchline", TODAY, [1]);

    expect(await next()).toBeNull();
  });
});
