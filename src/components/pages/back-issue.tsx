import { Link } from "react-router";

import { BRAND_NAME } from "../../config/brand";
import { Button } from "../primitives";
import styles from "./back-issue.module.css";

/** Column lines of pretend copy: width in percent, and whether it's blacked out. */
const COLUMNS = [
  [[100], [100], [70, true], [100], [100], [55]],
  [[100], [85], [100], [45, true], [100], [75]],
] as const;

/**
 * What a signed-out visitor gets for an old puzzle: a sealed back issue. It's
 * all decoration, so nothing about the real puzzle reaches the page.
 */
export function BackIssue({
  topic,
  dateKey,
  loginUrl,
  todayUrl,
  compact = false,
}: {
  topic: string;
  dateKey: string;
  loginUrl: string;
  todayUrl?: string;
  /** A short clipping that sits inside another page, such as History. */
  compact?: boolean;
}) {
  // A fixed locale, so the server and the browser write the same words.
  const date = new Date(`${dateKey}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

  return (
    <div className={styles.page} data-compact={compact || undefined}>
      <div className={styles.stack}>
        <div className={styles.sheet}>
          <img className={styles.mast} src="/newsboy-logo.png" alt={BRAND_NAME} />
          <div className={styles.dateline}>
            <span>{topic}</span>
            <time dateTime={dateKey}>{date}</time>
          </div>
          <div className={styles.word} aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <i key={i} />
            ))}
          </div>
          {!compact && (
            <div className={styles.columns} aria-hidden="true">
              {COLUMNS.map((lines, column) => (
                <div key={column}>
                  {lines.map(([width, hidden], i) => (
                    <b key={i} data-hidden={hidden} style={{ width: `${width}%` }} />
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        <p className={styles.stamp}>Back issue</p>
      </div>

      <div className={styles.actions}>
        <Button asChild variant="default" className={styles.signIn}>
          <a href={loginUrl}>Sign in to unseal</a>
        </Button>
        {todayUrl && (
          <Link to={todayUrl} className={styles.today}>
            Play today’s free →
          </Link>
        )}
      </div>
    </div>
  );
}
