export const SCRAMBLE_SLUG = "scramble";
export const SCRAMBLE_NAME = "Word Scramble";

export function normalizeLetters(value: string): string {
  return value.replaceAll(/[^a-z]/gi, "").toUpperCase();
}

export function extractLetters(word: string, positions: readonly number[]): string {
  return positions.map((position) => word[position - 1] ?? "").join("");
}
