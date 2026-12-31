import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { DEFAULT_GAME_SLUG } from "../../lib/generation/catalog";
import { markScoopDone, nextStory, type EditionStory } from "../../lib/player/edition";
import { getDateKey } from "../../lib/puzzle/date";
import styles from "./finish.module.css";
import { GuestNudge } from "./guest-nudge";

/** The way on after finishing one of today's games. */
export function NextUp({
  current,
  quiet = false,
}: {
  current: EditionStory["game"];
  /** A text link, for when something else is the main button. */
  quiet?: boolean;
}) {
  // Read after mount: only the browser knows what's been played.
  const [next, setNext] = useState<ReturnType<typeof nextStory> | undefined>();
  useEffect(() => {
    // A tick later, so the board that was just finished has saved itself.
    const timer = window.setTimeout(() => {
      // The player's own today: a stand-in Scoop carries an older date.
      const todayKey = getDateKey(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
      if (current === "scoop") markScoopDone(todayKey);
      setNext(nextStory(current, todayKey, DEFAULT_GAME_SLUG));
    });
    return () => window.clearTimeout(timer);
  }, [current]);

  if (next === undefined) return null;
  return (
    <>
      <GuestNudge />
      <Link
        to={next?.to ?? "/today"}
        className={quiet ? styles.quiet : styles.primary}
        data-testid="next-up"
      >
        {next ? next.name : "Today's Edition"}
        <ArrowRight aria-hidden="true" size={16} />
      </Link>
    </>
  );
}
