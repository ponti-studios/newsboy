import { announceProgress } from "../player/progress-event";
import type { ScrambleSource } from "./types";

const STORAGE_PREFIX = "newsboy:scramble:";

export interface LocalScrambleState {
  id: string;
  source?: ScrambleSource;
  words: string[];
  correct: boolean[];
  finalAnswer: string;
  solved: boolean;
  /** Wrong full guesses. */
  misses: number;
  /** When the player last moved. Missing on boards saved before syncing. */
  at?: number;
}

export function emptyScramble(id: string, wordCount: number): LocalScrambleState {
  return {
    id,
    words: Array.from({ length: wordCount }, () => ""),
    correct: Array.from({ length: wordCount }, () => false),
    finalAnswer: "",
    solved: false,
    misses: 0,
  };
}

/** The day's first keeps the date alone as its key, so earlier progress still loads. */
const storageKey = (dateKey: string, number: number) =>
  `${STORAGE_PREFIX}${dateKey}${number > 1 ? `:${number}` : ""}`;

function read(dateKey: string, number: number): Partial<LocalScrambleState> | null {
  try {
    const raw = window.localStorage.getItem(storageKey(dateKey, number));
    return raw ? (JSON.parse(raw) as Partial<LocalScrambleState> | null) : null;
  } catch {
    return null;
  }
}

/** How far this device got with one puzzle, or null if it was never touched. */
export function localScrambleStatus(dateKey: string, number: number): "solved" | "started" | null {
  const value = read(dateKey, number);
  if (value?.solved === true) return "solved";
  return Array.isArray(value?.words) && value.words.some(Boolean) ? "started" : null;
}

/** The first of the day's puzzles not yet solved here; the last if all are. */
export function firstUnsolved(dateKey: string, total: number): number {
  let number = 1;
  while (number < total && read(dateKey, number)?.solved === true) number++;
  return number;
}

export function loadLocalScramble(
  dateKey: string,
  number: number,
  id: string,
  wordCount: number,
): LocalScrambleState {
  const empty = emptyScramble(id, wordCount);
  const value = read(dateKey, number);
  if (value?.id !== id || !Array.isArray(value.words) || !Array.isArray(value.correct)) {
    return empty;
  }
  const { source } = value;
  return {
    id,
    ...(source && /^https?:\/\//.test(source.url) ? { source } : {}),
    words: empty.words.map((_, i) => String(value.words?.[i] ?? "")),
    correct: empty.correct.map((_, i) => value.correct?.[i] === true),
    finalAnswer: typeof value.finalAnswer === "string" ? value.finalAnswer : "",
    solved: value.solved === true,
    misses: Number(value.misses) || 0,
    ...(Number(value.at) > 0 ? { at: Number(value.at) } : {}),
  };
}

export function saveLocalScramble(
  dateKey: string,
  number: number,
  state: LocalScrambleState,
): void {
  try {
    window.localStorage.setItem(storageKey(dateKey, number), JSON.stringify(state));
    announceProgress();
  } catch {
    // Private browsing modes may deny storage. The current game remains playable.
  }
}
