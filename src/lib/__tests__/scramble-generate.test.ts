import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "../infrastructure/db";
import { articles, gamesTopics, scramblePuzzles } from "../infrastructure/db/schema";
import { composeScrambleWords } from "../scramble/compose";
import { loadScramblePuzzle } from "../scramble/game.server";
import { generateScramble } from "../scramble/generate.server";
import { extractLetters } from "../scramble/rules";
import { SCRAMBLE_WORD_POOL } from "../scramble/word-pool";

const chat = vi.hoisted(() => vi.fn());
vi.mock("../infrastructure/ai", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  chatCompletion: chat,
}));

const letters = (word: string) => [...word].sort().join("");
const DATE = "2031-05-02";
const URL_A = "https://example.com/scramble-test-a";

const reply = (...candidates: object[]) => ({
  choices: [{ message: { content: JSON.stringify({ candidates }) } }],
  usage: { cost: 0.01 },
});

describe("composing words for a news answer", () => {
  it.each(["BUDGET", "VERDICT", "ELECTION"])("builds four words for %s", (answer) => {
    const words = composeScrambleWords(answer)!;
    expect(words).toHaveLength(4);
    const extracted = words.map((w) => extractLetters(w.answer, w.positions)).join("");
    expect(letters(extracted)).toBe(letters(answer));
    for (const word of words) {
      expect(SCRAMBLE_WORD_POOL).toContain(word.answer);
      expect(letters(word.scramble)).toBe(letters(word.answer));
      expect(word.scramble).not.toBe(word.answer);
    }
  });

  it("rejects answers it cannot use", () => {
    expect(composeScrambleWords("VOTE")).toBeNull();
    expect(composeScrambleWords("TWO WORD")).toBeNull();
  });
});

describe("generating from headlines", () => {
  beforeEach(async () => {
    chat.mockReset();
    await db.delete(scramblePuzzles);
    await db.delete(articles).where(eq(articles.url, URL_A));
    await db
      .insert(gamesTopics)
      .values({
        slug: "scramble-test",
        name: "Scramble test",
        feedUrl: "https://example.com/scramble-test-feed",
        feedLabel: "Test",
        systemPromptPath: "src/prompts/game-generation.md",
      })
      .onConflictDoNothing();
    const [topic] = await db
      .select()
      .from(gamesTopics)
      .where(eq(gamesTopics.slug, "scramble-test"));
    await db.insert(articles).values({
      gamesTopicId: topic.id,
      url: URL_A,
      title: "Council passes spending plan",
      publishedAt: new Date(),
    });
  });

  // The test database persists between runs.
  afterAll(async () => {
    await db.delete(scramblePuzzles);
    await db.delete(articles).where(eq(articles.url, URL_A));
    await db.delete(gamesTopics).where(eq(gamesTopics.slug, "scramble-test"));
  });

  it("stores the first usable candidate and serves it", async () => {
    chat.mockResolvedValue(
      reply(
        { finalAnswer: "BUDGET", clue: "The budget passed", url: URL_A },
        { finalAnswer: "LEDGER", clue: "Balanced", url: "https://elsewhere.example" },
        { finalAnswer: "THRIFT", clue: "The council's new virtue", url: URL_A },
      ),
    );
    expect(await generateScramble(DATE)).toBe("created");

    const served = await loadScramblePuzzle(DATE);
    expect(served.finalAnswer).toBe("THRIFT");
    expect(served.source).toEqual({ title: "Council passes spending plan", url: URL_A });
    expect(await generateScramble(DATE)).toBe("exists");
    expect(chat).toHaveBeenCalledTimes(1);
  });

  it("gives up after bounded attempts and leaves the fallback in place", async () => {
    chat.mockRejectedValue(new Error("provider down"));
    expect(await generateScramble(DATE)).toBe("failed");
    expect(chat).toHaveBeenCalledTimes(3);
    expect((await loadScramblePuzzle(DATE)).source).toBeUndefined();
  });
});
