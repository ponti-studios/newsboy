import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import { action } from "../../routes/api.scramble.check";
import {
  getFallbackPuzzle,
  isScrambleSolved,
  isWordCorrect,
  toPublicScramble,
} from "../scramble/game.server";
import { SCRAMBLE_PUZZLES } from "../scramble/puzzles.server";
import { takeAvailable, usedTiles } from "../scramble/play";
import { extractLetters, SCRAMBLES_PER_DAY } from "../scramble/rules";

// A back issue only answers to someone with an account.
vi.mock("../../server/auth", () => ({ getGameUser: async () => ({ id: "user-1" }) }));

const letters = (word: string) => [...word].sort().join("");
const dictionary = readFileSync(new URL("../../data/words/5.txt", import.meta.url), "utf-8")
  .split("\n")
  .map((word) => word.trim());

const DATE = "2026-03-10";
const puzzle = getFallbackPuzzle(DATE);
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
    expect(getFallbackPuzzle(DATE)).toBe(puzzle);
    expect(getFallbackPuzzle("2026-03-11")).not.toBe(puzzle);
    expect(getFallbackPuzzle("2026-01-01")).toBe(SCRAMBLE_PUZZLES[0]);
    expect(getFallbackPuzzle("2025-12-31")).toBe(SCRAMBLE_PUZZLES.at(-1));
  });

  it("gives each of a day's numbers its own stand-in", () => {
    const day = Array.from({ length: SCRAMBLES_PER_DAY }, (_, i) => getFallbackPuzzle(DATE, i + 1));
    expect(new Set(day).size).toBe(SCRAMBLES_PER_DAY);
  });

  it("does not send answers to the browser", () => {
    const serialized = JSON.stringify(toPublicScramble(DATE, puzzle));
    for (const secret of [...answers, puzzle.finalAnswer]) {
      expect(serialized).not.toContain(secret);
    }
  });
});

describe("answer checking", () => {
  it("checks words case-insensitively", () => {
    expect(isWordCorrect(puzzle, 0, answers[0].toLowerCase())).toBe(true);
    expect(isWordCorrect(puzzle, 0, "")).toBe(false);
  });

  it("completes only with every word and the final answer correct", () => {
    expect(isScrambleSolved(puzzle, answers, puzzle.finalAnswer)).toBe(true);
    expect(isScrambleSolved(puzzle, answers, "WRONG")).toBe(false);
    expect(isScrambleSolved(puzzle, answers, "")).toBe(false);
    expect(isScrambleSolved(puzzle, ["", ...answers.slice(1)], puzzle.finalAnswer)).toBe(false);
  });

  const post = (body: unknown) =>
    action({
      request: new Request("http://localhost/api/scramble/check", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    } as never);

  it("answers over the API, and refuses future dates and replaced puzzles", async () => {
    const { id } = toPublicScramble(DATE, puzzle);
    const stale = await post({ dateKey: DATE, id: "OLD", index: 0, answer: answers[0] });
    expect(stale.status).toBe(409);
    const ok = await post({ dateKey: DATE, id, index: 0, answer: answers[0] });
    expect(await ok.json()).toEqual({ correct: true });
    expect((await post({ dateKey: "2999-01-01", id, index: 0, answer: "X" })).status).toBe(400);
    expect((await post(null)).status).toBe(400);
  });
});

describe("tile play", () => {
  it("accepts only letters the tiles can supply", () => {
    expect(takeAvailable("LLAZL", "ALL")).toBe("LLA");
    expect(usedTiles("LA", "ALL")).toEqual([true, true, false]);
  });
});
