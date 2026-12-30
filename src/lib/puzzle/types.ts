export type PuzzleAnswerType = "moment" | "object" | "phrase" | "place" | "storyline";

// ── Game engine types ─────────────────────────────────────────────────────

export type LetterState = "absent" | "correct" | "present";
export type GameStatus = "playing" | "solved" | "failed";

export interface PuzzleSource {
  url: string;
  title: string;
  publishedAt: string;
}

/** One word of the redacted headline: inked, or a black bar `hidden` letters wide. */
export type HeadlineWord = { text: string } | { before: string; hidden: number; after: string };

/**
 * Server-side puzzle with the answer. Never leaves the server.
 * `PublicGamesPuzzle` is the client-safe counterpart.
 */
interface GamesPuzzleDto {
  answer: string;
  answerType: PuzzleAnswerType;
  clue: string;
  dateKey: string;
  detail: string;
  topic?: string;
  sources: PuzzleSource[];
}

// Do not send the `answer` to the client.
export interface PublicGamesPuzzle extends Omit<GamesPuzzleDto, "answer"> {
  /** True when today's bounded previous-puzzle fallback is being served. */
  isFallback: boolean;
  /** The source headline, blacked out as far as the player's guesses allow. */
  headline: HeadlineWord[];
}

export interface GameGuess {
  word: string;
  states: LetterState[];
}

type GuessRejectReason =
  | "not-in-word-list"
  | "wrong-length"
  | "already-guessed"
  | "rate-limited"
  | "game-over"
  | "sign-in-required";

export interface GameGuessResult {
  valid: boolean;
  word?: string;
  states?: LetterState[];
  isSolved?: boolean;
  isGameOver?: boolean;
  status?: GameStatus;
  clue?: string;
  detail?: string;
  headline?: HeadlineWord[];
  /** The article behind the puzzle, sent once the game is over. */
  sources?: PuzzleSource[];
  reason?: GuessRejectReason;
  remainingGuesses?: number;
}
