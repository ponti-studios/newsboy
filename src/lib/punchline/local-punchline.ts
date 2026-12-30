import { announceProgress } from "../player/progress-event";
import type { Guesses } from "./rules";

export interface LocalPunchline {
  id: string;
  guesses: Guesses;
  solved: boolean;
  /** Letters erased or swapped so far. */
  changes: number;
  /** When the player last moved. Missing on boards saved before syncing. */
  at?: number;
  /** When the first letter went down, for the speed bonus. */
  startedAt?: number;
}

/** How long a solve took, or null if it was never timed. */
export function punchlineSeconds(startedAt: unknown, solvedAt: unknown): number | null {
  return typeof startedAt === "number" && typeof solvedAt === "number"
    ? (solvedAt - startedAt) / 1000
    : null;
}

const storageKey = (dateKey: string) => `newsboy:punchline:${dateKey}`;

export function loadLocalPunchline(dateKey: string, id: string): LocalPunchline {
  const empty = { id, guesses: {}, solved: false, changes: 0 };
  try {
    const value = JSON.parse(
      window.localStorage.getItem(storageKey(dateKey)) ?? "null",
    ) as Partial<LocalPunchline> | null;
    if (value?.id !== id || typeof value.guesses !== "object") return empty;
    const guesses = Object.entries(value.guesses ?? {}).filter(
      ([cipher, plain]) => /^[A-Z]$/.test(cipher) && /^[A-Z]$/.test(String(plain)),
    );
    const changes = Number.isInteger(value.changes) && value.changes! > 0 ? value.changes! : 0;
    return {
      id,
      guesses: Object.fromEntries(guesses),
      solved: value.solved === true,
      changes,
      ...(Number(value.at) > 0 ? { at: Number(value.at) } : {}),
      ...(Number(value.startedAt) > 0 ? { startedAt: Number(value.startedAt) } : {}),
    };
  } catch {
    return empty;
  }
}

export function saveLocalPunchline(dateKey: string, state: LocalPunchline): void {
  try {
    window.localStorage.setItem(storageKey(dateKey), JSON.stringify(state));
    announceProgress();
  } catch {
    // Private browsing modes may deny storage. The current game remains playable.
  }
}
