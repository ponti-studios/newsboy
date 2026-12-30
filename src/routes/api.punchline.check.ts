import type { ActionFunctionArgs } from "react-router";
import { z } from "zod";

import { recordPunchlineSolve, recordPunchlineStart } from "../lib/data/player-score.server";
import { getDateKey, isRecentDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { isSolution, loadPunchline } from "../lib/punchline/game.server";
import { isPlayableDate } from "../lib/scramble/game.server";
import { getGameUser } from "../server/auth";

/** Without an answer it just says the first letter is down, which starts the clock. */
const payloadSchema = z.object({
  dateKey: z.string(),
  id: z.string().max(200),
  answer: z.string().max(200).optional(),
  changes: z.number().int().min(0).max(10_000).default(0),
});

export async function action({ request }: ActionFunctionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const parsed = payloadSchema.safeParse(await request.json().catch(() => null));
  const todayKey = getDateKey(new Date(), resolveTimeZone(request.headers.get("Cookie")));
  if (!parsed.success || !isPlayableDate(parsed.data.dateKey, todayKey)) {
    return Response.json({ error: "Invalid punchline payload" }, { status: 400 });
  }

  const { dateKey, id, answer, changes } = parsed.data;
  if (!isRecentDateKey(dateKey, todayKey) && !(await getGameUser(request))) {
    return Response.json({ error: "Sign in to play back issues" }, { status: 401 });
  }
  const puzzle = await loadPunchline(dateKey);
  if (puzzle.cipher !== id) {
    return Response.json({ error: "Puzzle changed" }, { status: 409 });
  }
  const correct = answer !== undefined && isSolution(puzzle, answer);
  if (answer === undefined || correct) {
    const user = await getGameUser(request);
    if (user && puzzle.rowId !== null) {
      // Losing a point of score is better than losing the win.
      await (
        correct
          ? recordPunchlineSolve(user.id, puzzle.rowId, changes)
          : recordPunchlineStart(user.id, puzzle.rowId)
      ).catch((error) => console.error("Couldn't record a Punchline attempt", error));
    }
  }
  return Response.json({ correct });
}
