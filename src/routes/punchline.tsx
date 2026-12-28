import { useLoaderData, useRevalidator, type LoaderFunctionArgs } from "react-router";

import { PunchlineBoard } from "../components/punchline/punchline-board";
import { useTimeZone } from "../hooks/use-timezone";
import { getDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { toPublicPunchline } from "../lib/punchline/game.server";

export function loader({ request }: LoaderFunctionArgs) {
  const timeZone = resolveTimeZone(request.headers.get("Cookie"));
  return { puzzle: toPublicPunchline(getDateKey(new Date(), timeZone)) };
}

export default function PunchlineRoute() {
  const { puzzle } = useLoaderData<typeof loader>();
  const revalidator = useRevalidator();

  useTimeZone(revalidator.revalidate);

  return (
    <PunchlineBoard
      key={`${puzzle.dateKey}:${puzzle.id}`}
      puzzle={puzzle}
      // Picks up the new streak and score in the header.
      onSolved={() => void revalidator.revalidate()}
    />
  );
}
