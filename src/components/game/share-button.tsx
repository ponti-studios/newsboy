import { Share2 } from "lucide-react";
import { useState } from "react";

import { shareResultText } from "../../hooks/use-share";
import styles from "./finish.module.css";

/** The phone's share sheet where there is one, the clipboard where there isn't. */
export function ShareButton({ text, label = "Share" }: { text: () => string; label?: string }) {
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

  return (
    <button type="button" className={styles.share} onClick={() => void share()}>
      <Share2 aria-hidden="true" size={18} />
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
