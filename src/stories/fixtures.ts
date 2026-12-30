import type { GameState } from "../components/game";
import type { PublicGamesPuzzle, GameGuess, GameStatus } from "../lib/puzzle";

export const puzzle: PublicGamesPuzzle = {
  answerType: "storyline",
  clue: "A tiny disagreement becomes a very public spectacle.",
  dateKey: "2026-08-20",
  detail: "The neighborhood group chat has opinions.",
  isFallback: false,
  headline: [{ text: "The" }, { before: "", hidden: 6, after: "" }, { text: "article" }],
  sources: [
    {
      url: "https://example.com/source",
      title: "The source article",
      publishedAt: "2026-08-20T12:00:00.000Z",
    },
  ],
};

export const fallbackPuzzle = { ...puzzle, isFallback: true };

export const guesses: GameGuess[] = [
  { word: "ALERT", states: ["absent", "present", "absent", "correct", "absent"] },
  { word: "RIVAL", states: ["present", "absent", "correct", "absent", "absent"] },
];

// A guess history that actually ends in a solve — the last guess must be
// all "correct" states, since that's what "solved" means.
export const solvedGuesses: GameGuess[] = [
  ...guesses,
  { word: "DRAMA", states: ["correct", "correct", "correct", "correct", "correct"] },
];

// Five non-solving guesses — a "playing" attempt on its last guess, which is
// also the only case where history reveals the clue (see history.server.ts).
export const inProgressGuesses: GameGuess[] = [
  ...guesses,
  { word: "SNEAK", states: ["absent", "absent", "present", "absent", "absent"] },
  { word: "TOAST", states: ["absent", "correct", "absent", "absent", "present"] },
  { word: "GLARE", states: ["absent", "absent", "absent", "correct", "absent"] },
];

const noop = () => undefined;

export function gameState(overrides: Partial<GameState> = {}): GameState {
  return {
    guesses: [],
    clue: "",
    detail: "",
    headline: puzzle.headline,
    sources: puzzle.sources,
    status: "playing",
    isSolved: false,
    isGameOver: false,
    isRevealingRow: false,
    isValidationPending: false,
    currentGuess: "",
    errorMessage: null,
    errorCode: null,
    isShaking: false,
    hasError: false,
    shakeToken: 0,
    revealingGuessIndex: null,
    addLetter: noop,
    removeLetter: noop,
    submitGuess: noop,
    clearError: noop,
    ...overrides,
  };
}

export const activeGame = gameState({ guesses, currentGuess: "DR" });
export const errorGame = gameState({
  currentGuess: "DRAMA",
  errorMessage: "Not in word list",
  errorCode: "not-in-word-list",
  hasError: true,
  isShaking: true,
  shakeToken: 1,
});
export const solvedGame = gameState({
  guesses: [
    ...guesses,
    { word: "DRAMA", states: ["correct", "correct", "correct", "correct", "correct"] },
  ],
  status: "solved",
  isSolved: true,
  isGameOver: true,
});
export const failedGame = gameState({
  guesses: [...guesses, ...guesses, ...guesses],
  status: "failed",
  isGameOver: true,
});

export const stats = {
  gamesPlayed: 8,
  gamesSolved: 6,
  winRate: 0.75,
  currentStreak: 3,
  maxStreak: 5,
  guessDistribution: { 1: 0, 2: 1, 3: 2, 4: 2, 5: 1, 6: 0 },
};

export const statusConfig: Record<
  GameStatus,
  { label: string; variant: "default" | "destructive" | "outline" }
> = {
  solved: { label: "Solved", variant: "default" },
  failed: { label: "Failed", variant: "destructive" },
  playing: { label: "In progress", variant: "outline" },
};
