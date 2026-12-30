import { useEffect, useRef } from "react";

const DELAY_MS = 600;

/**
 * Sends a signed-in player's unfinished board to their account shortly after
 * each move, and straight away when they leave the page.
 */
export function useProgressSync(
  /** Null while there's nothing to save: signed out, still loading, or solved. */
  body: {
    game: "scramble" | "punchline";
    dateKey: string;
    number?: number;
    progress: { at?: number; [field: string]: unknown };
  } | null,
  /** When the account's copy was last moved. Only newer boards are sent. */
  savedAt: number,
) {
  const sent = useRef(savedAt);
  const pending = useRef<typeof body>(null);

  const flush = useRef(() => {
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    sent.current = next.progress.at!;
    // A missed save is picked up by the next move.
    void fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
      keepalive: true,
    }).catch(() => {});
  });

  const at = body?.progress.at ?? 0;
  useEffect(() => {
    if (!body) {
      pending.current = null;
      return;
    }
    if (at <= sent.current) return;
    pending.current = body;
    const timer = window.setTimeout(flush.current, DELAY_MS);
    return () => window.clearTimeout(timer);
    // `at` changes with every move, so it stands in for the rest of the board.
  }, [at, body === null]);

  useEffect(() => {
    const send = flush.current;
    window.addEventListener("pagehide", send);
    return () => {
      window.removeEventListener("pagehide", send);
      send();
    };
  }, []);
}
