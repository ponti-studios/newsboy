import { describe, expect, it } from "vitest";

import { editionStories, type EditionSource } from "../player/edition";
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
