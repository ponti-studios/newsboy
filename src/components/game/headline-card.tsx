import type { CSSProperties } from "react";

import type { HeadlineWord } from "../../lib/puzzle";

import styles from "./headline-card.module.css";

/** The story you're after, inked a few more words at a time. */
export function HeadlineCard({ headline, clue }: { headline: HeadlineWord[]; clue?: string }) {
  return (
    <div className={styles.card} data-testid="headline-card">
      <p className={styles.headline}>
        {headline.map((word, i) =>
          "text" in word ? (
            <span className={styles.word} key={`${i}-text`}>
              {word.text}{" "}
            </span>
          ) : (
            <span key={`${i}-bar`}>
              {word.before}
              <span className={styles.bar} style={{ "--letters": word.hidden } as CSSProperties}>
                <span className={styles.srOnly}>redacted</span>
              </span>
              {word.after}{" "}
            </span>
          ),
        )}
      </p>
      {clue && (
        <p className={styles.clue}>
          <strong>Final clue</strong> {clue}
        </p>
      )}
    </div>
  );
}
