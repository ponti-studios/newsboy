import { redirect } from "react-router";

import { getGameUser, loginUrl } from "../../server/auth";
import { addDaysToDateKey, isDateKey } from "../puzzle/date";
import { findWordPuzzle, type WordGame } from "./word-puzzles.server";

/**
 * Guards an old Hot Type or Punchline. Only puzzles on record can be replayed,
 * so visiting a date never invents one, and anything before yesterday needs an
 * account, as in History.
 */
export async function requirePastWordPuzzle(
  request: Request,
  game: WordGame,
  dateKey: string,
  number: number,
  todayKey: string,
): Promise<void> {
  if (!isDateKey(dateKey) || dateKey > todayKey) {
    throw new Response("No puzzle for that date", { status: 404 });
  }
  if (dateKey < addDaysToDateKey(todayKey, -1)! && !(await getGameUser(request))) {
    throw redirect(loginUrl(request));
  }
  if (!(await findWordPuzzle(game, dateKey, number))) {
    throw redirect(`/history?day=${dateKey}`);
  }
}
