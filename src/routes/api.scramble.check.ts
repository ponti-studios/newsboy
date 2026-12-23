import type { ActionFunctionArgs } from "react-router";
import { z } from "zod";

import { getDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { isPlayableDate, isScrambleSolved, isWordCorrect } from "../lib/scramble/game.server";

const answer = z.string().max(32);

const payloadSchema = z.union([
  z.object({ dateKey: z.string(), index: z.number().int().min(0).max(3), answer }),
  z.object({ dateKey: z.string(), words: z.array(answer).length(4), finalAnswer: answer }),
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

  const data = parsed.data;
  const correct =
    "index" in data
      ? isWordCorrect(data.dateKey, data.index, data.answer)
      : isScrambleSolved(data.dateKey, data.words, data.finalAnswer);

  return Response.json({ correct });
}
