import { useLoaderData, useRevalidator, type LoaderFunctionArgs } from "react-router";

import { ScrambleBoard } from "../components/scramble/scramble-board";
import { useTimeZone } from "../hooks/use-timezone";
import { getDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { toPublicScramble } from "../lib/scramble/game.server";

export function loader({ request }: LoaderFunctionArgs) {
  const timeZone = resolveTimeZone(request.headers.get("Cookie"));
  return { puzzle: toPublicScramble(getDateKey(new Date(), timeZone)) };
}

export default function ScrambleRoute() {
  const { puzzle } = useLoaderData<typeof loader>();
  const revalidator = useRevalidator();

  useTimeZone(revalidator.revalidate);

  return <ScrambleBoard key={puzzle.dateKey} puzzle={puzzle} />;
}
