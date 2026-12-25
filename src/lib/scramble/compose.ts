import { extractLetters } from "./rules";
import type { ScrambleWord } from "./types";
import { SCRAMBLE_WORD_POOL } from "./word-pool";

const WORD_COUNT = 4;
const TRIES = 2000;

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

/** A jumbled form of the word that gives little of it away. */
function scrambleWord(word: string, random: () => number): string | null {
  for (let i = 0; i < 100; i++) {
    const scramble = shuffled([...word], random).join("");
    const inPlace = [...scramble].filter((letter, at) => letter === word[at]).length;
    if (scramble !== word && inPlace <= 2) return scramble;
  }
  return null;
}

/** 1-based positions supplying `letters` from `word`, or null if it cannot. */
function positionsFor(word: string, letters: string[]): number[] | null {
  const positions: number[] = [];
  for (const letter of letters) {
    const at = [...word].findIndex((c, i) => c === letter && !positions.includes(i + 1));
    if (at < 0) return null;
    positions.push(at + 1);
  }
  return positions.sort((a, b) => a - b);
}

/**
 * Picks four words whose marked letters are exactly an anagram of
 * `finalAnswer` (6 to 8 letters), never using a word in `banned`. Returns null
 * when no combination turns up.
 */
export function composeScrambleWords(
  finalAnswer: string,
  random: () => number = Math.random,
  banned: ReadonlySet<string> = new Set(),
): ScrambleWord[] | null {
  if (!/^[A-Z]{6,8}$/.test(finalAnswer)) return null;
  const counts = Array.from(
    { length: WORD_COUNT },
    (_, i) => Math.floor(finalAnswer.length / WORD_COUNT) + (i < finalAnswer.length % 4 ? 1 : 0),
  );

  for (let attempt = 0; attempt < TRIES; attempt++) {
    const letters = shuffled([...finalAnswer], random);
    const words: ScrambleWord[] = [];
    let offset = 0;
    for (const count of counts) {
      const group = letters.slice(offset, offset + count);
      offset += count;
      const options = SCRAMBLE_WORD_POOL.filter(
        (word) =>
          word !== finalAnswer &&
          !banned.has(word) &&
          !words.some((chosen) => chosen.answer === word) &&
          positionsFor(word, group),
      );
      const answer = options[Math.floor(random() * options.length)];
      const positions = answer ? positionsFor(answer, group) : null;
      const scramble = answer ? scrambleWord(answer, random) : null;
      if (!positions || !scramble) break;
      words.push({ answer, scramble, positions });
    }
    if (words.length !== WORD_COUNT) continue;
    // The extracted letters must still need rearranging.
    if (words.map((w) => extractLetters(w.answer, w.positions)).join("") === finalAnswer) continue;
    return words;
  }
  return null;
}
