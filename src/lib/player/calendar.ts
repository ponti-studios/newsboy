/** What the History calendar knows about each day, across all three games. */
export type PlayStatus = "new" | "started" | "solved" | "failed";

export interface CalendarDay {
  /** Scoop, by topic slug. */
  scoop: Record<string, PlayStatus>;
  /** Hot Type, by its number in the day. */
  scramble: Record<number, PlayStatus>;
  /** Null when the day has no Punchline to play. */
  punchline: PlayStatus | null;
}

export interface HistoryCalendar {
  /** YYYY-MM */
  month: string;
  todayKey: string;
  /** The oldest day with anything to play. */
  firstKey: string;
  topics: { slug: string; name: string }[];
  /** Keyed by date; days with nothing to play are missing. */
  days: Record<string, CalendarDay>;
}

/** One game's day boiled down to a dot: nothing, underway, or all finished. */
export function summarize(statuses: readonly PlayStatus[]): "none" | "new" | "started" | "done" {
  if (statuses.length === 0) return "none";
  if (statuses.every((status) => status === "solved" || status === "failed")) return "done";
  return statuses.some((status) => status !== "new") ? "started" : "new";
}
