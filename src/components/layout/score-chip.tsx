import { cn } from "~/lib/cn";
import type { PlayerScore } from "~/lib/player/score";

/** The player's lifetime points. */
export function ScoreChip({ score, className }: { score: PlayerScore; className?: string }) {
  const points = score.totalPoints.toLocaleString("en-US");

  return (
    <span
      className={cn(
        "text-navigation inline-flex items-center rounded-full px-2 text-sm font-semibold tabular-nums",
        className,
      )}
      role="img"
      aria-label={`${points} total points`}
      data-testid="score-chip"
    >
      {points} pts
    </span>
  );
}
