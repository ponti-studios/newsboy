import { and, desc, eq, gte } from "drizzle-orm";

import { db } from "../infrastructure/db";
import { articles, scramblePuzzles } from "../infrastructure/db/schema";

export async function findScrambleByDate(dateKey: string) {
  const [row] = await db
    .select({ puzzle: scramblePuzzles, url: articles.url, title: articles.title })
    .from(scramblePuzzles)
    .innerJoin(articles, eq(scramblePuzzles.articleId, articles.id))
    .where(and(eq(scramblePuzzles.dateUtc, dateKey)))
    .limit(1);
  return row ?? null;
}

export async function listScrambleAnswersSince(dateKey: string): Promise<string[]> {
  const rows = await db
    .select({ answer: scramblePuzzles.finalAnswer })
    .from(scramblePuzzles)
    .where(gte(scramblePuzzles.dateUtc, dateKey))
    .orderBy(desc(scramblePuzzles.dateUtc));
  return rows.map((row) => row.answer);
}

/** A published date is never overwritten: players may already be solving it. */
export async function insertScramble(
  values: typeof scramblePuzzles.$inferInsert,
): Promise<boolean> {
  const rows = await db
    .insert(scramblePuzzles)
    .values(values)
    .onConflictDoNothing({ target: scramblePuzzles.dateUtc })
    .returning({ id: scramblePuzzles.id });
  return rows.length > 0;
}
