import { useLoaderData, useRevalidator, type LoaderFunctionArgs } from "react-router";

import { PunchlineBoard } from "../components/punchline/punchline-board";
import { useTimeZone } from "../hooks/use-timezone";
import { getDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { loadPunchline, toPublicPunchline } from "../lib/punchline/game.server";

// The notepad's handwriting: only the capitals and the dash, so it's a tiny file.
export const links = () => [
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&display=swap&text=ABCDEFGHIJKLMNOPQRSTUVWXYZ%E2%80%94",
  },
];

export async function loader({ request }: LoaderFunctionArgs) {
  const timeZone = resolveTimeZone(request.headers.get("Cookie"));
  const dateKey = getDateKey(new Date(), timeZone);
  return { puzzle: toPublicPunchline(dateKey, await loadPunchline(dateKey)) };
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
