import { beforeEach, describe, expect, it, vi } from "vitest";

import { cleanAll } from "../data/test-db";
import { seedGameWithPuzzles } from "../lib/__tests__/test-helpers";
import { recordScrambleGuess } from "../lib/data/player-score.server";
import { db, wordPuzzles } from "../lib/infrastructure/db";
import { getDateKey } from "../lib/puzzle/date";
import { loader } from "./today";

vi.mock("../server/auth", () => ({
  getGameUser: async () => ({ id: "user-1" }),
  loginUrl: () => "/login",
}));

beforeEach(cleanAll);

describe("today's edition loader", () => {
  it("reports what the account has finished today", async () => {
    const todayKey = getDateKey(new Date(), "UTC");
    await seedGameWithPuzzles([todayKey]);
    const [hotType] = await db
      .insert(wordPuzzles)
      .values({ game: "scramble", dateUtc: todayKey, number: 1, content: {} })
      .returning();
    await recordScrambleGuess("user-1", hotType!.id, true);

    const { source, signedIn } = await loader({
      request: new Request("https://game.example.com/today"),
      params: {},
      context: {} as never,
    } as never);

    expect(signedIn).toBe(true);
    expect(source.scoops).toMatchObject([{ dateKey: todayKey, status: "new", guesses: 0 }]);
    expect(source.scramble[1]).toBe("solved");
    expect(source.punchline).toBe("new");
  });
});
