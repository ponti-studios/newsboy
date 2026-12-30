import { Delete } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  loadLocalPunchline,
  saveLocalPunchline,
  type LocalPunchline,
} from "../../lib/punchline/local-punchline";
import { useProgressSync } from "../../hooks/use-progress-sync";
import { preferAccount } from "../../lib/player/progress";
import { assign, decode, isChange, PUNCHLINE_NAME } from "../../lib/punchline/rules";
import type { PublicPunchline } from "../../lib/punchline/types";
import { playCue } from "../../lib/scramble/feel";
import { burstConfetti } from "../../lib/scramble/motion";
import finish from "../game/finish.module.css";
import { NextUp } from "../game/next-up";
import { ShareButton } from "../game/share-button";
import { buildPunchlineShareText } from "../../lib/player/share";
import styles from "./punchline-board.module.css";

const ALPHABET = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const isLetter = (char: string) => /^[A-Z]$/.test(char);

export function PunchlineBoard({
  puzzle,
  account = null,
  signedIn = false,
  isToday = false,
  onSolved,
}: {
  puzzle: PublicPunchline;
  /** What the signed-in player's account has for this puzzle. */
  account?: LocalPunchline | null;
  signedIn?: boolean;
  isToday?: boolean;
  onSolved?: () => void;
}) {
  const { dateKey, id, cipher, clue } = puzzle;
  const chars = [...cipher];
  const letterAt = chars.flatMap((char, i) => (isLetter(char) ? [i] : []));
  const given = { [clue.cipher]: clue.plain };

  const [state, setState] = useState<LocalPunchline>({
    id,
    guesses: given,
    solved: false,
    changes: 0,
  });
  const [isLoaded, setIsLoaded] = useState(false);
  // Position of the chosen cell; every cell with the same cipher letter lights up.
  const [cursor, setCursor] = useState(() => letterAt.find((i) => chars[i] !== clue.cipher)!);
  const [missed, setMissed] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // Mirrors state so a slow check can tell whether the answer has moved on.
  const live = useRef(state);
  const letters = useRef<HTMLDivElement>(null);
  // Which ends of the letter slider still have letters out of sight.
  const [more, setMore] = useState({ left: false, right: false });

  const measure = () => {
    const el = letters.current;
    if (!el) return;
    const left = el.scrollLeft > 1;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setMore((was) => (was.left === left && was.right === right ? was : { left, right }));
  };

  const update = (next: LocalPunchline) => {
    live.current = { ...next, at: Date.now() };
    setState(live.current);
  };

  // Restoring isn't a move, so it keeps the time it was saved.
  const restore = (saved: LocalPunchline) => {
    live.current = { ...saved, guesses: { ...saved.guesses, ...given } };
    setState(live.current);
  };

  useEffect(() => {
    const local = loadLocalPunchline(dateKey, id);
    restore(account && preferAccount(local, account) ? account : local);
    setIsLoaded(true);
    // `given` follows from the id.
  }, [dateKey, id]);

  // Coming back to an open tab: another device may have moved on since.
  useEffect(() => {
    if (isLoaded && account && preferAccount(live.current, account)) restore(account);
  }, [account?.at, account?.solved]);

  useEffect(() => {
    if (isLoaded) saveLocalPunchline(dateKey, state);
  }, [dateKey, isLoaded, state]);

  useProgressSync(
    signedIn && isLoaded && !state.solved
      ? {
          game: "punchline",
          dateKey,
          progress: { guesses: state.guesses, changes: state.changes, at: state.at },
        }
      : null,
    account?.at ?? 0,
  );

  const { guesses, solved } = state;
  const selected = chars[cursor]!;
  const codeFor = Object.fromEntries(Object.entries(guesses).map(([code, plain]) => [plain, code]));

  useEffect(() => {
    if (!letters.current) return;
    const observer = new ResizeObserver(measure);
    observer.observe(letters.current);
    return () => observer.disconnect();
  }, [solved]);

  const post = (body: { answer?: string; changes?: number }) =>
    fetch("/api/punchline/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dateKey, id, ...body }),
    });

  const check = async (answer: string) => {
    try {
      const response = await post({ answer, changes: live.current.changes });
      // Or this tab has gone stale enough to need an account. Reloading sorts out both.
      if (response.status === 409 || response.status === 401) window.location.reload();
      if (!response.ok) throw new Error(`Punchline check failed: ${response.status}`);
      const { correct } = (await response.json()) as { correct: boolean };
      if (decode(cipher, live.current.guesses) !== answer || live.current.solved) return;
      if (!correct) {
        setMissed(true);
        playCue("miss");
        return;
      }
      update({ ...live.current, solved: true });
      playCue("win");
      onSolved?.();
      const theme = getComputedStyle(document.documentElement);
      burstConfetti(
        ["--feedback-correct-bg", "--feedback-present-bg", "--text-link"].map((name) =>
          theme.getPropertyValue(name).trim(),
        ),
      );
    } catch {
      setMessage("Couldn't check that. Try again when you're connected.");
    }
  };

  const type = (plain: string) => {
    if (!isLoaded || live.current.solved || selected === clue.cipher) return;
    // No letter ever stands for itself, and the clue's letter is spoken for.
    if (plain === selected || plain === clue.plain) return;
    const before = live.current.guesses;
    const next = assign(before, selected, plain);
    // Only the clue down means this is the first letter. A missed start just costs the speed bonus.
    if (Object.keys(before).length === 1) void post({}).catch(() => {});
    const changes = live.current.changes + (isChange(before, next) ? 1 : 0);
    const startedAt =
      live.current.startedAt ?? (Object.keys(before).length === 1 ? Date.now() : undefined);
    update({ ...live.current, guesses: next, changes, startedAt });
    setMissed(false);
    setMessage(null);
    playCue("tap");

    // On to the next blank, wrapping round to any left behind.
    const from = letterAt.indexOf(cursor);
    const ahead = [...letterAt.slice(from + 1), ...letterAt.slice(0, from)];
    const blank = ahead.find((i) => !next[chars[i]!]);
    if (blank !== undefined) setCursor(blank);
    else void check(decode(cipher, next));
  };

  const erase = () => {
    if (!isLoaded || live.current.solved || selected === clue.cipher) return;
    const { [selected]: gone, ...rest } = live.current.guesses;
    if (!gone) return;
    update({ ...live.current, guesses: rest, changes: live.current.changes + 1 });
    setMissed(false);
    playCue("lift");
  };

  const step = (by: number) => {
    const at = letterAt.indexOf(cursor) + by;
    setCursor(letterAt[(at + letterAt.length) % letterAt.length]!);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || solved) return;
      if (document.querySelector("dialog[open]")) return;
      if (/^[a-z]$/i.test(event.key)) type(event.key.toUpperCase());
      else if (event.key === "Backspace") erase();
      else if (event.key === "ArrowLeft") step(-1);
      else if (event.key === "ArrowRight") step(1);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Words stay whole when the line wraps.
  let at = 0;
  const words = cipher.split(" ").map((word) => {
    const start = at;
    at += word.length + 1;
    return { word, start };
  });

  return (
    <main className={styles.shell}>
      <h1 className={styles.srOnly}>{PUNCHLINE_NAME}</h1>
      <p className={styles.puzzle} data-solved={solved} data-missed={missed}>
        {words.map(({ word, start }) => (
          <span className={styles.word} key={start}>
            {[...word].map((char, offset) => {
              const i = start + offset;
              if (!isLetter(char)) {
                return (
                  <span className={styles.mark} key={i}>
                    <span>{char}</span>
                  </span>
                );
              }
              const plain = guesses[char];
              return (
                <button
                  type="button"
                  className={styles.cell}
                  key={i}
                  disabled={solved}
                  data-same={!solved && char === selected}
                  data-cursor={!solved && i === cursor}
                  data-clue={char === clue.cipher}
                  aria-pressed={!solved && i === cursor}
                  aria-label={`Code letter ${char}, ${plain ? `set to ${plain}` : "blank"}`}
                  onClick={() => setCursor(i)}
                >
                  <span className={styles.plain}>{plain}</span>
                  <span className={styles.code}>{char}</span>
                </button>
              );
            })}
          </span>
        ))}
      </p>
      <p className={styles.srOnly} role="status">
        {solved ? `Solved: ${decode(cipher, guesses)}` : missed ? "Not yet" : ""}
      </p>

      <div className={styles.dock}>
        {/* The key, unrolled: every code letter has a fixed spot, yours goes under it. */}
        <ul className={styles.matches} aria-label="Letter matches">
          {ALPHABET.map((code) => {
            const plain = guesses[code];
            const used = cipher.includes(code);
            return (
              <li key={code}>
                <button
                  type="button"
                  className={styles.match}
                  disabled={solved || !used}
                  data-used={used}
                  data-same={!solved && code === selected}
                  data-clue={code === clue.cipher}
                  aria-label={`Code letter ${code}, ${plain ? `set to ${plain}` : used ? "blank" : "not in this puzzle"}`}
                  onClick={() => setCursor(chars.indexOf(code))}
                >
                  <span>{code}</span>
                  <strong>{plain}</strong>
                </button>
              </li>
            );
          })}
        </ul>
        {solved && (
          <div className={finish.finish}>
            <ShareButton
              label={isToday ? undefined : "Share"}
              text={() =>
                buildPunchlineShareText({ dateKey, changes: state.changes }, window.location.origin)
              }
            />
            {isToday && <NextUp current="punchline" />}
          </div>
        )}
        {!solved && (
          <>
            <p className={styles.message} role="status">
              {message}
            </p>
            <div className={styles.bar}>
              <div className={styles.slider} data-left={more.left} data-right={more.right}>
                <div className={styles.letters} ref={letters} onScroll={measure}>
                  {ALPHABET.map((letter) => {
                    const code = codeFor[letter];
                    return (
                      <button
                        type="button"
                        className={styles.key}
                        key={letter}
                        aria-label={code ? `${letter}, used for code letter ${code}` : letter}
                        data-here={guesses[selected] === letter}
                        data-clue={code === clue.cipher}
                        disabled={letter === selected || letter === clue.plain}
                        onClick={() => type(letter)}
                      >
                        {letter}
                        {code && (
                          <span className={styles.used} aria-hidden="true">
                            {code}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                className={styles.erase}
                aria-label="Delete letter"
                disabled={!guesses[selected] || selected === clue.cipher}
                onClick={erase}
              >
                <Delete aria-hidden="true" size={20} />
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
