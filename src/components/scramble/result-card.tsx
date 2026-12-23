import { Copy, Share2 } from "lucide-react";
import { useEffect, useState } from "react";

import { shareResultText } from "../../hooks/use-share";
import { buildScrambleShareText } from "../../lib/player/share";
import { addDaysToDateKey } from "../../lib/puzzle/date";
import { isDateSolved } from "../../lib/scramble/local-scramble";
import { countStreak, formatDuration } from "../../lib/scramble/play";
import type { ScrambleSource } from "../../lib/scramble/types";
import resultStyles from "../game/game-result.module.css";
import styles from "./scramble-board.module.css";

function untilMidnight(): string {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const left = next.getTime() - now.getTime();
  const hours = Math.floor(left / 3_600_000);
  return `${hours}h ${Math.floor((left % 3_600_000) / 60_000)}m`;
}

interface ResultCardProps {
  dateKey: string;
  answer: string;
  source?: ScrambleSource;
  elapsedMs: number;
  misses: number;
  onMessage: (message: string) => void;
}

export function ResultCard({
  dateKey,
  answer,
  source,
  elapsedMs,
  misses,
  onMessage,
}: ResultCardProps) {
  const [streak, setStreak] = useState(1);
  const [countdown, setCountdown] = useState(untilMidnight);

  useEffect(() => {
    // Today counts even where storage is denied.
    setStreak(
      countStreak(
        dateKey,
        (key) => key === dateKey || isDateSolved(key),
        (key) => addDaysToDateKey(key, -1),
      ),
    );
    const timer = window.setInterval(() => setCountdown(untilMidnight()), 30_000);
    return () => window.clearInterval(timer);
  }, [dateKey]);

  const time = formatDuration(elapsedMs);
  const shareText = () =>
    buildScrambleShareText(dateKey, window.location.origin, { time, streak, misses });

  return (
    <div className={resultStyles.resultCard} data-testid="game-result">
      <div className={resultStyles.resultBody}>
        <h2 className={resultStyles.resultHeading}>
          {misses === 0 ? "Clean sheet · no misses" : "Solved"}
        </h2>
        <h3 className={resultStyles.resultHeadline}>{answer}</h3>
        <dl className={styles.stats}>
          <div>
            <dt>Time</dt>
            <dd>{time}</dd>
          </div>
          <div>
            <dt>Misses</dt>
            <dd>{misses}</dd>
          </div>
          <div>
            <dt>Streak</dt>
            <dd>{streak}</dd>
          </div>
        </dl>
        {source && (
          <p>
            The story:{" "}
            <a href={source.url} rel="noopener noreferrer" target="_blank">
              {source.title}
            </a>
          </p>
        )}
        <p>Next scramble in {countdown}.</p>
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
              () => onMessage("Result copied."),
              () => onMessage("Couldn't copy. Use share instead."),
            );
          }}
          title="Copy result"
          type="button"
        >
          <Copy aria-hidden="true" size={18} />
        </button>
      </div>
    </div>
  );
}
