import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db, eq } from "../infrastructure/db";
import { wordPuzzles } from "../infrastructure/db/schema";
import { loadPunchline, puzzleFor } from "../punchline/game.server";
import { generatePunchline } from "../punchline/generate.server";

const chat = vi.hoisted(() => vi.fn());
vi.mock("../infrastructure/ai", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  chatCompletion: chat,
}));

const feed = vi.hoisted(() => vi.fn());
vi.mock("../generation/ingest.server", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchFeedItems: feed,
}));

const DATE = "2031-06-02";
const QUIP = "If the baker ran out of flour before the rush, I'd say the dough must go on.";

const answer = (content: object) => ({
  choices: [{ message: { content: JSON.stringify(content) } }],
  usage: { cost: 0.01 },
});
const draft = answer({
  candidates: [
    {
      article: 1,
      idiom: "the show must go on",
      originalWord: "show",
      punWord: "dough",
      quip: QUIP,
    },
  ],
});
const verdict = (lands: boolean) =>
  answer({ idiom: "the show must go on", lands, natural: true, familyFriendly: true });

const clean = () => db.delete(wordPuzzles).where(eq(wordPuzzles.dateUtc, DATE));

describe("generating a Punchline", () => {
  beforeEach(async () => {
    chat.mockReset();
    feed.mockReset().mockResolvedValue([
      {
        title: "Bakery sells out",
        link: "https://www.bbc.co.uk/news/articles/a",
        pubDate: new Date().toUTCString(),
        description: "",
      },
    ]);
    await clean();
  });

  // The test database persists between runs.
  afterAll(clean);

  it("tries again when a batch is turned down, then saves the winner once", async () => {
    chat
      .mockResolvedValueOnce(draft)
      .mockResolvedValueOnce(verdict(false))
      .mockResolvedValueOnce(draft)
      .mockResolvedValueOnce(verdict(true));

    expect(await generatePunchline(DATE)).toEqual({ created: 1, existing: 0, failed: 0 });
    expect((await loadPunchline(DATE)).quip).toBe(QUIP);

    expect(await generatePunchline(DATE)).toEqual({ created: 0, existing: 1, failed: 0 });
    expect(chat).toHaveBeenCalledTimes(4);
  });

  it("keeps the good draft when another one's review blows up", async () => {
    const second = QUIP.replace("baker", "cook");
    const pick = {
      article: 1,
      idiom: "the show must go on",
      originalWord: "show",
      punWord: "dough",
    };
    chat
      .mockResolvedValueOnce(
        answer({
          candidates: [
            { ...pick, quip: QUIP },
            { ...pick, punWord: "stew", quip: second.replace("dough", "stew") },
          ],
        }),
      )
      .mockRejectedValueOnce(new Error("provider hiccup"))
      .mockResolvedValueOnce(verdict(true));

    expect(await generatePunchline(DATE)).toEqual({ created: 1, existing: 0, failed: 0 });
    expect(chat).toHaveBeenCalledTimes(3);
  });

  it("leaves the built-in quip when the provider is down", async () => {
    chat.mockRejectedValue(new Error("provider down"));

    expect(await generatePunchline(DATE)).toEqual({ created: 0, existing: 0, failed: 1 });
    expect((await loadPunchline(DATE)).quip).toBe(puzzleFor(DATE).quip);
  });
});
