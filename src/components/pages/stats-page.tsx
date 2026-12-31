import { useEffect, useState } from "react";

import { useLocalScore } from "../../hooks/use-local-score";
import { loadLocalGameHistory } from "../../lib/player/local-history";
import type { PlayerScore } from "../../lib/player/score";
import { computeHistoryStats, type PuzzleHistoryStats } from "../../lib/puzzle/stats";
import { RankCard } from "../layout/rank-card";
import edition from "./edition-page.module.css";
import styles from "./stats-page.module.css";

const GUESS_COUNTS = [1, 2, 3, 4, 5, 6] as const;

export function StatsPageView({
  stats: accountStats,
  signedIn,
  loginUrl,
  score: accountScore,
}: {
  stats: PuzzleHistoryStats | null;
  signedIn: boolean;
  loginUrl: string;
  score: PlayerScore | null;
}) {
  const localScore = useLocalScore(!signedIn);
  const score = signedIn ? accountScore : localScore;
  // Null until the browser has read its saves, so nobody sees a flash of zeroes.
  const [localStats, setLocalStats] = useState<PuzzleHistoryStats | null>(null);
  useEffect(() => {
    if (!signedIn) setLocalStats(computeHistoryStats(loadLocalGameHistory()));
  }, [signedIn]);
  const stats = signedIn ? accountStats : localStats;

  return (
    <main className={edition.page}>
      <header className={edition.masthead}>
        <h1 className={edition.title}>Your stats</h1>
      </header>

      {stats && (
        <>
          <RankCard points={score?.totalPoints ?? 0} />

          {/* Streaks count every game, so the shared score wins over Scoop's own. */}
          <dl className={styles.figures}>
            <Figure label="Current streak" value={score?.streak ?? stats.currentStreak} />
            <Figure label="Best streak" value={score?.bestStreak ?? stats.maxStreak} />
            <Figure label="Points today" value={score?.todayPoints ?? 0} />
          </dl>

          <section className={styles.scoop} aria-labelledby="scoop-stats">
            <h2 id="scoop-stats" className={styles.heading}>
              Scoop
            </h2>
            <dl className={styles.figures}>
              <Figure label="Played" value={stats.gamesPlayed} />
              <Figure label="Solved" value={stats.gamesSolved} />
              <Figure label="Win rate" value={`${Math.round(stats.winRate * 100)}%`} />
            </dl>
            <Distribution counts={stats.guessDistribution} />
          </section>
        </>
      )}

      {!signedIn && (
        <p className={edition.streak}>
          <a href={loginUrl}>Sign in</a> to keep these on every device.
        </p>
      )}
    </main>
  );
}

function Figure({ label, value }: { label: string; value: number | string }) {
  return (
    <div className={styles.figure}>
      <dt className={styles.label}>{label}</dt>
      <dd className={styles.value}>{value}</dd>
    </div>
  );
}

function Distribution({ counts }: { counts: PuzzleHistoryStats["guessDistribution"] }) {
  const most = Math.max(1, ...GUESS_COUNTS.map((count) => counts[count]));

  return (
    <ul className={styles.distribution} aria-label="Guess distribution">
      {GUESS_COUNTS.map((count) => (
        <li className={styles.distributionRow} key={count}>
          <span className={styles.distributionLabel}>{count}</span>
          <div className={styles.distributionTrack}>
            <div
              className={styles.distributionBar}
              style={{ width: `${Math.max(6, Math.round((counts[count] / most) * 100))}%` }}
            >
              <span className={styles.distributionValue}>{counts[count]}</span>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
