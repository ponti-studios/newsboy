import { describe, expect, it } from "vitest";

import { redactHeadline } from "../puzzle/headline";

const TITLE = "Local paperboy lands the biggest scoops in Boston, 'SCOOP' fans say";

const inked = (guesses: number, isOver = false) =>
  redactHeadline(TITLE, "SCOOP", guesses, isOver)
    .flatMap((word) => ("text" in word ? [word.text] : []))
    .join(" ");

describe("redactHeadline", () => {
  it("never shows the answer or its relatives before the end", () => {
    for (let guesses = 0; guesses <= 6; guesses++) {
      expect(inked(guesses).toUpperCase()).not.toContain("SCOOP");
    }
  });

  it("uncovers more with each guess, names last", () => {
    const shown = [0, 1, 2, 3, 4, 5].map((n) => inked(n).split(" ").length);
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
    expect(shown[5]).toBeGreaterThan(shown[0]!);
    expect(inked(0)).not.toContain("Boston");
    expect(inked(5)).toContain("Boston,");
  });

  it("keeps punctuation around a bar", () => {
    expect(redactHeadline(TITLE, "SCOOP", 0, false)).toContainEqual({
      before: "'",
      hidden: 5,
      after: "'",
    });
  });

  it("shows everything once the game is over", () => {
    expect(inked(2, true)).toBe(TITLE);
  });
});
