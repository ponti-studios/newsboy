import { Check, Share2 } from "lucide-react";
import { useState } from "react";

import { shareResultText } from "../../hooks/use-share";
import styles from "./finish.module.css";

/**
 * The phone's share sheet where there is one, the clipboard where there isn't.
 * Just the icon unless given a label.
 */
export function ShareButton({ text, label }: { text: () => string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const value = text();
    if (!navigator.share) {
      try {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        return;
      } catch {
        // No clipboard permission: fall through to the copy-it-yourself prompt.
      }
    }
    await shareResultText(value);
  };

  const Icon = copied ? Check : Share2;
  return (
    <button
      type="button"
      className={styles.share}
      data-labelled={Boolean(label)}
      aria-label={label ? undefined : "Share"}
      onClick={() => void share()}
    >
      <Icon aria-hidden="true" size={20} />
      <span aria-live="polite" className={label ? undefined : "sr-only"}>
        {copied ? "Copied" : label}
      </span>
    </button>
  );
}
