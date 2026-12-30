import type { ActionFunctionArgs } from "react-router";
import { z } from "zod";

import { recordScrambleGuess } from "../lib/data/player-score.server";
import { getDateKey, isRecentDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { SCRAMBLES_PER_DAY } from "../lib/scramble/rules";
import {
  isPlayableDate,
  isSamePuzzle,
  isScrambleSolved,
  isWordCorrect,
  loadScramblePuzzle,
} from "../lib/scramble/game.server";
import { getGameUser } from "../server/auth";

const answer = z.string().max(32);
const number = z.number().int().min(1).default(1);

const payloadSchema = z.union([
  z.object({
    dateKey: z.string(),
    number,
    id: z.string(),
    index: z.number().int().min(0).max(3),
    answer,
  }),
  z.object({
    dateKey: z.string(),
    number,
    id: z.string(),
    words: z.array(answer).length(4),
    finalAnswer: answer,
  }),
]);

export async function action({ request }: ActionFunctionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const parsed = payloadSchema.safeParse(await request.json().catch(() => null));
  const todayKey = getDateKey(new Date(), resolveTimeZone(request.headers.get("Cookie")));
  if (!parsed.success || !isPlayableDate(parsed.data.dateKey, todayKey)) {
    return Response.json({ error: "Invalid scramble payload" }, { status: 400 });
  }
  if (!isRecentDateKey(parsed.data.dateKey, todayKey) && !(await getGameUser(request))) {
    return Response.json({ error: "Sign in to play back issues" }, { status: 401 });
  }
  // A page left open from when there were more a day: 409 tells it to reload.
  if (parsed.data.number > SCRAMBLES_PER_DAY) {
    return Response.json({ error: "Scramble no longer offered" }, { status: 409 });
  }

  const data = parsed.data;
  const puzzle = await loadScramblePuzzle(data.dateKey, data.number);
  if (!isSamePuzzle(puzzle, data.id)) {
    return Response.json({ error: "Puzzle changed" }, { status: 409 });
  }
  if ("index" in data) {
    return Response.json({ correct: isWordCorrect(puzzle, data.index, data.answer) });
  }

  const correct = isScrambleSolved(puzzle, data.words, data.finalAnswer);
  const user = await getGameUser(request);
  if (user && puzzle.rowId !== null) {
    // Losing a point of score is better than losing the win.
    await recordScrambleGuess(user.id, puzzle.rowId, correct).catch((error) =>
      console.error("Couldn't record a Hot Type guess", error),
    );
  }
  return Response.json({ correct, ...(correct && puzzle.source ? { source: puzzle.source } : {}) });
}
