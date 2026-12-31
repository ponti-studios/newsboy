import type { HeadlineWord } from "./types";

/** Little words stay inked: they give a headline its shape and give nothing away. */
const SMALL_WORDS = new Set(
  "a an and are as at be been but by for from had has have he her his if in into is it its of off on or out over she that the their they this to up was were who why will with".split(
    " ",
  ),
);

/** Misses after which everything but the answer itself is uncovered. */
const LAST_STEP = 5;

const lettersOf = (word: string) => word.replace(/[^\p{L}\p{N}]/gu, "").toUpperCase();

function givesAway(word: string, answer: string): boolean {
  const letters = lettersOf(word);
  if (letters.includes(answer)) return true;
  // Plurals, tenses and near relatives.
  return (
    letters.length >= 4 && (answer.includes(letters) || letters.startsWith(answer.slice(0, 4)))
  );
}

/**
 * Blacks out a headline, uncovering a little more with each guess. Runs on the
 * server, so hidden words never reach the browser. Plain short words come out
 * first and names and numbers last.
 */
export function redactHeadline(
  title: string,
  answer: string,
  guessCount: number,
  isOver: boolean,
): HeadlineWord[] {
  const words = title.split(/\s+/).filter(Boolean);
  if (isOver) return words.map((text) => ({ text }));

  const target = answer.toUpperCase();
  const isSmall = (word: string) => SMALL_WORDS.has(lettersOf(word).toLowerCase());
  const isTelling = (word: string, i: number) =>
    /\p{N}/u.test(word) || (i > 0 && /^\W*\p{Lu}/u.test(word));
  const order = words
    .map((word, i) => ({ word, i }))
    .filter(({ word }) => lettersOf(word) && !isSmall(word) && !givesAway(word, target))
    .sort(
      (a, b) =>
        Number(isTelling(a.word, a.i)) - Number(isTelling(b.word, b.i)) ||
        a.word.length - b.word.length ||
        a.i - b.i,
    );
  const step = Math.min(guessCount, LAST_STEP) + 1;
  const shown = new Set(
    order.slice(0, Math.ceil((order.length * step) / (LAST_STEP + 1))).map(({ i }) => i),
  );

  return words.map((word, i) => {
    if (shown.has(i) || !lettersOf(word) || (isSmall(word) && !givesAway(word, target))) {
      return { text: word };
    }
    // Punctuation stays put around the black bar.
    const [, before = "", core = word, after = ""] =
      /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u.exec(word) ?? [];
    return { before, hidden: core.length, after };
  });
}
