import { useEffect, useRef } from "react";

import { collectClaims, markClaimed } from "../lib/player/claim";
import { PROGRESS_EVENT } from "../lib/player/progress-event";

/** Long enough for the board's own save to reach the account first. */
const SETTLE_MS = 2000;

/**
 * Once signed in, moves this device's guest games into the account. It keeps
 * watching, so games played signed in are marked as spoken for too.
 */
export function useClaimGuestGames(signedIn: boolean, onAdded: () => void) {
  const added = useRef(onAdded);
  added.current = onAdded;

  useEffect(() => {
    if (!signedIn) return;
    let busy = false;
    let timer: number | undefined;
    const claim = async () => {
      const claims = collectClaims();
      if (busy || claims.length === 0) return;
      busy = true;
      try {
        const response = await fetch("/api/claim", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ claims }),
        });
        if (!response.ok) return;
        markClaimed(claims.map((item) => item.key));
        const result = (await response.json()) as { added: number };
        if (result.added > 0) added.current();
      } catch {
        // Offline: the next visit tries again.
      } finally {
        busy = false;
      }
    };
    const later = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(claim, SETTLE_MS);
    };
    void claim();
    window.addEventListener(PROGRESS_EVENT, later);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(PROGRESS_EVENT, later);
    };
  }, [signedIn]);
}
