import { Flame } from "lucide-react";

import { cn } from "~/lib/cn";
import type { PlayerScore } from "~/lib/player/score";

/** The streak and today's points. The flame fills once today is safe, and turns gold for both kinds. */
export function ScoreChip({ score, className }: { score: PlayerScore; className?: string }) {
  const { streak, todayPoints, solvedToday, goldToday } = score;
  const label = `${streak} day streak, ${todayPoints} points today${goldToday ? ", gold day" : ""}`;

  return (
    <span
      className={cn(
        "text-navigation inline-flex items-center gap-1.5 rounded-full px-2 text-sm font-semibold tabular-nums",
        className,
      )}
      role="img"
      aria-label={label}
      data-testid="score-chip"
    >
      <Flame
        aria-hidden="true"
        className={cn(
          "size-4",
          solvedToday ? "fill-current text-orange-400" : "opacity-60",
          goldToday && "text-yellow-300",
        )}
      />
      <span className="flex flex-col items-start leading-none">
        {streak}
        {todayPoints > 0 && (
          <span className="mt-0.5 text-[0.625rem] opacity-70">{todayPoints} pts</span>
        )}
      </span>
    </span>
  );
}
