import { Delete, Shuffle } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router";

import { useProgressSync } from "../../hooks/use-progress-sync";
import { preferAccount } from "../../lib/player/progress";
import { playCue } from "../../lib/scramble/feel";
import {
  emptyScramble,
  loadLocalScramble,
  saveLocalScramble,
  type LocalScrambleState,
} from "../../lib/scramble/local-scramble";
import { burstConfetti, flyLetter, slideFrom } from "../../lib/scramble/motion";
import { takeAvailable, usedTiles } from "../../lib/scramble/play";
import {
  extractLetters,
  normalizeLetters,
  SCRAMBLE_NAME,
  SCRAMBLES_PER_DAY,
} from "../../lib/scramble/rules";
import type { PublicScramblePuzzle, ScrambleSource } from "../../lib/scramble/types";
import finish from "../game/finish.module.css";
import { NextUp } from "../game/next-up";
import { ShareButton } from "../game/share-button";
import { buildScrambleShareText } from "../../lib/player/share";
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
  // Or this tab has gone stale enough to need an account. Reloading sorts out both.
  if (response.status === 409 || response.status === 401) window.location.reload();
  if (!response.ok) throw new Error(`Scramble check failed: ${response.status}`);
  return (await response.json()) as { correct: boolean; source?: ScrambleSource };
}

