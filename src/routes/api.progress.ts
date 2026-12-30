import type { ActionFunctionArgs } from "react-router";
import { z } from "zod";

import { saveProgress } from "../lib/data/puzzle-progress.server";
import { findWordPuzzle } from "../lib/data/word-puzzles.server";
import { punchlineProgress, scrambleProgress } from "../lib/player/progress";
import { getDateKey, isDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { getGameUser } from "../server/auth";

const slot = { dateKey: z.string(), number: z.number().int().min(1).default(1) };

const payloadSchema = z.discriminatedUnion("game", [
  z.object({ game: z.literal("scramble"), ...slot, progress: scrambleProgress }),
  z.object({ game: z.literal("punchline"), ...slot, progress: punchlineProgress }),
]);

export async function action({ request }: ActionFunctionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }
  const parsed = payloadSchema.safeParse(await request.json().catch(() => null));
  const todayKey = getDateKey(new Date(), resolveTimeZone(request.headers.get("Cookie")));
  if (!parsed.success || !isDateKey(parsed.data.dateKey) || parsed.data.dateKey > todayKey) {
    return Response.json({ error: "Invalid progress payload" }, { status: 400 });
  }
  const user = await getGameUser(request);
  if (!user) return Response.json({ error: "Sign in to save" }, { status: 401 });

  const { game, dateKey, number, progress } = parsed.data;
  const puzzle = await findWordPuzzle(game, dateKey, number);
  if (!puzzle) return Response.json({ error: "No such puzzle" }, { status: 404 });

  await saveProgress(user.id, puzzle.id, game, progress);
  return Response.json({ saved: true });
}
