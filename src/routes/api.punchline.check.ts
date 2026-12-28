import type { ActionFunctionArgs } from "react-router";
import { z } from "zod";

import { getDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { isSolution, puzzleFor, toPublicPunchline } from "../lib/punchline/game.server";
import { isPlayableDate } from "../lib/scramble/game.server";

const payloadSchema = z.object({
  dateKey: z.string(),
  id: z.string().max(200),
  answer: z.string().max(200),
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

  const { dateKey, id, answer } = parsed.data;
  if (toPublicPunchline(dateKey).id !== id) {
    return Response.json({ error: "Puzzle changed" }, { status: 409 });
  }
  return Response.json({ correct: isSolution(puzzleFor(dateKey), answer) });
}
