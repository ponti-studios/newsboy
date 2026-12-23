import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { action } from "../../routes/api.scramble.check";
import { buildScrambleShareText } from "../player/share";
import {
  getScramblePuzzle,
  isScrambleSolved,
  isWordCorrect,
  toPublicScramble,
} from "../scramble/game.server";
import { SCRAMBLE_PUZZLES } from "../scramble/puzzles.server";
import { extractLetters } from "../scramble/rules";

const letters = (word: string) => [...word].sort().join("");
const dictionary = readFileSync(new URL("../../data/words/5.txt", import.meta.url), "utf-8")
  .split("\n")
  .map((word) => word.trim());

const DATE = "2026-03-10";
const puzzle = getScramblePuzzle(DATE);
const answers = puzzle.words.map((word) => word.answer);

describe("scramble content", () => {
  it.each(SCRAMBLE_PUZZLES.map((entry) => [entry.finalAnswer, entry] as const))(
    "%s is consistent",
    (_, { words, finalAnswer }) => {
      expect(words).toHaveLength(4);
      for (const { answer, scramble, positions } of words) {
        expect(scramble).not.toBe(answer);
        expect(letters(scramble)).toBe(letters(answer));
        expect(dictionary.filter((word) => letters(word) === letters(scramble))).toEqual([answer]);
        expect(positions.every((p) => p >= 1 && p <= answer.length)).toBe(true);
        expect(new Set(positions).size).toBe(positions.length);
      }
      const extracted = words.map((w) => extractLetters(w.answer, w.positions)).join("");
      expect(letters(extracted)).toBe(letters(finalAnswer));
      expect(extracted).not.toBe(finalAnswer);
    },
  );
});

describe("daily selection", () => {
  it("is stable for a date, changes the next day, and cycles", () => {
    expect(getScramblePuzzle(DATE)).toBe(puzzle);
    expect(getScramblePuzzle("2026-03-11")).not.toBe(puzzle);
    expect(getScramblePuzzle("2026-01-01")).toBe(SCRAMBLE_PUZZLES[0]);
    expect(getScramblePuzzle("2025-12-31")).toBe(SCRAMBLE_PUZZLES.at(-1));
  });

  it("does not send answers to the browser", () => {
    const serialized = JSON.stringify(toPublicScramble(DATE));
    for (const secret of [...answers, puzzle.finalAnswer]) {
      expect(serialized).not.toContain(secret);
    }
  });
});

describe("answer checking", () => {
  it("checks words case-insensitively", () => {
    expect(isWordCorrect(DATE, 0, answers[0].toLowerCase())).toBe(true);
    expect(isWordCorrect(DATE, 0, "")).toBe(false);
  });

  it("completes only with every word and the final answer correct", () => {
    expect(isScrambleSolved(DATE, answers, puzzle.finalAnswer)).toBe(true);
    expect(isScrambleSolved(DATE, answers, "WRONG")).toBe(false);
    expect(isScrambleSolved(DATE, answers, "")).toBe(false);
    expect(isScrambleSolved(DATE, ["", ...answers.slice(1)], puzzle.finalAnswer)).toBe(false);
  });

  const post = (body: unknown) =>
    action({
      request: new Request("http://localhost/api/scramble/check", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    } as never);

  it("answers over the API and refuses future dates", async () => {
    const ok = await post({ dateKey: DATE, index: 0, answer: answers[0] });
    expect(await ok.json()).toEqual({ correct: true });
    expect((await post({ dateKey: "2999-01-01", index: 0, answer: "X" })).status).toBe(400);
    expect((await post(null)).status).toBe(400);
  });
});

describe("share text", () => {
  it("links to the game without spoilers", () => {
    const text = buildScrambleShareText(DATE, "https://newsboy.ponti.io/");
    expect(text).toContain("10 Mar 2026");
    expect(text).toContain("https://newsboy.ponti.io/scramble?src=share");
    for (const secret of [...answers, puzzle.finalAnswer]) expect(text).not.toContain(secret);
  });
});
