import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { collectClaims, markClaimed } from "../player/claim";
import { loadLocalGame, saveLocalGame } from "../player/local-game";
import { loadLocalScore } from "../player/local-score";

const solved = [{ word: "SCOOP", states: Array(5).fill("correct") }];
const NOW = new Date("2026-05-20T18:00:00Z");

beforeEach(() => {
  const store: Record<string, string> = {};
  Object.defineProperties(store, {
    getItem: { value: (key: string) => store[key] ?? null },
    setItem: { value: (key: string, value: string) => void (store[key] = value) },
  });
  vi.stubGlobal("window", { localStorage: store });
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("loadLocalScore", () => {
  it("adds up all three games by the account rules", () => {
    saveLocalGame("reality", "2026-05-20", { guesses: solved, clue: "", detail: "" });
    window.localStorage.setItem(
      "newsboy:scramble:2026-05-20:2",
      JSON.stringify({ solved: true, misses: 1, at: NOW.getTime() }),
    );
    window.localStorage.setItem(
      "newsboy:punchline:2026-05-20",
      JSON.stringify({
        solved: true,
        changes: 0,
        startedAt: NOW.getTime() - 60_000,
        at: NOW.getTime(),
      }),
    );

    expect(loadLocalScore("UTC", NOW)).toMatchObject({
      todayPoints: 150 + 125 + 160,
      streak: 1,
      goldToday: true,
    });
  });

  it("ignores unfinished and mangled saves", () => {
    window.localStorage.setItem("newsboy:scramble:2026-05-20", JSON.stringify({ solved: false }));
    window.localStorage.setItem("newsboy:punchline:2026-05-20", "{");

    expect(loadLocalScore("UTC", NOW)).toMatchObject({ todayPoints: 0, streak: 0 });
  });

  it("keeps the first solve time when a board is saved again", () => {
    const game = { guesses: solved, clue: "", detail: "" };
    saveLocalGame("reality", "2026-05-20", game);
    vi.advanceTimersByTime(86_400_000);
    saveLocalGame("reality", "2026-05-20", game);

    expect(loadLocalGame("reality", "2026-05-20").solvedAt).toBe(NOW.getTime());
  });
});

describe("collectClaims", () => {
  it("offers each finished game once", () => {
    saveLocalGame("reality", "2026-05-20", { guesses: solved, clue: "", detail: "" });
    window.localStorage.setItem(
      "newsboy:scramble:2026-05-20:2",
      JSON.stringify({ solved: true, words: ["A"], finalAnswer: "B", misses: 1 }),
    );
    window.localStorage.setItem("newsboy:punchline:2026-05-20", JSON.stringify({ solved: false }));

    const claims = collectClaims();
    expect(claims.map((claim) => claim.game).sort()).toEqual(["scoop", "scramble"]);
    markClaimed(claims.map((claim) => claim.key));
    expect(collectClaims()).toEqual([]);
  });
});
