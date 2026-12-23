/** Pure rules for the tile board. */

/** Keeps only the letters of `input` that the tiles can still supply. */
export function takeAvailable(input: string, tiles: string): string {
  const pool = [...tiles];
  let taken = "";
  for (const letter of input) {
    const at = pool.indexOf(letter);
    if (at < 0) continue;
    pool.splice(at, 1);
    taken += letter;
  }
  return taken;
}

/** Which tiles are sitting in slots, matched left to right. */
export function usedTiles(value: string, tiles: string): boolean[] {
  const used = Array.from(tiles, () => false);
  for (const letter of value) {
    const at = [...tiles].findIndex((tile, i) => tile === letter && !used[i]);
    if (at >= 0) used[at] = true;
  }
  return used;
}

export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Consecutive solved days ending at `dateKey`. */
export function countStreak(
  dateKey: string,
  isSolved: (key: string) => boolean,
  previousDay: (key: string) => string | null,
): number {
  let streak = 0;
  for (let key: string | null = dateKey; key && isSolved(key); key = previousDay(key)) streak++;
  return streak;
}
