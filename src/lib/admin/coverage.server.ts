import { countPendingArticlesForGame } from "../data/articles.server";
import { getActiveGames } from "../data/games.server";
import { getExistingDateKeys } from "../data/puzzles.server";
import { countScramblesByDate } from "../data/scramble.server";
import { getDateKey } from "../puzzle/date";
import { coverageDateKeys, sortByTrouble } from "./coverage";

export async function loadAdminCoverage(now = new Date()) {
  const utcToday = getDateKey(now, "UTC");
  const dateKeys = coverageDateKeys(utcToday);
  const from = dateKeys[0];
  const to = dateKeys[dateKeys.length - 1];

  const [games, scrambleCounts] = await Promise.all([
    getActiveGames(),
    countScramblesByDate(from, to),
  ]);
  const topics = await Promise.all(
    games.map(async (game) => {
      const [existing, unusedArticles] = await Promise.all([
        getExistingDateKeys(game.id, from, to),
        countPendingArticlesForGame(game.id),
      ]);
      return { slug: game.slug, name: game.name, unusedArticles, dateKeys: existing };
    }),
  );

  return { utcToday, dateKeys, scrambleCounts, topics: sortByTrouble(topics, utcToday) };
}
