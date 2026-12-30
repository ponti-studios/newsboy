import type { PlayerScore } from "../player/score";
import { computeHistoryStats, type PuzzleHistoryStats } from "../puzzle/stats";
import { loadAllAttemptsForUser } from "./attempts.server";
import { getGamesWithHistory } from "./games.server";
import { loadPlayerScore } from "./player-score.server";

/** A signed-in player's streak, win-rate and distribution stats, for the stats sheet. */
export async function loadPlayerStats(
  userId: string,
  timeZone: string,
): Promise<PuzzleHistoryStats> {
  const games = await getGamesWithHistory();
  const gameIds = games.map((game) => game.id);
  const allAttempts = await loadAllAttemptsForUser(userId, gameIds);
  return withSharedStreak(
    computeHistoryStats(allAttempts),
    await loadPlayerScore(userId, timeZone),
  );
}

/** Signed-in streaks count every game, so they replace the Scoop-only ones. */
function withSharedStreak(stats: PuzzleHistoryStats, score: PlayerScore): PuzzleHistoryStats {
  return { ...stats, currentStreak: score.streak, maxStreak: score.bestStreak };
}
