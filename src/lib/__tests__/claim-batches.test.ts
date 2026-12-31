import { afterEach, describe, expect, it, vi } from "vitest";

import { drainClaims } from "../player/claim";

function stubStorage(saves: number, writable = true) {
  const store: Record<string, string> = {};
  for (let i = 0; i < saves; i++) {
    store[`newsboy:game:topic${i}:2026-05-20`] = JSON.stringify({
      guesses: [{ word: "TRASH", states: Array(5).fill("correct") }],
    });
  }
  const localStorage = new Proxy(store, {
    get: (target, name: string) => {
      if (name === "getItem") return (key: string) => target[key] ?? null;
      if (name === "setItem")
        return (key: string, value: string) => {
          if (!writable) throw new Error("full");
          target[key] = value;
        };
      return target[name];
    },
  });
  vi.stubGlobal("window", { localStorage });
}

afterEach(() => vi.unstubAllGlobals());

describe("moving guest games in batches", () => {
  it("keeps going until every game is sent", async () => {
    stubStorage(250);
    const sizes: number[] = [];

    await drainClaims(async (claims) => sizes.push(claims.length) > 0);

    expect(sizes).toEqual([100, 100, 50]);
  });

  it("stops if it can't remember what it sent", async () => {
    stubStorage(3, false);
    const send = vi.fn(async () => true);

    await drainClaims(send);

    expect(send).toHaveBeenCalledTimes(1);
  });
});
