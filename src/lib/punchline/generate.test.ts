import { describe, expect, it } from "vitest";

import { checkQuip, encipher } from "./generate.server";
import { PUZZLES } from "./puzzles.server";

const QUIP = "If the crew must smash a barrel for the curtain call, I'd say break a keg.";
const KEG = { quip: QUIP, idiom: "break a leg", originalWord: "leg", punWord: "keg" };

describe("checkQuip", () => {
  it("passes the hand-written ones", () => {
    expect(checkQuip(KEG, [])).toBeNull();
  });

  it("turns down a setup that says the pun first", () => {
    const quip = "If the race meeting was called off for snow, I'd say the snow must go on.";
    const snow = { quip, idiom: "the show must go on", originalWord: "show", punWord: "snow" };

    expect(checkQuip(snow, [])).toBe("setup-gives-pun-away");
  });

  it("turns down repeats, untwisted sayings and stray characters", () => {
    expect(checkQuip(KEG, [PUZZLES[0]!.quip])).toBe("already-used");
    expect(checkQuip({ ...KEG, quip: QUIP.replace("keg", "leg") }, [])).toBe("saying-not-twisted");
    expect(checkQuip({ ...KEG, quip: QUIP.replace("crew", "crew-2") }, [])).toBe("odd-characters");
    expect(checkQuip({ ...KEG, quip: "Break a keg." }, [])).toBe("wrong-shape");
  });
});

describe("encipher", () => {
  it("makes a one-to-one swap with no letter standing for itself, and a true clue", () => {
    for (let run = 0; run < 50; run++) {
      const { cipher, clue } = encipher(QUIP)!;
      const plain = QUIP.toUpperCase();
      const key = new Map<string, string>();
      for (let i = 0; i < plain.length; i++) {
        if (!/[A-Z]/.test(plain[i]!)) {
          expect(cipher[i]).toBe(plain[i]);
          continue;
        }
        expect(cipher[i]).not.toBe(plain[i]);
        expect(key.get(cipher[i]!) ?? plain[i]).toBe(plain[i]);
        key.set(cipher[i]!, plain[i]!);
      }
      expect(new Set(key.values()).size).toBe(key.size);
      expect(key.get(clue.cipher)).toBe(clue.plain);
    }
  });
});
