import { and, asc, count, desc, eq, gte, isNotNull, isNull, lte, or, sql } from "drizzle-orm";

import { db } from "../infrastructure/db";
import {
  articles,
  gamesPuzzles,
  gamesTopics,
  puzzleAttempts,
  wordPuzzles,
} from "../infrastructure/db/schema";
import { SCRAMBLES_PER_DAY } from "../scramble/rules";
import type { ScramblePuzzle } from "../scramble/types";

const isScramble = eq(wordPuzzles.game, "scramble");
/** Written by a model. A saved backup doesn't count until someone has played it. */
const isGenerated = isNotNull(wordPuzzles.model);
const played = sql`exists (select 1 from ${puzzleAttempts} where ${puzzleAttempts.puzzleId} = ${wordPuzzles.id})`;

function toRow(row: typeof wordPuzzles.$inferSelect) {
  const content = row.content as Partial<ScramblePuzzle> | null;
  return {
    dateUtc: row.dateUtc,
    number: row.number,
    costUsd: row.costUsd,
    clue: content?.clue ?? "",
    finalAnswer: content?.finalAnswer ?? "",
    words: content?.words ?? [],
    sourceUrl: content?.source?.url ?? "",
    sourceTitle: content?.source?.title ?? "",
  };
}

/** How many of each date's numbers are filled, for dates that have any. */
export async function countScramblesByDate(fromKey: string, toKey: string) {
  const rows = await db
    .select({ dateUtc: wordPuzzles.dateUtc, total: count() })
    .from(wordPuzzles)
    .where(
      and(
        isScramble,
        isGenerated,
        gte(wordPuzzles.dateUtc, fromKey),
        lte(wordPuzzles.dateUtc, toKey),
        lte(wordPuzzles.number, SCRAMBLES_PER_DAY),
      ),
    )
    .groupBy(wordPuzzles.dateUtc);
  return Object.fromEntries(rows.map((row) => [row.dateUtc, row.total]));
}

export async function listScramblesForDate(dateKey: string) {
  const rows = await db
    .select()
    .from(wordPuzzles)
    .where(and(isScramble, isGenerated, eq(wordPuzzles.dateUtc, dateKey)))
    .orderBy(asc(wordPuzzles.number));
  return rows.map(toRow);
}

/** Every puzzle from `dateKey` on: what's already used, and what's already filled. */
export async function listScramblesSince(dateKey: string) {
  const rows = await db
    .select()
    .from(wordPuzzles)
    .where(and(isScramble, or(isGenerated, played), gte(wordPuzzles.dateUtc, dateKey)));
  return rows.map(toRow);
}

/** A published puzzle is never overwritten: only a backup nobody has played gives way. */
export async function insertScramble({
  dateUtc,
  number,
  model,
  costUsd,
  puzzle,
}: {
  dateUtc: string;
  number: number;
  model: string;
  costUsd?: number | null;
  puzzle: ScramblePuzzle;
}): Promise<boolean> {
  const content = puzzle as unknown as Record<string, unknown>;
  const rows = await db
    .insert(wordPuzzles)
    .values({ game: "scramble", dateUtc, number, model, costUsd, content })
    .onConflictDoUpdate({
      target: [wordPuzzles.game, wordPuzzles.dateUtc, wordPuzzles.number],
      set: { model, costUsd, content },
      setWhere: and(isNull(wordPuzzles.model), sql`not ${played}`),
    })
    .returning({ id: wordPuzzles.id });
  return rows.length > 0;
}

/** The date's Daily Word puzzles with the articles they came from, in topic order. */
export async function listDailyWords(dateKey: string) {
  return db
    .select({
      answer: gamesPuzzles.normalizedAnswer,
      topicId: gamesTopics.id,
      feedUrl: gamesTopics.feedUrl,
      url: articles.url,
      title: articles.title,
      description: articles.description,
    })
    .from(gamesPuzzles)
    .innerJoin(articles, eq(gamesPuzzles.articleId, articles.id))
    .innerJoin(gamesTopics, eq(gamesPuzzles.gamesTopicId, gamesTopics.id))
    .where(eq(gamesPuzzles.dateUtc, dateKey))
    .orderBy(asc(gamesTopics.id));
}

/** A topic's newest unused articles published since `cutoff`. */
export async function listRecentStories(gamesTopicId: number, cutoff: Date) {
  return db
    .select({ url: articles.url, title: articles.title, description: articles.description })
    .from(articles)
    .where(
      and(
        eq(articles.gamesTopicId, gamesTopicId),
        eq(articles.status, "pending"),
        gte(articles.publishedAt, cutoff),
      ),
    )
    .orderBy(desc(articles.publishedAt))
    .limit(8);
}
