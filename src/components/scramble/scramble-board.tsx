import { Shuffle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import { playCue } from "../../lib/scramble/feel";
import {
  emptyScramble,
  loadLocalScramble,
  saveLocalScramble,
  type LocalScrambleState,
} from "../../lib/scramble/local-scramble";
import { burstConfetti, flyLetter } from "../../lib/scramble/motion";
import { takeAvailable, usedTiles } from "../../lib/scramble/play";
import {
  extractLetters,
  normalizeLetters,
  SCRAMBLE_NAME,
  SCRAMBLES_PER_DAY,
} from "../../lib/scramble/rules";
import type { PublicScramblePuzzle, ScrambleSource } from "../../lib/scramble/types";
import styles from "./scramble-board.module.css";
import { Rack, Slots } from "./tile-row";

const OFFLINE_MESSAGE = "Couldn't check that. Try again when you're connected.";
/** Card index of the final answer. */
const FINAL = -1;

async function check(body: object): Promise<{ correct: boolean; source?: ScrambleSource }> {
  const response = await fetch("/api/scramble/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  // The date's puzzle was replaced since this page loaded.
  if (response.status === 409) window.location.reload();
  if (!response.ok) throw new Error(`Scramble check failed: ${response.status}`);
  return (await response.json()) as { correct: boolean; source?: ScrambleSource };
}

/** Only a keyboard takes this much; a browser toolbar collapsing doesn't. */
function isKeyboardUp(view: VisualViewport) {
  return document.documentElement.clientHeight - view.height >= 150;
}

/**
 * With a touch keyboard up, bring the card being typed in to the top of what's
 * still visible. Returns false when there's no keyboard to dodge.
 */
function showAboveKeyboard() {
  const view = window.visualViewport;
  if (!view || !isKeyboardUp(view)) return false;
  const card = document.activeElement?.closest("li, section");
  if (!card) return false;
  const header = document.querySelector("header")?.offsetHeight ?? 0;
  // Too short for the whole final card: start at its letters, not its clue.
  const target =
    card.getBoundingClientRect().height > view.height - header
      ? (card.querySelector("[data-testid='scramble-extracted']") ?? card)
      : card;
  // How far the keyboard has panned the view past what rects are measured from.
  // Safari's rects already include it; `view.offsetTop` would count it twice there.
  const pan = view.pageTop - window.scrollY;
  window.scrollBy({
    top: target.getBoundingClientRect().top - pan - header,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
  });
  return true;
}

export function ScrambleBoard({ puzzle }: { puzzle: PublicScramblePuzzle }) {
  const { dateKey, number, id, words, finalLength } = puzzle;
  const [state, setState] = useState<LocalScrambleState>(() => emptyScramble(id, words.length));
  const [isLoaded, setIsLoaded] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [orders, setOrders] = useState(() =>
    words.map((word) => Array.from(word.scramble, (_, i) => i)),
  );
  // Words solved during this visit celebrate; restored ones stay still.
  const [fresh, setFresh] = useState<number[]>([]);
  const [missed, setMissed] = useState<number | null>(null);

  // Mirrors state for handlers, so rapid taps and slow responses see the latest.
  const live = useRef(state);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const slotRows = useRef<(HTMLDivElement | null)[]>([]);
  const finalInput = useRef<HTMLInputElement>(null);
  const finalRow = useRef<HTMLDivElement>(null);
  const extractRow = useRef<HTMLDivElement>(null);

  const update = (change: (prev: LocalScrambleState) => LocalScrambleState) => {
    live.current = change(live.current);
    setState(live.current);
  };

  useEffect(() => {
    const saved = loadLocalScramble(dateKey, number, id, words.length);
    live.current = saved;
    setState(saved);
    const first = saved.correct.indexOf(false);
    setActive(first < 0 ? FINAL : first);
    setIsLoaded(true);
  }, [dateKey, number, id, words.length]);

  useEffect(() => {
    if (isLoaded) saveLocalScramble(dateKey, number, state);
  }, [dateKey, number, isLoaded, state]);

  // Start typing straight away with a mouse; never summon a touch keyboard.
  useEffect(() => {
    if (isLoaded && window.matchMedia("(pointer: fine)").matches) {
      inputs.current[live.current.correct.indexOf(false)]?.focus({ preventScroll: true });
    }
  }, [isLoaded]);

  // The keyboard slides in after focus lands, so line the card up once it has.
  // Only as it opens: Safari keeps resizing the view while you swipe, and
  // lining up again each time would drag the page back.
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    let wasUp = isKeyboardUp(view);
    const onResize = () => {
      const up = isKeyboardUp(view);
      if (up && !wasUp) showAboveKeyboard();
      wasUp = up;
    };
    view.addEventListener("resize", onResize);
    return () => view.removeEventListener("resize", onResize);
  }, []);

  const allCorrect = state.correct.every(Boolean);
  const extracted = words.map((word, i) =>
    state.correct[i]
      ? extractLetters(state.words[i], word.positions)
      : "·".repeat(word.positions.length),
  );
  const extractedLetters = extracted.join("").replaceAll("·", "");

  const moveOn = (from: number, correct: boolean[]) => {
    const next = words
      .map((_, offset) => (from + offset + 1) % words.length)
      .find((i) => !correct[i]);
    const input = next === undefined ? finalInput.current : inputs.current[next];
    const typing = document.activeElement === inputs.current[from];
    setActive(next ?? FINAL);
    // Hand over focus now: once the solved card's input unmounts, the touch
    // keyboard closes and code can't reopen it.
    if (typing && input) {
      // The final field's own enable only arrives with the next render.
      input.disabled = false;
      input.focus({ preventScroll: true });
    }
    window.setTimeout(() => {
      if (showAboveKeyboard()) return;
      (next === undefined ? finalRow.current : slotRows.current[next])?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 350);
  };

  const solveWord = (index: number) => {
    const word = words[index];
    const value = live.current.words[index];
    // Send the circled letters down to the final answer.
    const offset = words.slice(0, index).reduce((sum, w) => sum + w.positions.length, 0);
    word.positions.forEach((position, i) => {
      flyLetter(
        value[position - 1],
        slotRows.current[index]?.children[position - 1],
        extractRow.current?.children[offset + i],
        { delay: 150 + i * 120, duration: 650 },
      );
    });
    update((prev) => ({ ...prev, correct: prev.correct.map((c, i) => i === index || c) }));
    setFresh((prev) => [...prev, index]);
    playCue("solve");
    if (active === index) moveOn(index, live.current.correct);
  };

  const miss = (index: number) => {
    update((prev) => ({ ...prev, misses: prev.misses + 1 }));
    setMissed(index);
    playCue("miss");
  };

  const setWord = async (index: number, next: string) => {
    if (live.current.correct[index]) return;
    const value = takeAvailable(normalizeLetters(next), words[index].scramble);
    const before = live.current.words[index];
    if (value === before) return;
    setMessage(null);
    setMissed(null);
    setActive(index);
    update((prev) => ({ ...prev, words: prev.words.map((w, i) => (i === index ? value : w)) }));
    playCue(value.length > before.length ? "tap" : "lift");
    if (value.length !== words[index].scramble.length) return;

    try {
      const { correct } = await check({ dateKey, number, id, index, answer: value });
      if (live.current.words[index] !== value || live.current.correct[index]) return;
      if (correct) solveWord(index);
      else miss(index);
    } catch {
      setMessage(OFFLINE_MESSAGE);
    }
  };

  const submitFinal = async (value: string) => {
    try {
      const { correct: solved, source } = await check({
        dateKey,
        number,
        id,
        words: live.current.words,
        finalAnswer: value,
      });
      if (live.current.finalAnswer !== value || live.current.solved) return;
      if (!solved) {
        miss(FINAL);
        setMessage("Not quite. Try another arrangement.");
        return;
      }
      update((prev) => ({ ...prev, solved: true, ...(source ? { source } : {}) }));
      setFresh((prev) => [...prev, FINAL]);
      finalInput.current?.blur();
      playCue("win");
      const theme = getComputedStyle(document.documentElement);
      burstConfetti(
        [
          "--feedback-correct-bg",
          "--feedback-present-bg",
          "--text-link",
          "--feedback-absent-bg",
        ].map((name) => theme.getPropertyValue(name).trim()),
      );
    } catch {
      setMessage(OFFLINE_MESSAGE);
    }
  };

  const setFinal = (next: string) => {
    if (!live.current.correct.every(Boolean) || live.current.solved) return;
    const value = takeAvailable(normalizeLetters(next), extractedLetters);
    const before = live.current.finalAnswer;
    if (value === before) return;
    setMessage(null);
    setMissed(null);
    setActive(FINAL);
    update((prev) => ({ ...prev, finalAnswer: value }));
    playCue(value.length > before.length ? "tap" : "lift");
    if (value.length === finalLength) void submitFinal(value);
  };

  const shuffle = (index: number) => {
    playCue("lift");
    setOrders((prev) =>
      prev.map((order, i) => {
        if (i !== index) return order;
        const next = [...order];
        for (let j = next.length - 1; j > 0; j--) {
          const k = Math.floor(Math.random() * (j + 1));
          [next[j], next[k]] = [next[k], next[j]];
        }
        return next;
      }),
    );
  };

  // One clue on the page: up top to start, then down with the final answer,
  // where it stays in sight above the keyboard.
  const clipping = (
    <p className={styles.clipping}>
      <span className={styles.srOnly}>Final clue: </span>
      {puzzle.clue}
    </p>
  );

  const solvedCount = state.correct.filter(Boolean).length + (state.solved ? 1 : 0);

  return (
    // Moving between fields with the keyboard already up doesn't resize anything.
    <main className={styles.shell} onFocus={() => window.setTimeout(showAboveKeyboard, 350)}>
      {/* The navbar shows the name; this keeps the page's heading for screen readers. */}
      <h1 className={styles.srOnly}>{SCRAMBLE_NAME}</h1>
      <div className={styles.status}>
        <div
          className={styles.progress}
          role="progressbar"
          aria-label="Puzzle progress"
          aria-valuemin={0}
          aria-valuemax={words.length + 1}
          aria-valuenow={solvedCount}
        >
          {Array.from({ length: words.length + 1 }, (_, i) => (
            <span data-done={i < solvedCount} key={i} />
          ))}
        </div>
        {/* Also the way past one you're stuck on. */}
        {number < SCRAMBLES_PER_DAY ? (
          <Link
            to={`?n=${number + 1}`}
            className={styles.count}
            aria-label={`${number} of ${SCRAMBLES_PER_DAY}, skip to the next`}
          >
            {number} of {SCRAMBLES_PER_DAY} ›
          </Link>
        ) : (
          <span className={styles.count}>
            {number} of {SCRAMBLES_PER_DAY}
          </span>
        )}
      </div>

      {!allCorrect && clipping}

      <ol className={styles.words}>
        {words.map((word, index) => {
          const value = state.words[index];
          const isCorrect = state.correct[index];

          return (
            <li
              className={styles.word}
              key={word.scramble}
              data-correct={isCorrect}
              data-fresh={fresh.includes(index)}
              data-active={active === index}
              data-missed={missed === index}
              onClick={() => inputs.current[index]?.focus({ preventScroll: true })}
            >
              {isCorrect ? (
                <div className={styles.solvedWord} role="status">
                  <span className={styles.srOnly}>
                    Correct: {value}. Marked letters:{" "}
                    {extractLetters(value, word.positions).split("").join(" and ")}
                  </span>
                  {Array.from(value, (letter, i) => (
                    <span
                      aria-hidden="true"
                      className={styles.solvedLetter}
                      data-marked={word.positions.includes(i + 1)}
                      style={{ animationDelay: `${i * 70}ms` }}
                      key={i}
                    >
                      {letter}
                    </span>
                  ))}
                </div>
              ) : (
                <>
                  <input
                    ref={(node) => {
                      inputs.current[index] = node;
                    }}
                    id={`scramble-${index}`}
                    className={styles.typing}
                    value={value}
                    onChange={(event) => void setWord(index, event.target.value)}
                    onFocus={() => setActive(index)}
                    disabled={!isLoaded}
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-label={`Unscramble ${word.scramble.split("").join(" ")}. Marked letters: ${word.positions.join(" and ")}`}
                    aria-invalid={missed === index}
                  />
                  <Slots
                    ref={(node) => {
                      slotRows.current[index] = node;
                    }}
                    value={value}
                    length={word.scramble.length}
                    marked={word.positions}
                    onRemove={(at) => void setWord(index, value.slice(0, at) + value.slice(at + 1))}
                  />
                  <div className={styles.tray}>
                    <Rack
                      tiles={word.scramble}
                      used={usedTiles(value, word.scramble)}
                      order={orders[index]}
                      onPick={(letter, from) => {
                        const at = live.current.words[index].length;
                        flyLetter(letter, from, slotRows.current[index]?.children[at]);
                        void setWord(index, live.current.words[index] + letter);
                      }}
                    />
                    <button
                      type="button"
                      className={styles.iconButton}
                      aria-label={`Shuffle ${word.scramble}`}
                      onPointerDown={(event) => event.preventDefault()}
                      onClick={(event) => {
                        event.stopPropagation();
                        shuffle(index);
                      }}
                    >
                      <Shuffle aria-hidden="true" size={16} />
                    </button>
                  </div>
                  <span className={styles.srOnly} role="status">
                    {missed === index ? "Not yet" : ""}
                  </span>
                </>
              )}
            </li>
          );
        })}
      </ol>

      <section
        className={styles.final}
        data-active={active === FINAL && !state.solved}
        data-locked={!allCorrect}
        data-solved={state.solved}
        data-missed={missed === FINAL}
        data-fresh={fresh.includes(FINAL)}
        onClick={() => finalInput.current?.focus({ preventScroll: true })}
      >
        {allCorrect && clipping}
        {/* The answer says it all once it's in. */}
        {!state.solved && (
          <div className={styles.extracted} ref={extractRow} data-testid="scramble-extracted">
            {[...extracted.join("")].map((letter, i) => (
              <span data-filled={letter !== "·"} key={`${i}-${letter}`}>
                {letter}
              </span>
            ))}
          </div>
        )}
        <input
          ref={finalInput}
          id="scramble-final"
          aria-label={`Final answer, ${finalLength} letters${allCorrect ? "" : ", solve all four first"}`}
          className={styles.typing}
          value={state.finalAnswer}
          onChange={(event) => setFinal(event.target.value)}
          onFocus={() => setActive(FINAL)}
          disabled={!isLoaded || !allCorrect || state.solved}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={missed === FINAL}
        />
        <Slots
          ref={finalRow}
          value={state.finalAnswer}
          length={finalLength}
          onRemove={(at) =>
            setFinal(state.finalAnswer.slice(0, at) + state.finalAnswer.slice(at + 1))
          }
        />
        {allCorrect && !state.solved && (
          <div className={styles.tray}>
            <Rack
              tiles={extractedLetters}
              used={usedTiles(state.finalAnswer, extractedLetters)}
              order={[...extractedLetters].map((_, i) => i)}
              onPick={(letter, from) => {
                const at = live.current.finalAnswer.length;
                flyLetter(letter, from, finalRow.current?.children[at]);
                setFinal(live.current.finalAnswer + letter);
              }}
            />
          </div>
        )}
        <p className={styles.message} role="status">
          {message}
        </p>
      </section>

      {state.solved &&
        (number < SCRAMBLES_PER_DAY ? (
          <Link to={`?n=${number + 1}`} className={styles.next}>
            Next Hot Type
          </Link>
        ) : (
          <p className={styles.done}>That&apos;s all {SCRAMBLES_PER_DAY}. More tomorrow.</p>
        ))}
    </main>
  );
}
