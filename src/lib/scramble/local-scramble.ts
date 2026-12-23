const STORAGE_PREFIX = "newsboy:scramble:";

export interface LocalScrambleState {
  words: string[];
  correct: boolean[];
  finalAnswer: string;
  solved: boolean;
  /** Time spent with the puzzle on screen, and wrong full guesses. */
  elapsedMs: number;
  misses: number;
}

export function emptyScramble(wordCount: number): LocalScrambleState {
  return {
    words: Array.from({ length: wordCount }, () => ""),
    correct: Array.from({ length: wordCount }, () => false),
    finalAnswer: "",
    solved: false,
    elapsedMs: 0,
    misses: 0,
  };
}

function read(dateKey: string): Partial<LocalScrambleState> | null {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${dateKey}`);
    return raw ? (JSON.parse(raw) as Partial<LocalScrambleState> | null) : null;
  } catch {
    return null;
  }
}

export function isDateSolved(dateKey: string): boolean {
  return read(dateKey)?.solved === true;
}

export function loadLocalScramble(dateKey: string, wordCount: number): LocalScrambleState {
  const empty = emptyScramble(wordCount);
  const value = read(dateKey);
  if (!Array.isArray(value?.words) || !Array.isArray(value.correct)) return empty;
  return {
    words: empty.words.map((_, i) => String(value.words?.[i] ?? "")),
    correct: empty.correct.map((_, i) => value.correct?.[i] === true),
    finalAnswer: typeof value.finalAnswer === "string" ? value.finalAnswer : "",
    solved: value.solved === true,
    elapsedMs: Number(value.elapsedMs) || 0,
    misses: Number(value.misses) || 0,
  };
}

export function saveLocalScramble(dateKey: string, state: LocalScrambleState): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${dateKey}`, JSON.stringify(state));
  } catch {
    // Private browsing modes may deny storage. The current game remains playable.
  }
}
