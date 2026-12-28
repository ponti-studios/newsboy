import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { cleanAll } from "../../data/test-db";
import { db, eq } from "../infrastructure/db";
import { articles, gamesPuzzles, wordPuzzles } from "../infrastructure/db/schema";
import { composeScrambleWords } from "../scramble/compose";
import { loadScramblePuzzle } from "../scramble/game.server";
import { generateScrambles, topStories } from "../scramble/generate.server";
import { extractLetters } from "../scramble/rules";
import { SCRAMBLE_WORD_POOL } from "../scramble/word-pool";
import { seedGame } from "./test-helpers";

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

const url = (slug: string) => `https://www.bbc.co.uk/news/articles/${slug}`;
const item = (slug: string, title: string) => ({
  title,
  link: `${url(slug)}?at_medium=RSS`,
  pubDate: new Date().toUTCString(),
  description: "",
});

const letters = (word: string) => [...word].sort().join("");
const DATE = "2031-05-02";

const answer = (content: object) => ({
  choices: [{ message: { content: JSON.stringify(content) } }],
  usage: { cost: 0.01 },
});
const reply = (...candidates: object[]) => answer({ candidates });
const solved = (guess: string) =>
  answer({ guess, ordinaryWord: true, familyFriendly: true, playful: true });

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

describe("generating from the news", () => {
  beforeEach(async () => {
    chat.mockReset();
    feed.mockReset().mockResolvedValue([
      item("a", "Council passes spending plan"),
      item("b", "Harbour reopens after storm"),
      // Not a written story, and too old to be today's news.
      { ...item("c", "Live updates"), link: "https://www.bbc.co.uk/news/live/c" },
      { ...item("d", "Last month's story"), pubDate: "Mon, 01 Jan 2001 00:00:00 GMT" },
    ]);
    await db.delete(wordPuzzles).where(eq(wordPuzzles.dateUtc, DATE));
  });

  // The test database persists between runs.
  afterAll(async () => {
    await db.delete(wordPuzzles).where(eq(wordPuzzles.dateUtc, DATE));
  });

  it("keeps each written story from today once", async () => {
    const stories = await topStories(new Date());
    expect(stories.map((story) => story.url)).toEqual([url("a"), url("b")]);
  });

  it("numbers one puzzle per story, then tops up without repeating", async () => {
    chat
      .mockResolvedValueOnce(reply({ finalAnswer: "THRIFT", clue: "A new virtue", article: 1 }))
      .mockResolvedValueOnce(solved("THRIFT"))
      .mockResolvedValueOnce(reply({ finalAnswer: "ANCHOR", clue: "It holds fast", article: 1 }))
      .mockResolvedValueOnce(solved("ANCHOR"));
    expect(await generateScrambles(DATE)).toEqual({ created: 2, existing: 0, failed: 8 });

    const first = await loadScramblePuzzle(DATE);
    expect(first.finalAnswer).toBe("THRIFT");
    expect(first.source).toEqual({ title: "Council passes spending plan", url: url("a") });
    expect((await loadScramblePuzzle(DATE, 2)).finalAnswer).toBe("ANCHOR");

    expect(await generateScrambles(DATE)).toEqual({ created: 0, existing: 2, failed: 8 });
    expect(chat).toHaveBeenCalledTimes(4);
  });

  it("starts with the article behind the date's Daily Word", async () => {
    await cleanAll();
    const game = await seedGame({
      slug: "technology",
      feedUrl: "https://feeds.bbci.co.uk/news/technology/rss.xml",
    });
    const [article] = await db
      .insert(articles)
      .values({ gamesTopicId: game.id, url: url("paired"), title: "Chip plant opens" })
      .returning();
    await db.insert(gamesPuzzles).values({
      gamesTopicId: game.id,
      articleId: article!.id,
      dateUtc: DATE,
      answer: "CHIPS",
      answerType: "storyline",
      normalizedAnswer: "CHIPS",
      clue: "Made in the new plant",
      detail: "A new plant",
    });
    chat
      .mockResolvedValueOnce(reply({ finalAnswer: "THRIFT", clue: "A new virtue", article: 1 }))
      .mockResolvedValueOnce(solved("THRIFT"))
      .mockResolvedValue(reply());

    await generateScrambles(DATE);

    expect((await loadScramblePuzzle(DATE)).source).toEqual({
      title: "Chip plant opens",
      url: url("paired"),
    });
    await cleanAll();
  });

  it("stops after repeated failures and leaves the fallbacks in place", async () => {
    chat.mockRejectedValue(new Error("provider down"));
    expect(await generateScrambles(DATE)).toEqual({ created: 0, existing: 0, failed: 10 });
    expect(chat).toHaveBeenCalledTimes(9);
    expect((await loadScramblePuzzle(DATE)).source).toBeUndefined();
  });
});
