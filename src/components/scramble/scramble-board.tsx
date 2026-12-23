import { Copy, Share2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { buildScrambleShareText } from "../../lib/player/share";
import {
  emptyScramble,
  loadLocalScramble,
  saveLocalScramble,
  type LocalScrambleState,
} from "../../lib/scramble/local-scramble";
import { extractLetters, normalizeLetters } from "../../lib/scramble/rules";
import type { PublicScramblePuzzle } from "../../lib/scramble/types";
import { shareResultText } from "../../hooks/use-share";
import resultStyles from "../game/game-result.module.css";
import styles from "./scramble-board.module.css";

const OFFLINE_MESSAGE = "Couldn't check that. Try again when you're connected.";

async function check(body: object): Promise<boolean> {
  const response = await fetch("/api/scramble/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Scramble check failed: ${response.status}`);
  const result = (await response.json()) as { correct: boolean };
  return result.correct;
}

export function ScrambleBoard({ puzzle }: { puzzle: PublicScramblePuzzle }) {
  const { dateKey, words } = puzzle;
  const [state, setState] = useState<LocalScrambleState>(() => emptyScramble(words.length));
  const [isLoaded, setIsLoaded] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Latest typed value per word, so a slow response cannot mark newer input.
  const latest = useRef<string[]>([]);

  useEffect(() => {
    const saved = loadLocalScramble(dateKey, words.length);
    latest.current = [...saved.words];
    setState(saved);
    setIsLoaded(true);
  }, [dateKey, words.length]);

  useEffect(() => {
    if (isLoaded) saveLocalScramble(dateKey, state);
  }, [dateKey, isLoaded, state]);

  const allCorrect = state.correct.every(Boolean);
  const extracted = words
    .map((word, i) =>
      state.correct[i]
        ? extractLetters(state.words[i], word.positions)
        : "·".repeat(word.positions.length),
    )
    .join("");

  const setCorrect = (index: number, value: boolean) =>
    setState((prev) => ({
      ...prev,
      correct: prev.correct.map((c, i) => (i === index ? value : c)),
    }));

  const changeWord = async (index: number, input: string) => {
    const value = normalizeLetters(input).slice(0, words[index].scramble.length);
    latest.current[index] = value;
    setMessage(null);
    setState((prev) => ({
      ...prev,
      words: prev.words.map((w, i) => (i === index ? value : w)),
      correct: prev.correct.map((c, i) => (i === index ? false : c)),
    }));
    if (value.length !== words[index].scramble.length) return;

    try {
      const correct = await check({ dateKey, index, answer: value });
      if (latest.current[index] === value) setCorrect(index, correct);
    } catch {
      setMessage(OFFLINE_MESSAGE);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!allCorrect || state.solved || isSubmitting) return;
    if (state.finalAnswer.length !== puzzle.finalLength) {
      setMessage(`The final answer has ${puzzle.finalLength} letters.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const solved = await check({ dateKey, words: state.words, finalAnswer: state.finalAnswer });
      setState((prev) => ({ ...prev, solved }));
      setMessage(solved ? null : "Not quite. Try another arrangement.");
    } catch {
      setMessage(OFFLINE_MESSAGE);
    } finally {
      setIsSubmitting(false);
    }
  };

  const shareText = () => buildScrambleShareText(dateKey, window.location.origin);

  return (
    <main className={styles.shell}>
      <h1 className={styles.title}>Word Scramble</h1>
      <p className={styles.intro}>
        Unscramble each word. The letters in the marked boxes spell out the final answer, once you
        rearrange them.
      </p>

      <ol className={styles.words}>
        {words.map((word, index) => {
          const value = state.words[index];
          const isCorrect = state.correct[index];
          const isWrong = !isCorrect && value.length === word.scramble.length;

          return (
            <li className={styles.word} key={word.scramble} data-correct={isCorrect}>
              <label className={styles.scramble} htmlFor={`scramble-${index}`}>
                {word.scramble}
              </label>
              <div className={styles.boxes} aria-hidden="true">
                {Array.from(word.scramble, (_, i) => (
                  <span className={styles.box} data-marked={word.positions.includes(i + 1)} key={i}>
                    {value[i]}
                  </span>
                ))}
              </div>
              <input
                id={`scramble-${index}`}
                className={styles.input}
                value={value}
                onChange={(event) => void changeWord(index, event.target.value)}
                disabled={!isLoaded || state.solved}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                aria-label={`Unscramble ${word.scramble.split("").join(" ")}. Marked letters: ${word.positions.join(" and ")}`}
                aria-invalid={isWrong}
              />
              <span className={styles.status} role="status">
                {isCorrect ? "Correct" : isWrong ? "Not yet" : ""}
              </span>
            </li>
          );
        })}
      </ol>

      <form className={styles.final} onSubmit={submit}>
        <p className={styles.clue}>{puzzle.clue}</p>
        <p className={styles.extracted} data-testid="scramble-extracted">
          {extracted}
        </p>
        <label htmlFor="scramble-final">Final answer ({puzzle.finalLength} letters)</label>
        <input
          id="scramble-final"
          className={styles.input}
          value={state.finalAnswer}
          onChange={(event) => {
            const value = normalizeLetters(event.target.value).slice(0, puzzle.finalLength);
            setMessage(null);
            setState((prev) => ({ ...prev, finalAnswer: value }));
          }}
          disabled={!isLoaded || state.solved}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
        {!state.solved && (
          <button className={styles.submit} type="submit" disabled={!allCorrect || isSubmitting}>
            Check final answer
          </button>
        )}
        <p className={styles.message} role="status">
          {message}
        </p>
      </form>

      {state.solved && (
        <div className={resultStyles.resultCard} data-testid="game-result">
          <div className={resultStyles.resultBody}>
            <h2 className={resultStyles.resultHeading}>Solved</h2>
            <h3 className={resultStyles.resultHeadline}>{state.finalAnswer}</h3>
            <p>Come back tomorrow for a new scramble.</p>
          </div>
          <div className={resultStyles.resultActions}>
            <button
              aria-label="Share your result"
              className={resultStyles.resultAction}
              onClick={() => shareResultText(shareText())}
              title="Share your result"
              type="button"
            >
              <Share2 aria-hidden="true" size={18} />
            </button>
            <button
              aria-label="Copy result"
              className={resultStyles.resultAction}
              onClick={() => {
                navigator.clipboard.writeText(shareText()).then(
                  () => setMessage("Result copied."),
                  () => setMessage("Couldn't copy. Use share instead."),
                );
              }}
              title="Copy result"
              type="button"
            >
              <Copy aria-hidden="true" size={18} />
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
