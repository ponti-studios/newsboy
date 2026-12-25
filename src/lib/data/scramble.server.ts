import { and, asc, desc, eq, gte } from "drizzle-orm";

import { db } from "../infrastructure/db";
import { articles, gamesPuzzles, gamesTopics, scramblePuzzles } from "../infrastructure/db/schema";

export async function findScramble(dateKey: string, number: number) {
  const [row] = await db
    .select()
    .from(scramblePuzzles)
    .where(and(eq(scramblePuzzles.dateUtc, dateKey), eq(scramblePuzzles.number, number)))
    .limit(1);
  return row ?? null;
}

/** Every puzzle from `dateKey` on: what's already used, and what's already filled. */
export async function listScramblesSince(dateKey: string) {
  return db
    .select({
      dateUtc: scramblePuzzles.dateUtc,
      number: scramblePuzzles.number,
      finalAnswer: scramblePuzzles.finalAnswer,
      sourceUrl: scramblePuzzles.sourceUrl,
      sourceTitle: scramblePuzzles.sourceTitle,
    })
    .from(scramblePuzzles)
    .where(gte(scramblePuzzles.dateUtc, dateKey));
}

/** A published puzzle is never overwritten: players may already be solving it. */
export async function insertScramble(
  values: typeof scramblePuzzles.$inferInsert,
): Promise<boolean> {
  const rows = await db
    .insert(scramblePuzzles)
    .values(values)
    .onConflictDoNothing({ target: [scramblePuzzles.dateUtc, scramblePuzzles.number] })
    .returning({ id: scramblePuzzles.id });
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
