/**
 * Update notice: the service-worker "new version" prompt.
 *
 * DESIGN SPEC (owned): one small pink pill in the top corner, level with the
 * navbar button, so it covers nothing and neither game controls nor browser
 * chrome can hide it. Tapping it applies the update; there is no dismiss. The
 * message is for screen readers only.
 * Styling is Tailwind utilities merged via `cn`; the entrance animation lives
 * in pwa-update-prompt.module.css.
 *
 * DO NOT restyle or repurpose this component without updating the Game/UpdatePrompt
 * stories (visible/hidden states, the update flow) and keeping the `role="status"`
 * live region, the labelled button, and prefers-reduced-motion handling intact.
 */
import { cn } from "cn";
import { RotateCw } from "lucide-react";
import { useRegisterSW } from "virtual:pwa-register/react";

import styles from "./pwa-update-prompt.module.css";

export function PwaUpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "bg-feedback-correct-bg text-feedback-correct-text fixed top-(--game-gutter-top) right-(--game-gutter-right) z-60 flex h-11 rounded-full shadow-lg",
        styles.animatePrompt,
      )}
    >
      <span className="sr-only">New version ready.</span>
      <button
        type="button"
        aria-label="Update"
        onClick={() => void updateServiceWorker(true)}
        className="flex h-full min-w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent px-4 text-sm font-extrabold text-inherit max-[23rem]:px-0"
      >
        {/* No room for the word beside the navbar button on the smallest phones. */}
        <RotateCw className="hidden size-5 max-[23rem]:block" aria-hidden="true" />
        <span className="max-[23rem]:hidden">Update</span>
      </button>
    </div>
  );
}
