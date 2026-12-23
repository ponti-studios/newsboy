import { useLoaderData, useRevalidator, type LoaderFunctionArgs } from "react-router";

import { ScrambleBoard } from "../components/scramble/scramble-board";
import { useTimeZone } from "../hooks/use-timezone";
import { getDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { loadScramblePuzzle, toPublicScramble } from "../lib/scramble/game.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const timeZone = resolveTimeZone(request.headers.get("Cookie"));
  const dateKey = getDateKey(new Date(), timeZone);
  return { puzzle: toPublicScramble(dateKey, await loadScramblePuzzle(dateKey)) };
}

export default function ScrambleRoute() {
  const { puzzle } = useLoaderData<typeof loader>();
  const revalidator = useRevalidator();

  useTimeZone(revalidator.revalidate);

  return <ScrambleBoard key={`${puzzle.dateKey}:${puzzle.id}`} puzzle={puzzle} />;
}
