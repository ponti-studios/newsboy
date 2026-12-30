import { useRouteLoaderData } from "react-router";

import { useLocalScore } from "../../hooks/use-local-score";
import type { loader as layoutLoader } from "../../routes/app-layout";
import styles from "./finish.module.css";

/** Shows a signed-out player what they've earned, and how to start keeping it. */
export function GuestNudge() {
  const layout = useRouteLoaderData<typeof layoutLoader>("routes/app-layout");
  const score = useLocalScore(layout?.signedIn === false);
  if (!layout || !score?.todayPoints) return null;

  return (
    <p className={styles.nudge} data-testid="guest-nudge">
      <strong>{score.todayPoints} points today</strong>. <a href={layout.loginUrl}>Sign in</a> to
      keep them.
    </p>
  );
}
