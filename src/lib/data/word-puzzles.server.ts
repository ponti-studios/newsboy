/** Saved Hot Type and Punchline puzzles. */
import { and, db, eq, wordPuzzles } from "~/lib/infrastructure/db";

export type WordGame = "scramble" | "punchline";

export async function findWordPuzzle(game: WordGame, dateUtc: string, number = 1) {
  const [row] = await db
    .select()
    .from(wordPuzzles)
    .where(
      and(
        eq(wordPuzzles.game, game),
        eq(wordPuzzles.dateUtc, dateUtc),
        eq(wordPuzzles.number, number),
      ),
    )
    .limit(1);
  return row ?? null;
}

/**
 * The saved puzzle for a slot, saving `content` the first time it's served.
 * Whatever is already there wins, so what a player saw stays what's on record.
 */
export async function keepWordPuzzle(
  game: WordGame,
  dateUtc: string,
  number: number,
  content: object,
) {
  const value = content as Record<string, unknown>;
  const found = await findWordPuzzle(game, dateUtc, number);
  if (found?.content) return found;
  await db
    .insert(wordPuzzles)
    .values({ game, dateUtc, number, content: value })
    .onConflictDoNothing();
  const row = (await findWordPuzzle(game, dateUtc, number))!;
  if (row.content) return row;
  await db.update(wordPuzzles).set({ content: value }).where(eq(wordPuzzles.id, row.id));
  return { ...row, content: value };
}
