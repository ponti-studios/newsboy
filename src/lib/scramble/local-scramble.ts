const STORAGE_PREFIX = "newsboy:scramble:";

export interface LocalScrambleState {
  words: string[];
  correct: boolean[];
  finalAnswer: string;
  solved: boolean;
}

export function emptyScramble(wordCount: number): LocalScrambleState {
  return {
    words: Array.from({ length: wordCount }, () => ""),
    correct: Array.from({ length: wordCount }, () => false),
    finalAnswer: "",
    solved: false,
  };
}

export function loadLocalScramble(dateKey: string, wordCount: number): LocalScrambleState {
  const empty = emptyScramble(wordCount);
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${dateKey}`);
    if (!raw) return empty;
    const value = JSON.parse(raw) as Partial<LocalScrambleState> | null;
    if (!Array.isArray(value?.words) || !Array.isArray(value.correct)) return empty;
    return {
      words: empty.words.map((_, i) => String(value.words?.[i] ?? "")),
      correct: empty.correct.map((_, i) => value.correct?.[i] === true),
      finalAnswer: typeof value.finalAnswer === "string" ? value.finalAnswer : "",
      solved: value.solved === true,
    };
  } catch {
    return empty;
  }
}

export function saveLocalScramble(dateKey: string, state: LocalScrambleState): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${dateKey}`, JSON.stringify(state));
  } catch {
    // Private browsing modes may deny storage. The current game remains playable.
  }
}
