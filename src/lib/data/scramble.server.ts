import { and, eq, gte } from "drizzle-orm";

import { db } from "../infrastructure/db";
import { scramblePuzzles } from "../infrastructure/db/schema";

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
