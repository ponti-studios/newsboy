import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { DEFAULT_GAME_SLUG } from "../../lib/generation/catalog";
import { nextStory, type EditionStory } from "../../lib/player/edition";
import styles from "./finish.module.css";

/** The nudge after finishing one of today's games. */
export function NextUp({ current, todayKey }: { current: EditionStory["game"]; todayKey: string }) {
  // Read after mount: only the browser knows what's been played.
  const [next, setNext] = useState<ReturnType<typeof nextStory> | undefined>();
  useEffect(() => {
    // A tick later, so the board that was just finished has saved itself.
    const timer = window.setTimeout(() => setNext(nextStory(current, todayKey, DEFAULT_GAME_SLUG)));
    return () => window.clearTimeout(timer);
  }, [current, todayKey]);

  if (next === undefined) return null;
  return (
    <Link to={next?.to ?? "/today"} className={styles.next} data-testid="next-up">
      {next ? `Next up: ${next.name}` : "Read today's edition"}
      <ArrowRight aria-hidden="true" size={16} />
    </Link>
  );
}