export function ScrambleBoard({
  puzzle,
  account = null,
  signedIn = false,
  isToday = false,
  onSolved,
}: {
  puzzle: PublicScramblePuzzle;
  /** What the signed-in player's account has for this puzzle. */
  account?: LocalScrambleState | null;
  signedIn?: boolean;
  isToday?: boolean;
  onSolved?: () => void;
}) {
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
  const slotRows = useRef<(HTMLDivElement | null)[]>([]);
  const finalRow = useRef<HTMLDivElement>(null);
  const extractRow = useRef<HTMLDivElement>(null);
  const tray = useRef<HTMLDivElement>(null);

  const update = (change: (prev: LocalScrambleState) => LocalScrambleState) => {
    live.current = { ...change(live.current), at: Date.now() };
    setState(live.current);
  };

  const restore = (stored: LocalScrambleState) => {
    // A full row that never got its answer back would sit there with no tiles
    // left, so hand those letters back.
    const saved = {
      ...stored,
      words: stored.words.map((word, i) =>
        !stored.correct[i] && word.length === words[i].scramble.length ? "" : word,
      ),
      finalAnswer:
        !stored.solved && stored.finalAnswer.length === finalLength ? "" : stored.finalAnswer,
    };
    live.current = saved;
    setState(saved);
    const first = saved.correct.indexOf(false);
    setActive(first < 0 ? FINAL : first);
  };

  useEffect(() => {
    const local = loadLocalScramble(dateKey, number, id, words.length);
    restore(account && preferAccount(local, account) ? account : local);
    setIsLoaded(true);
    // `words` is left out on purpose: a revalidation hands us a new array for the
    // same puzzle, and reloading then would wipe a win that couldn't be saved.
  }, [dateKey, number, id, finalLength]);

  // Coming back to an open tab: another device may have moved on since.
  useEffect(() => {
    if (isLoaded && account && preferAccount(live.current, account)) restore(account);
  }, [account?.at, account?.solved]);

  useEffect(() => {
    if (isLoaded) saveLocalScramble(dateKey, number, state);
  }, [dateKey, number, isLoaded, state]);

  useProgressSync(
    signedIn && isLoaded && !state.solved
      ? {
          game: "scramble",
          dateKey,
          number,
          progress: {
            words: state.words,
            correct: state.correct,
            finalAnswer: state.finalAnswer,
            misses: state.misses,
            at: state.at,
          },
        }
      : null,
    account?.at ?? 0,
  );

  const allCorrect = state.correct.every(Boolean);
  const extracted = words.map((word, i) =>
    state.correct[i]
      ? extractLetters(state.words[i], word.positions)
      : "·".repeat(word.positions.length),
  );
  const extractedLetters = extracted.join("").replaceAll("·", "");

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
        // Once the card has turned, so there is one thing to watch at a time.
        { delay: 600 + i * 90, duration: 500 },
      );
    });
    update((prev) => ({ ...prev, correct: prev.correct.map((c, i) => i === index || c) }));
    setFresh((prev) => [...prev, index]);
    playCue("solve");
    // On to the next word, unless they've already picked another row.
    const next = words
      .map((_, offset) => (index + offset + 1) % words.length)
      .find((i) => !live.current.correct[i]);
    setActive((current) => (current === index ? (next ?? FINAL) : current));
  };

  // Long enough to see what was typed, then the letters go back to the tray.
  const handBack = (index: number, value: string) => {
    window.setTimeout(() => {
      const final = index === FINAL;
      const current = final ? live.current.finalAnswer : live.current.words[index];
      if (current !== value) return;
      update((prev) =>
        final
          ? { ...prev, finalAnswer: "" }
          : { ...prev, words: prev.words.map((w, i) => (i === index ? "" : w)) },
      );
      setMissed((row) => (row === index ? null : row));
    }, 700);
  };

  const miss = (index: number, value: string) => {
    update((prev) => ({ ...prev, misses: prev.misses + 1 }));
    setMissed(index);
    playCue("miss");
    handBack(index, value);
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
      else miss(index, value);
    } catch {
      setMessage(OFFLINE_MESSAGE);
      handBack(index, value);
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
        miss(FINAL, value);
        setMessage("Not quite. Try another arrangement.");
        return;
      }
      update((prev) => ({ ...prev, solved: true, ...(source ? { source } : {}) }));
      setFresh((prev) => [...prev, FINAL]);
      playCue("win");
      onSolved?.();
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
      handBack(FINAL, value);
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
    slideFrom(tray.current?.querySelectorAll(`.${styles.tile}`) ?? [], () =>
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
      ),
    );
  };

  const onFinal = active === FINAL;
  const typed = onFinal ? state.finalAnswer : state.words[active];
  const tiles = onFinal ? extractedLetters : words[active].scramble;
  const slotRow = () => (onFinal ? finalRow.current : slotRows.current[active]);
  const type = (next: string) => (onFinal ? setFinal(next) : void setWord(active, next));

  const pick = (row: number) => {
    setMessage(null);
    setActive(row);
  };

  // A real keyboard types into the chosen row. Phones use the tray, so nothing
  // here ever summons an on-screen one.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || !isLoaded || state.solved) return;
      if (document.querySelector("dialog[open]")) return;
      const value = onFinal ? live.current.finalAnswer : live.current.words[active];
      if (/^[a-z]$/i.test(event.key)) type(value + event.key);
      else if (event.key === "Backspace") type(value.slice(0, -1));
      else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        const rows = words.map((_, i) => i).filter((i) => !live.current.correct[i]);
        if (allCorrect) rows.push(FINAL);
        const step = event.key === "ArrowDown" ? 1 : -1;
        pick(rows[(rows.indexOf(active) + step + rows.length) % rows.length]);
      } else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <main className={styles.shell}>
      {/* The navbar shows the name; this keeps the page's heading for screen readers. */}
      <h1 className={styles.srOnly}>{SCRAMBLE_NAME}</h1>
      <p className={styles.clue}>
        <span className={styles.srOnly}>Final clue: </span>
        {puzzle.clue}
      </p>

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
              style={{ "--letters": word.scramble.length } as CSSProperties}
            >
              {isCorrect ? (
                <span className={styles.srOnly} role="status">
                  Correct: {value}. Marked letters:{" "}
                  {extractLetters(value, word.positions).split("").join(" and ")}
                </span>
              ) : (
                <button
                  type="button"
                  className={styles.pick}
                  aria-pressed={active === index}
                  aria-label={`Unscramble ${word.scramble.split("").join(" ")}. Marked letters: ${word.positions.join(" and ")}`}
                  onClick={() => pick(index)}
                />
              )}
              {/* The same row before and after: solving just inks it. */}
              <Slots
                ref={(node) => {
                  slotRows.current[index] = node;
                }}
                value={value}
                length={word.scramble.length}
                marked={word.positions}
                locked={isCorrect}
                onRemove={(at) => void setWord(index, value.slice(0, at) + value.slice(at + 1))}
              />
              <span className={styles.srOnly} role="status">
                {missed === index ? "Not yet" : ""}
              </span>
            </li>
          );
        })}
      </ol>

      <section
        className={styles.final}
        data-active={onFinal && !state.solved}
        data-locked={!allCorrect}
        data-solved={state.solved}
        data-missed={missed === FINAL}
        data-fresh={fresh.includes(FINAL)}
      >
        {!state.solved && (
          <button
            type="button"
            className={styles.pick}
            disabled={!allCorrect}
            aria-pressed={onFinal}
            aria-label={`Final answer, ${finalLength} letters${allCorrect ? "" : ", solve all four first"}`}
            onClick={() => pick(FINAL)}
          />
        )}
        {/* The answer says it all once it's in. */}
        {!state.solved && (
          <div className={styles.extracted} ref={extractRow}>
            {extracted
              .flatMap((letters, word) =>
                Array.from(letters, (letter) => ({ letter, isFresh: fresh.includes(word) })),
              )
              .map(({ letter, isFresh }, i) => (
                <span data-filled={letter !== "·"} data-fresh={isFresh} key={`${i}-${letter}`}>
                  {letter}
                </span>
              ))}
          </div>
        )}
        <Slots
          ref={finalRow}
          value={state.finalAnswer}
          length={finalLength}
          locked={state.solved}
          onRemove={(at) =>
            setFinal(state.finalAnswer.slice(0, at) + state.finalAnswer.slice(at + 1))
          }
        />
      </section>

      {/* Only after the win: the headline would give the answer away. */}
      {state.solved && state.source && (
        <article className={styles.story}>
          <a href={state.source.url} rel="noopener noreferrer" target="_blank">
            <h2 className={styles.headline}>{state.source.title}</h2>
          </a>
        </article>
      )}

      {/* The keyboard: only the letters this row can use, under your thumb. */}
      <div className={styles.dock}>
        <p className={styles.message} role="status">
          {message}
        </p>
        {!state.solved ? (
          <div className={styles.tray} ref={tray}>
            {/* The final answer has nothing to shuffle; hold the spot so the keys stay put. */}
            {onFinal ? (
              <span className={styles.spacer} />
            ) : (
              <button
                type="button"
                className={styles.iconButton}
                aria-label={`Shuffle ${tiles}`}
                onClick={() => shuffle(active)}
              >
                <Shuffle aria-hidden="true" size={18} />
              </button>
            )}
            <Rack
              key={active}
              tiles={tiles}
              used={usedTiles(typed, tiles)}
              order={onFinal ? [...tiles].map((_, i) => i) : orders[active]}
              onPick={(letter, from) => {
                const at = onFinal ? live.current.finalAnswer : live.current.words[active];
                flyLetter(letter, from, slotRow()?.children[at.length]);
                type(at + letter);
              }}
            />
            <button
              type="button"
              className={styles.iconButton}
              aria-label="Delete last letter"
              disabled={!typed}
              onClick={() => type(typed.slice(0, -1))}
            >
              <Delete aria-hidden="true" size={20} />
            </button>
          </div>
        ) : (
          <>
            {number === SCRAMBLES_PER_DAY && (
              <p className={styles.done}>That&apos;s all {SCRAMBLES_PER_DAY}. More tomorrow.</p>
            )}
            <div className={finish.finish}>
              <ShareButton
                text={() =>
                  buildScrambleShareText(
                    { dateKey, number, misses: state.misses },
                    isToday,
                    window.location.origin,
                  )
                }
              />
              {isToday && <NextUp current="scramble" quiet={number < SCRAMBLES_PER_DAY} />}
              {number < SCRAMBLES_PER_DAY && (
                <Link to={`?n=${number + 1}`} viewTransition className={finish.primary}>
                  Next Hot Type
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
