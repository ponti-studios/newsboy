import { useEffect } from "react";
import {
  redirect,
  useLoaderData,
  useNavigate,
  useRevalidator,
  useSearchParams,
  type LoaderFunctionArgs,
} from "react-router";

import { ScrambleBoard } from "../components/scramble/scramble-board";
import { useTimeZone } from "../hooks/use-timezone";
import { getDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { loadScramblePuzzle, toPublicScramble } from "../lib/scramble/game.server";
import { firstUnsolved } from "../lib/scramble/local-scramble";
import { SCRAMBLES_PER_DAY } from "../lib/scramble/rules";

export async function loader({ request }: LoaderFunctionArgs) {
  const timeZone = resolveTimeZone(request.headers.get("Cookie"));
  const dateKey = getDateKey(new Date(), timeZone);
  const asked = new URL(request.url).searchParams.get("n");
  const number = asked === null ? 1 : Number(asked);
  // A bare visit resumes; a number we don't have shouldn't pose as the first.
  if (!Number.isInteger(number) || number < 1 || number > SCRAMBLES_PER_DAY) {
    throw redirect("/scramble");
  }
  const puzzle = await loadScramblePuzzle(dateKey, number);
  return { puzzle: toPublicScramble(dateKey, puzzle, number) };
}

export default function ScrambleRoute() {
  const { puzzle } = useLoaderData<typeof loader>();
  const revalidator = useRevalidator();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  useTimeZone(revalidator.revalidate);

  // A bare visit picks up where this device left off.
  useEffect(() => {
    if (params.has("n")) return;
    const number = firstUnsolved(puzzle.dateKey, SCRAMBLES_PER_DAY);
    if (number > 1) void navigate(`?n=${number}`, { replace: true });
  }, [navigate, params, puzzle.dateKey]);

  return (
    <ScrambleBoard
      key={`${puzzle.dateKey}:${puzzle.number}:${puzzle.id}`}
      puzzle={puzzle}
      // Picks up the new streak and score in the header.
      onSolved={() => void revalidator.revalidate()}
    />
  );
}
