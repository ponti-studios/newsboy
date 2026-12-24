import { useCallback } from "react";

import { BRAND_NAME } from "../config/brand";
import type { GameGuess } from "../lib/puzzle";
import { buildGameShareText } from "../lib/player/share";

export type ShareOutcome = "shared" | "prompt" | "cancelled" | "error";

export interface UseShare {
  share: () => Promise<ShareOutcome>;
}

export async function shareResultText(text: string): Promise<ShareOutcome> {
  try {
    if (navigator.share) {
      await navigator.share({ title: BRAND_NAME, text });
      return "shared";
    }

    window.prompt(`Share your ${BRAND_NAME} result:`, text);
    return "prompt";
  } catch (error) {
    return error instanceof DOMException && error.name === "AbortError" ? "cancelled" : "error";
  }
}

export function useShare({
  guesses,
  isSolved,
  topic,
  topicSlug,
  onResult,
}: {
  guesses: readonly GameGuess[];
  isSolved: boolean;
  topic?: string;
  topicSlug?: string;
  onResult: (outcome: ShareOutcome) => void;
}): UseShare {
  const share = useCallback(async (): Promise<ShareOutcome> => {
    const shareText = buildGameShareText(
      guesses,
      isSolved,
      topic,
      topicSlug,
      undefined,
      window.location.origin,
    );

    const outcome = await shareResultText(shareText);
    onResult(outcome);
    return outcome;
  }, [guesses, isSolved, onResult, topic, topicSlug]);

  return { share };
}
