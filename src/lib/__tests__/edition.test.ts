import { afterEach, describe, expect, it, vi } from "vitest";

import {
  editionStories,
  markScoopDone,
  nextStory,
  withLocalEdition,
  type EditionSource,
} from "../player/edition";
import {
  buildEditionShareText,
  buildPunchlineShareText,
  buildScrambleShareText,
} from "../player/share";

const scoop = { slug: "reality", name: "Reality TV", dateKey: "2026-12-30", guesses: 0 };
const fresh: EditionSource = {
  todayKey: "2026-12-30",
  scoops: [{ ...scoop, status: "new" }],
  scramble: {},
  punchline: "new",
};

describe("editionStories", () => {
  it("starts with nothing done and nothing to share", () => {
    const stories = editionStories(fresh);

    expect(stories.map((story) => story.done)).toEqual([false, false, false]);
    expect(stories.every((story) => story.share === "")).toBe(true);
  });

  it("counts any finished topic, one Hot Type and the Punchline", () => {
    const stories = editionStories(
      {
        ...fresh,
        scoops: [
          { ...scoop, status: "new" },
          { ...scoop, slug: "tech", name: "Tech News", status: "solved", guesses: 3 },
        ],
        scramble: { 1: "solved", 2: "started" },
        punchline: "solved",
      },
      0,
    );

    expect(stories.every((story) => story.done)).toBe(true);
    expect(stories.map((story) => story.share)).toEqual([
      "📰 Scoop 3/6",
      "🔠 Hot Type 1/10",
      "😂 Punchline cracked, clean ink",
    ]);
  });
});

describe("share text", () => {
  const origin = "https://newsboy.example";

  it("sends a back issue's friends to today's Hot Type", () => {
    const solve = { dateKey: "2026-12-01", number: 3, misses: 1 };

    expect(buildScrambleShareText(solve, true, origin)).toContain("/scramble?n=3&src=share");
    expect(buildScrambleShareText(solve, false, origin)).toContain("/scramble?src=share");
    expect(buildScrambleShareText(solve, true, origin)).toContain("1 miss");
  });

  it("describes a Punchline solve and an edition", () => {
    expect(buildPunchlineShareText({ dateKey: "2026-12-30", changes: 2 }, origin)).toContain(
      "2 changes",
    );
    expect(
      buildEditionShareText({ dateKey: "2026-12-30", lines: ["a"], streak: 4 }, origin),
    ).toContain("🔥 4 days in a row\n\nhttps://newsboy.example/today?src=share");
  });
});

describe("what this device adds", () => {
  afterEach(() => vi.unstubAllGlobals());

  const store = (entries: Record<string, string> = {}) => {
    const localStorage = Object.assign(entries, {
      getItem: (key: string) => entries[key] ?? null,
      setItem: (key: string, value: string) => void (entries[key] = value),
    });
    for (const method of ["getItem", "setItem"]) {
      Object.defineProperty(localStorage, method, { enumerable: false });
    }
    vi.stubGlobal("window", { localStorage });
  };
  const miss = { word: "CRANE", states: Array(5).fill("absent") };

  it("never lets signed-out guesses overwrite the account's solve", () => {
    store({
      "newsboy:game:reality:2026-12-30": JSON.stringify({ guesses: Array(6).fill(miss) }),
    });
    const account: EditionSource = {
      ...fresh,
      scoops: [{ ...scoop, status: "solved", guesses: 2 }],
    };

    expect(withLocalEdition(account, true).scoops).toEqual(account.scoops);
  });

  it("stops offering a signed-in Scoop once it's marked finished", () => {
    store();
    expect(nextStory("punchline", "2026-12-30", "reality")?.name).toBe("Scoop");

    markScoopDone("2026-12-30");

    expect(nextStory("punchline", "2026-12-30", "reality")?.name).toBe("Hot Type");
  });
});
