export interface ScrambleWord {
  answer: string;
  scramble: string;
  /** 1-based positions whose letters feed the final answer, in order. */
  positions: readonly number[];
}

/** The story a news-driven puzzle came from. It would spoil, so it is sent only on a win. */
export interface ScrambleSource {
  title: string;
  url: string;
}

export interface ScramblePuzzle {
  source?: ScrambleSource;
  clue: string;
  finalAnswer: string;
  words: readonly ScrambleWord[];
}

/** What the browser is allowed to see. */
export interface PublicScramblePuzzle {
  dateKey: string;
  /** 1-based place in the day's set. */
  number: number;
  /** Changes if the date's puzzle does, so stale progress is not mixed in. */
  id: string;
  fromNews: boolean;
  clue: string;
  finalLength: number;
  words: { scramble: string; positions: readonly number[] }[];
}
