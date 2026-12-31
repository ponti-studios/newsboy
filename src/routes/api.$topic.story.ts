import type { ActionFunctionArgs } from "react-router";
import { z } from "zod";

import { revealFinishedGame } from "../lib/data/puzzle.server";
import { resolveTimeZone } from "../lib/puzzle/timezone";

const payloadSchema = z.object({
  dateKey: z.string().min(1).max(10),
  words: z
    .array(z.string().regex(/^[A-Z]{5}$/))
    .min(1)
    .max(6),
});

export async function action({ request, params }: ActionFunctionArgs) {
  const parsed = payloadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid payload" }, { status: 400 });

  const story = await revealFinishedGame(
    parsed.data.dateKey,
    parsed.data.words,
    resolveTimeZone(request.headers.get("Cookie")),
    params.topic!,
  );
  return story ? Response.json(story) : Response.json({ error: "No story" }, { status: 404 });
}
