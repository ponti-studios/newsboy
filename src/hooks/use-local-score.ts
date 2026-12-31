import { useEffect, useState } from "react";

import { loadLocalScore } from "../lib/player/local-score";
import { PROGRESS_EVENT } from "../lib/player/progress-event";
import type { PlayerScore } from "../lib/player/score";

/** Long enough for the last tiles to turn, so the header doesn't give the win away. */
const LANDING_MS = 400;

/** A signed-out player's score; null when `enabled` is false or nothing's solved yet. */
export function useLocalScore(enabled: boolean): PlayerScore | null {
  const [score, setScore] = useState<PlayerScore | null>(null);

  useEffect(() => {
    if (!enabled) return setScore(null);
    const refresh = () => {
      const next = loadLocalScore(Intl.DateTimeFormat().resolvedOptions().timeZone);
      setScore(next.bestStreak > 0 ? next : null);
    };
    let timer: number | undefined;
    const later = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, LANDING_MS);
    };
    refresh();
    window.addEventListener(PROGRESS_EVENT, later);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(PROGRESS_EVENT, later);
    };
  }, [enabled]);

  return score;
}
