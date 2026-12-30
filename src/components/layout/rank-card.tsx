import { rankFor } from "~/lib/player/rank";

import styles from "./rank-card.module.css";

/** The player's job title, their lifetime points and what's left to the next one. */
export function RankCard({ points }: { points: number }) {
  const { name, next, progress } = rankFor(points);
  const format = (value: number) => value.toLocaleString("en-US");

  return (
    <div className={styles.card} data-testid="rank-card">
      <p className={styles.row}>
        <strong className={styles.name}>{name}</strong>
        <span>{format(points)} pts</span>
      </p>
      <progress className={styles.bar} value={progress} aria-label="Progress to the next rank" />
      <p className={styles.next}>
        {next ? `${format(next.from - points)} to ${next.name}` : "Top of the masthead"}
      </p>
    </div>
  );
}
