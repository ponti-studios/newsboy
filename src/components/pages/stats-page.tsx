import { ArrowRight } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Link } from "react-router";

import { useLocalScore } from "../../hooks/use-local-score";
import { DEFAULT_GAME_SLUG } from "../../lib/generation/catalog";
import { unplayedToday } from "../../lib/player/edition";
import { loadLocalGameHistory } from "../../lib/player/local-history";
import type { PlayerScore } from "../../lib/player/score";
import { PUNCHLINE_NAME, PUNCHLINE_SLUG } from "../../lib/punchline/rules";
import { getDateKey } from "../../lib/puzzle/date";
import { computeHistoryStats, type PuzzleHistoryStats } from "../../lib/puzzle/stats";
import { SCRAMBLE_NAME, SCRAMBLE_SLUG } from "../../lib/scramble/rules";
import finish from "../game/finish.module.css";
import { RankCard } from "../layout/rank-card";
import { TopicIcon } from "../layout/topic-icon";
import edition from "./edition-page.module.css";
import styles from "./stats-page.module.css";

type NextLink = { label: string; to: string; dateKey?: string };
type NextLinks = Partial<Record<"scoop" | "scramble" | "punchline", NextLink>>;

const GUESS_COUNTS = [1, 2, 3, 4, 5, 6] as const;

export function StatsPageView({
  stats: accountStats,
  next: accountNext,
  signedIn,
  loginUrl,
  score: accountScore,
}: {
  stats: PuzzleHistoryStats | null;
  next: NextLinks | null;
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
  const [localNext, setLocalNext] = useState<NextLinks>({});
  useEffect(() => {
    if (signedIn) return;
    const todayKey = getDateKey(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
    setLocalNext(unplayedToday(todayKey, DEFAULT_GAME_SLUG));
  }, [signedIn]);
  const next = (signedIn ? accountNext : localNext) ?? {};

  return (
    <main className={edition.page}>
      <header>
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

          <GameCard
            next={next.scramble}
            name={SCRAMBLE_NAME}
            icon={<TopicIcon slug={SCRAMBLE_SLUG} className={styles.icon} />}
          >
            <dl className={styles.figures}>
              <Figure label="Solved" value={score?.hotType.solved ?? 0} />
              <Figure label="Clean solves" value={score?.hotType.clean ?? 0} />
              <Figure label="Points" value={(score?.hotType.points ?? 0).toLocaleString("en-US")} />
            </dl>
          </GameCard>

          <GameCard
            next={next.punchline}
            name={PUNCHLINE_NAME}
            icon={<TopicIcon slug={PUNCHLINE_SLUG} className={styles.icon} />}
          >
            <dl className={styles.figures}>
              <Figure label="Solved" value={score?.punchline.solved ?? 0} />
              <Figure label="Best time" value={clock(score?.punchline.bestSeconds)} />
              <Figure label="Average time" value={clock(score?.punchline.averageSeconds)} />
            </dl>
          </GameCard>

          <GameCard
            next={next.scoop}
            name="Scoop"
            icon={<img src="/topic-icons/scoop.svg" alt="" className={styles.icon} />}
          >
            <dl className={styles.figures}>
              <Figure label="Played" value={stats.gamesPlayed} />
              <Figure label="Solved" value={stats.gamesSolved} />
              <Figure label="Win rate" value={`${Math.round(stats.winRate * 100)}%`} />
            </dl>
            <Distribution counts={stats.guessDistribution} />
          </GameCard>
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

/** Minutes and seconds, or a dash before there's a timed solve. */
function clock(seconds: number | null | undefined) {
  if (seconds == null) return "–";
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

const shortDate = (dateKey: string) =>
  new Date(`${dateKey}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

function GameCard({
  name,
  icon,
  next,
  children,
}: {
  name: string;
  icon: ReactNode;
  /** Absent once there's nothing left to play. */
  next?: NextLink;
  children: ReactNode;
}) {
  const id = useId();

  return (
    <section className={styles.card} aria-labelledby={id}>
      <h2 id={id} className={styles.heading}>
        {icon}
        {name}
      </h2>
      {children}
      {next && (
        <div className={finish.finish}>
          <Link to={next.to} className={finish.primary}>
            Play {next.label}
            {next.dateKey && next.to.includes(next.dateKey) && ` · ${shortDate(next.dateKey)}`}
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </div>
      )}
    </section>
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
