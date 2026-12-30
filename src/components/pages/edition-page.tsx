import { Check, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { useLocalScore } from "../../hooks/use-local-score";
import {
  editionStories,
  punchlineChanges,
  withLocalEdition,
  type EditionSource,
} from "../../lib/player/edition";
import type { PlayerScore } from "../../lib/player/score";
import { buildEditionShareText } from "../../lib/player/share";
import { ShareButton } from "../game/share-button";
import { RankCard } from "../layout/rank-card";
import styles from "./edition-page.module.css";

/** A fixed locale, so the server and the browser write the same words. */
const longDate = (dateKey: string) =>
  new Date(`${dateKey}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

export function EditionPageView({
  source,
  signedIn,
  loginUrl,
  score: accountScore,
}: {
  source: EditionSource;
  signedIn: boolean;
  loginUrl: string;
  score: PlayerScore | null;
}) {
  const local = useLocalScore(!signedIn);
  const score = signedIn ? accountScore : local;
  const streak = score?.streak ?? 0;
  // Null until the browser has had its say, so nothing flashes "not played".
  const [stories, setStories] = useState<ReturnType<typeof editionStories> | null>(null);
  useEffect(
    () =>
      setStories(
        editionStories(withLocalEdition(source, signedIn), punchlineChanges(source.todayKey)),
      ),
    [source, signedIn],
  );

  const done = stories?.filter((story) => story.done) ?? [];
  const complete = stories !== null && done.length === stories.length;

  return (
    <main className={styles.page}>
      <header className={styles.masthead}>
        <p className={styles.date}>{longDate(source.todayKey)}</p>
        <h1 className={styles.title}>Today&apos;s Edition</h1>
      </header>

      {stories && (
        <>
          <p className={styles.headline} role="status">
            {complete
              ? "Extra! You read the whole paper."
              : `${done.length} of ${stories.length} done`}
          </p>
          <ul className={styles.stories}>
            {stories.map((story) => (
              <li key={story.game}>
                <Link to={story.to} className={styles.story} data-done={story.done}>
                  <span className={styles.name}>{story.name}</span>
                  <span className={styles.result}>{story.result}</span>
                  {story.done ? (
                    <Check aria-label="Done" size={20} />
                  ) : (
                    <ChevronRight aria-hidden="true" size={20} />
                  )}
                </Link>
              </li>
            ))}
          </ul>

          {score && <RankCard points={score.totalPoints} />}

          {signedIn ? (
            streak > 0 && <p className={styles.streak}>🔥 {streak} day streak</p>
          ) : (
            <p className={styles.streak}>
              {local?.todayPoints ? `${local.todayPoints} points today. ` : ""}
              <a href={loginUrl}>Sign in</a>{" "}
              {local?.todayPoints ? "to keep them." : "to keep a streak."}
            </p>
          )}

          {done.length > 0 && (
            <div className={styles.actions}>
              <ShareButton
                label="Share your edition"
                text={() =>
                  buildEditionShareText(
                    { dateKey: source.todayKey, lines: done.map((story) => story.share), streak },
                    window.location.origin,
                  )
                }
              />
            </div>
          )}
        </>
      )}
    </main>
  );
}
