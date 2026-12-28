import type { Guesses } from "./rules";

export interface LocalPunchline {
  id: string;
  guesses: Guesses;
  solved: boolean;
}

const storageKey = (dateKey: string) => `newsboy:punchline:${dateKey}`;

export function loadLocalPunchline(dateKey: string, id: string): LocalPunchline {
  const empty = { id, guesses: {}, solved: false };
  try {
    const value = JSON.parse(
      window.localStorage.getItem(storageKey(dateKey)) ?? "null",
    ) as Partial<LocalPunchline> | null;
    if (value?.id !== id || typeof value.guesses !== "object") return empty;
    const guesses = Object.entries(value.guesses ?? {}).filter(
      ([cipher, plain]) => /^[A-Z]$/.test(cipher) && /^[A-Z]$/.test(String(plain)),
    );
    return { id, guesses: Object.fromEntries(guesses), solved: value.solved === true };
  } catch {
    return empty;
  }
}

export function saveLocalPunchline(dateKey: string, state: LocalPunchline): void {
  try {
    window.localStorage.setItem(storageKey(dateKey), JSON.stringify(state));
  } catch {
    // Private browsing modes may deny storage. The current game remains playable.
  }
}
