import { beforeEach, describe, expect, it, vi } from "vitest";

import { cleanAll } from "../data/test-db";
import { seedGameWithPuzzles } from "../lib/__tests__/test-helpers";
import { loadPlayerScore } from "../lib/data/player-score.server";
import {
  db,
  gamesAttempts,
  gamesPuzzles,
  puzzleAttempts,
  wordPuzzles,
} from "../lib/infrastructure/db";
import { getDateKey } from "../lib/puzzle/date";
import { action } from "./api.claim";

vi.mock("../server/auth", () => ({ getGameUser: async () => ({ id: "user-1" }) }));

beforeEach(cleanAll);

const claim = async (claims: object[]) => {
  const response = (await action({
    request: new Request("https://game.example.com/api/claim", {
      method: "POST",
      body: JSON.stringify({ claims }),
    }),
    params: {},
    context: {} as never,
  } as never)) as Response;
  return response.json();
};

async function seed() {
  const todayKey = getDateKey(new Date(), "UTC");
  await seedGameWithPuzzles([todayKey]);
  const [puzzle] = await db.select().from(gamesPuzzles);
  const topic = await db.query.gamesTopics.findFirst();
  await db.insert(wordPuzzles).values({
    game: "punchline",
    dateUtc: todayKey,
    number: 1,
    content: { cipher: "AB", quip: "HI", clue: { cipher: "A", plain: "H" } },
  });
  const scoop = {
    game: "scoop",
    key: "scoop",
    dateKey: todayKey,
    slug: topic!.slug,
    words: [puzzle!.answer.toUpperCase()],
  };
  const punchline = {
    game: "punchline",
    key: "punchline",
    dateKey: todayKey,
    guesses: { A: "H", B: "I" },
  };
  return { scoop, punchline };
}

describe("claiming guest games", () => {
  it("moves checked wins into the account once", async () => {
    const { scoop, punchline } = await seed();

    expect(await claim([scoop, punchline])).toEqual({ added: 2 });
    expect(await claim([scoop, punchline])).toEqual({ added: 0 });
    expect(await loadPlayerScore("user-1", "UTC")).toMatchObject({ streak: 1, todayPoints: 275 });
  });

  it("re-scores guesses itself and drops wrong answers", async () => {
    const { scoop, punchline } = await seed();

    await claim([
      { ...scoop, words: ["ZZZZZ"] },
      { ...punchline, guesses: { A: "N", B: "O" } },
    ]);

    const [attempt] = await db.select().from(gamesAttempts);
    expect(attempt!.status).toBe("playing");
    expect(await loadPlayerScore("user-1", "UTC")).toMatchObject({ todayPoints: 0 });
  });

  it("times a Punchline the account had only started from the imported play", async () => {
    const { punchline } = await seed();
    const [word] = await db.select().from(wordPuzzles);
    const solvedAt = Date.now();
    await db.insert(puzzleAttempts).values({
      userId: "user-1",
      puzzleId: word!.id,
      startedAt: new Date(solvedAt - 3_600_000),
    });

    await claim([{ ...punchline, startedAt: solvedAt - 60_000, solvedAt }]);

    expect(await loadPlayerScore("user-1", "UTC")).toMatchObject({ todayPoints: 160 });
  });
});
