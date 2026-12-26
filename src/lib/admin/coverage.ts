import { addDaysToDateKey, buildDateRange } from "../puzzle/date";
import { SCRAMBLES_PER_DAY } from "../scramble/rules";

/** Yesterday through three days out: what's live now and what's about to be. */
export function coverageDateKeys(utcToday: string): string[] {
  const start = addDaysToDateKey(utcToday, -1);
  return start ? buildDateRange(start, { daysAhead: 5 }) : [];
}

export type CoverageTopic = {
  slug: string;
  name: string;
  unusedArticles: number;
  /** Which of the coverage dates have a puzzle. */
  dateKeys: string[];
};

/** Games short of a puzzle for `dateKey`, Hot Type counting once. */
export function countShort(
  dateKey: string,
  topics: CoverageTopic[],
  scrambleCounts: Record<string, number>,
): number {
  const scramble = (scrambleCounts[dateKey] ?? 0) < SCRAMBLES_PER_DAY ? 1 : 0;
  return scramble + topics.filter((topic) => !topic.dateKeys.includes(dateKey)).length;
}

/** Trouble first: today's gaps, then the most gaps overall. */
export function sortByTrouble(topics: CoverageTopic[], utcToday: string): CoverageTopic[] {
  return [...topics].sort(
    (a, b) =>
      Number(a.dateKeys.includes(utcToday)) - Number(b.dateKeys.includes(utcToday)) ||
      a.dateKeys.length - b.dateKeys.length ||
      a.name.localeCompare(b.name),
  );
}
