import { describe, expect, it } from "vitest";

import { isSolution, puzzleFor, toPublicPunchline } from "./game.server";
import { PUZZLES } from "./puzzles.server";
import { assign, isChange, decode } from "./rules";

/** The key the quip itself implies, or null if the cipher isn't a one-to-one swap. */
function keyOf(cipher: string, quip: string) {
  const plain = quip.toUpperCase();
  const key = new Map<string, string>();
  if (cipher.length !== plain.length) return null;
  for (let i = 0; i < cipher.length; i++) {
    const [c, p] = [cipher[i]!, plain[i]!];
    if (!/[A-Z]/.test(c)) {
      if (c !== p) return null;
    } else if (c === p || (key.get(c) ?? p) !== p) return null;
    else key.set(c, p);
  }
  return new Set(key.values()).size === key.size ? key : null;
}

describe("punchline puzzles", () => {
  it("are all fair letter swaps whose clue is true", () => {
    for (const { quip, cipher, clue } of PUZZLES) {
      expect(keyOf(cipher, quip)?.get(clue.cipher)).toBe(clue.plain);
    }
  });

  it("serve one a day without leaking the quip", () => {
    expect(puzzleFor("2027-01-01")).not.toBe(puzzleFor("2027-01-02"));
    expect(JSON.stringify(toPublicPunchline("2027-01-01"))).not.toContain(
      puzzleFor("2027-01-01").quip,
    );
  });

  it("accept the decoded quip and nothing else", () => {
    const puzzle = puzzleFor("2027-01-01");
    const guesses = Object.fromEntries(keyOf(puzzle.cipher, puzzle.quip)!);
    expect(isSolution(puzzle, decode(puzzle.cipher, guesses))).toBe(true);
    expect(isSolution(puzzle, decode(puzzle.cipher, {}))).toBe(false);
  });

  it("moves a letter rather than using it twice", () => {
    expect(assign({ A: "E" }, "B", "E")).toEqual({ B: "E" });
  });
});

describe("isChange", () => {
  it("counts a swap or a move, not a fresh letter", () => {
    expect(isChange({ A: "T" }, assign({ A: "T" }, "B", "E"))).toBe(false);
    expect(isChange({ A: "T" }, assign({ A: "T" }, "A", "E"))).toBe(true);
    expect(isChange({ A: "T" }, assign({ A: "T" }, "B", "T"))).toBe(true);
    expect(isChange({ A: "T" }, assign({ A: "T" }, "A", "T"))).toBe(false);
  });
});
