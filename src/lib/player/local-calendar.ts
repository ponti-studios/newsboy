import { loadLocalPunchline } from "../punchline/local-punchline";
import { deriveGameStatus } from "../puzzle/rules";
import { localScrambleStatus } from "../scramble/local-scramble";
import type { HistoryCalendar, PlayStatus } from "./calendar";
import { loadLocalGame } from "./local-game";

/**
 * Fills in what only this device knows. The server has no word-by-word
 * progress, and nothing at all for a signed-out player.
 */
export function withLocalProgress(calendar: HistoryCalendar, signedIn: boolean): HistoryCalendar {
  const days = Object.entries(calendar.days).map(([dateKey, day]) => {
    const scoop = Object.fromEntries(
      Object.entries(day.scoop).map(([slug, status]) => {
        if (signedIn) return [slug, status];
        const { guesses } = loadLocalGame(slug, dateKey);
        return [slug, guesses.length > 0 ? deriveGameStatus(guesses) : status];
      }),
    ) as Record<string, PlayStatus>;
    const scramble = Object.fromEntries(
      Object.entries(day.scramble).map(([number, status]) => [
        number,
        status === "solved" ? status : (localScrambleStatus(dateKey, Number(number)) ?? status),
      ]),
    );
    const punchline =
      day.punchline === null || day.punchline === "solved"
        ? day.punchline
        : (localPunchlineStatus(dateKey) ?? day.punchline);
    return [dateKey, { scoop, scramble, punchline }] as const;
  });
  return { ...calendar, days: Object.fromEntries(days) };
}

function localPunchlineStatus(dateKey: string): PlayStatus | null {
  try {
    const raw = window.localStorage.getItem(`newsboy:punchline:${dateKey}`);
    if (!raw) return null;
    const { id } = JSON.parse(raw) as { id?: string };
    const state = loadLocalPunchline(dateKey, id ?? "");
    if (state.solved) return "solved";
    return Object.keys(state.guesses).length > 0 ? "started" : null;
  } catch {
    return null;
  }
}
