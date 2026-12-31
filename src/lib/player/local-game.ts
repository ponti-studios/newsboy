import { deriveGameStatus } from "../puzzle/rules";
import type { GameGuess, HeadlineWord, LetterState, PuzzleSource } from "../puzzle/types";
import { announceProgress } from "./progress-event";

export const STORAGE_PREFIX = "newsboy:game:";
const letterStates = new Set<LetterState>(["absent", "present", "correct"]);

export interface LocalGameState {
  guesses: GameGuess[];
  clue: string;
  detail: string;
  headline?: HeadlineWord[];
  sources?: PuzzleSource[];
  /** When the winning guess landed; stamped on save. */
  solvedAt?: number;
}

const isHeadlineWord = (word: unknown): word is HeadlineWord =>
  typeof word === "object" &&
  word !== null &&
  (("text" in word && typeof word.text === "string") ||
    ("hidden" in word && typeof word.hidden === "number"));

const isSource = (source: unknown): source is PuzzleSource =>
  typeof source === "object" &&
  source !== null &&
  "url" in source &&
  typeof source.url === "string" &&
  // Stored data ends up in a link's href.
  /^https?:\/\//.test(source.url) &&
  "title" in source &&
  typeof source.title === "string";

function storageKey(topic: string, dateKey: string): string {
  return `${STORAGE_PREFIX}${topic}:${dateKey}`;
}

export function loadLocalGame(topic: string, dateKey: string): LocalGameState {
  try {
    const raw = window.localStorage.getItem(storageKey(topic, dateKey));
    if (!raw) return { guesses: [], clue: "", detail: "" };
    const value: unknown = JSON.parse(raw);
    if (
      typeof value !== "object" ||
      value === null ||
      !("guesses" in value) ||
      !Array.isArray(value.guesses)
    ) {
      return { guesses: [], clue: "", detail: "" };
    }
    const guesses = value.guesses
      .filter((guess): guess is GameGuess => {
        if (typeof guess !== "object" || guess === null) return false;
        const candidate = guess as Partial<GameGuess>;
        return (
          typeof candidate.word === "string" &&
          /^[A-Z]{5}$/.test(candidate.word) &&
          Array.isArray(candidate.states) &&
          candidate.states.length === 5 &&
          candidate.states.every((state) => letterStates.has(state))
        );
      })
      .slice(0, 6);
    return {
      guesses,
      ...("solvedAt" in value && typeof value.solvedAt === "number"
        ? { solvedAt: value.solvedAt }
        : {}),
      clue: "clue" in value && typeof value.clue === "string" ? value.clue.slice(0, 2000) : "",
      detail:
        "detail" in value && typeof value.detail === "string" ? value.detail.slice(0, 4000) : "",
      ...("headline" in value && Array.isArray(value.headline)
        ? { headline: value.headline.filter(isHeadlineWord).slice(0, 80) }
        : {}),
      ...("sources" in value && Array.isArray(value.sources)
        ? { sources: value.sources.filter(isSource).slice(0, 1) }
        : {}),
    };
  } catch {
    return { guesses: [], clue: "", detail: "" };
  }
}

export function saveLocalGame(topic: string, dateKey: string, game: LocalGameState): void {
  try {
    const before = loadLocalGame(topic, dateKey);
    // A board saved again after the win keeps its first time, or none if it had none.
    const solvedAt =
      deriveGameStatus(before.guesses) === "solved"
        ? before.solvedAt
        : deriveGameStatus(game.guesses) === "solved"
          ? Date.now()
          : undefined;
    window.localStorage.setItem(storageKey(topic, dateKey), JSON.stringify({ ...game, solvedAt }));
    announceProgress();
  } catch {
    // Private browsing modes may deny storage. The current game remains playable.
  }
}
