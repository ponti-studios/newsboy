export interface ScrambleWord {
  answer: string;
  scramble: string;
  /** 1-based positions whose letters feed the final answer, in order. */
  positions: readonly number[];
}

export interface ScramblePuzzle {
  clue: string;
  finalAnswer: string;
  words: readonly ScrambleWord[];
}

/** What the browser is allowed to see. */
export interface PublicScramblePuzzle {
  dateKey: string;
  clue: string;
  finalLength: number;
  words: { scramble: string; positions: readonly number[] }[];
}
