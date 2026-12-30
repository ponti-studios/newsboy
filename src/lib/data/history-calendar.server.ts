import { and, db, eq, gte, lte, min, puzzleAttempts, wordPuzzles } from "~/lib/infrastructure/db";

import type { CalendarDay, HistoryCalendar, PlayStatus } from "../player/calendar";
import { SCRAMBLES_PER_DAY } from "../scramble/rules";
import { listAttemptsForUserInRange } from "./attempts.server";
import { getGamesWithHistory } from "./games.server";
import {
  getEarliestPuzzleDateKeyAcrossTopics,
  getExistingPuzzlesAcrossTopics,
} from "./puzzles.server";

/** One month of every game, with the player's progress when they're signed in. */
export async function loadHistoryCalendar(
  userId: string | null,
  month: string,
  todayKey: string,
): Promise<HistoryCalendar> {
  // A retired topic publishes nothing new, but what you played in it stays yours.
  const games = await getGamesWithHistory();
  const gameIds = games.filter((game) => game.active).map((game) => game.id);
  const historyIds = games.map((game) => game.id);
  const slugById = new Map(games.map((game) => [game.id, game.slug]));

  const [year, monthNumber] = month.split("-").map(Number);
  const fromKey = `${month}-01`;
  const monthEnd = new Date(Date.UTC(year!, monthNumber!, 0)).toISOString().slice(0, 10);
  const toKey = monthEnd < todayKey ? monthEnd : todayKey;

  const [scoops, attempts, words, earliestScoop, earliestWord] = await Promise.all([
    getExistingPuzzlesAcrossTopics(gameIds, fromKey, toKey),
    userId ? listAttemptsForUserInRange(userId, historyIds, { fromKey, toKey }) : [],
    loadWordSlots(userId, fromKey, toKey),
    getEarliestPuzzleDateKeyAcrossTopics(historyIds),
    db.select({ dateKey: min(wordPuzzles.dateUtc) }).from(wordPuzzles),
  ]);

  const days: Record<string, CalendarDay> = {};
  const dayFor = (dateKey: string) =>
    (days[dateKey] ??= { scoop: {}, scramble: {}, punchline: null });

  for (const { gameId, dateUtc } of scoops) {
    dayFor(dateUtc).scoop[slugById.get(gameId)!] = "new";
  }
  for (const { attempt, topic } of attempts) {
    const day = dayFor(attempt.dateUtc);
    day.scoop[topic.slug] = attempt.status === "playing" ? "started" : attempt.status;
  }
  // Today's word games are always playable; they're saved the first time someone opens them.
  if (toKey === todayKey) {
    const today = dayFor(todayKey);
    for (let n = 1; n <= SCRAMBLES_PER_DAY; n++) today.scramble[n] = "new";
    today.punchline = "new";
  }
  for (const { game, dateKey, number, attemptId, solvedAt } of words) {
    const status: PlayStatus = solvedAt ? "solved" : attemptId ? "started" : "new";
    if (game === "punchline") dayFor(dateKey).punchline = status;
    else if (number <= SCRAMBLES_PER_DAY) dayFor(dateKey).scramble[number] = status;
  }

  const firstKey =
    [earliestScoop, earliestWord[0]?.dateKey].filter((key) => typeof key === "string").sort()[0] ??
    todayKey;

  return {
    month,
    todayKey,
    firstKey,
    topics: games.map(({ slug, name }) => ({ slug, name })),
    days,
  };
}

function loadWordSlots(userId: string | null, fromKey: string, toKey: string) {
  return db
    .select({
      game: wordPuzzles.game,
      dateKey: wordPuzzles.dateUtc,
      number: wordPuzzles.number,
      attemptId: puzzleAttempts.id,
      solvedAt: puzzleAttempts.solvedAt,
    })
    .from(wordPuzzles)
    .leftJoin(
      puzzleAttempts,
      // No signed-in player matches nobody's attempts.
      and(eq(puzzleAttempts.puzzleId, wordPuzzles.id), eq(puzzleAttempts.userId, userId ?? "")),
    )
    .where(and(gte(wordPuzzles.dateUtc, fromKey), lte(wordPuzzles.dateUtc, toKey)));
}
