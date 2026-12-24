export const SCRAMBLE_SLUG = "scramble";
export const SCRAMBLE_NAME = "Hot Type";
export const SCRAMBLES_PER_DAY = 10;

export function normalizeLetters(value: string): string {
  return value.replaceAll(/[^a-z]/gi, "").toUpperCase();
}

export function extractLetters(word: string, positions: readonly number[]): string {
  return positions.map((position) => word[position - 1] ?? "").join("");
}
