import { beforeEach, describe, expect, it } from "vitest";

import { cleanAll } from "../data/test-db";
import { seedGameWithPuzzles } from "../lib/__tests__/test-helpers";
import { db, gamesPuzzles } from "../lib/infrastructure/db";
import { addDaysToDateKey, getDateKey } from "../lib/puzzle/date";
import { action } from "./api.$topic.story";

beforeEach(cleanAll);

async function seed(dateKey: string) {
  await seedGameWithPuzzles([dateKey, getDateKey(new Date(), "UTC")]);
  const [puzzle] = await db.select().from(gamesPuzzles);
  const topic = await db.query.gamesTopics.findFirst();
  const ask = async (words: string[]) =>
    (await action({
      request: new Request("https://game.example.com/api/story", {
        method: "POST",
        body: JSON.stringify({ dateKey, words }),
      }),
      params: { topic: topic!.slug },
      context: {} as never,
    } as never)) as Response;
  return { answer: puzzle!.answer.toUpperCase(), ask };
}

const daysAgo = (days: number) => addDaysToDateKey(getDateKey(new Date(), "UTC"), -days)!;

describe("a finished game's story", () => {
  it("comes back once the game is over", async () => {
    const { answer, ask } = await seed(daysAgo(1));

    const response = await ask([answer]);

    expect(response.status).toBe(200);
    expect((await response.json()).sources).toHaveLength(1);
  });

  it("stays hidden while the game is still going", async () => {
    const { ask } = await seed(daysAgo(1));

    expect((await ask(["ZZZZZ"])).status).toBe(404);
  });

  it("stays hidden for back issues guests can't play", async () => {
    const { answer, ask } = await seed(daysAgo(5));

    expect((await ask([answer])).status).toBe(404);
  });
});
