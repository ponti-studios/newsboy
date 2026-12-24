import type { ReactNode } from "react";

import styles from "./game-result.module.css";

/** The story behind a puzzle, shown once it can no longer spoil anything. */
export function NewsCard({
  eyebrow,
  aside,
  headline,
  children,
  actions,
  compact = false,
}: {
  eyebrow: string;
  /** Sits opposite the eyebrow. */
  aside?: ReactNode;
  headline?: string;
  children?: ReactNode;
  actions?: ReactNode;
  /** Tighter, for when it has to share a phone screen with the board. */
  compact?: boolean;
}) {
  return (
    <div className={styles.resultCard} data-compact={compact} data-testid="game-receipt">
      <div className={styles.resultBody}>
        <div className={styles.resultEyebrow}>
          <h2 className={styles.resultHeading}>{eyebrow}</h2>
          {aside}
        </div>
        {headline && <h3 className={styles.resultHeadline}>{headline}</h3>}
        {children}
      </div>
      {actions && <div className={styles.resultActions}>{actions}</div>}
    </div>
  );
}
