import type { ActionFunctionArgs } from "react-router";
import { z } from "zod";

import { claimGuestGames } from "../lib/data/claim.server";
import { CLAIM_BATCH, claimSchema } from "../lib/player/claim";
import { getDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { getGameUser } from "../server/auth";

const payloadSchema = z.object({ claims: z.array(claimSchema).min(1).max(CLAIM_BATCH) });

export async function action({ request }: ActionFunctionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }
  const parsed = payloadSchema.safeParse(await request.json().catch(() => null));
  const todayKey = getDateKey(new Date(), resolveTimeZone(request.headers.get("Cookie")));
  if (!parsed.success || parsed.data.claims.some((claim) => claim.dateKey > todayKey)) {
    return Response.json({ error: "Invalid claim payload" }, { status: 400 });
  }
  const user = await getGameUser(request);
  if (!user) return Response.json({ error: "Sign in to save" }, { status: 401 });

  return Response.json({ added: await claimGuestGames(user.id, parsed.data.claims) });
}
