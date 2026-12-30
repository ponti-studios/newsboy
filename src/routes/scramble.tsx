import { useEffect } from "react";
import {
  redirect,
  useLoaderData,
  useNavigate,
  useRevalidator,
  useSearchParams,
  type LoaderFunctionArgs,
} from "react-router";

import { PastPuzzleLink } from "../components/game/past-puzzle-link";
import { ScrambleBoard } from "../components/scramble/scramble-board";
import { useTimeZone } from "../hooks/use-timezone";
import { requirePastWordPuzzle } from "../lib/data/past-word-puzzle.server";
import { loadScrambleAccount } from "../lib/data/puzzle-progress.server";
import { getDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { loadScramblePuzzle, toPublicScramble } from "../lib/scramble/game.server";
import { firstUnsolved } from "../lib/scramble/local-scramble";
import { SCRAMBLES_PER_DAY } from "../lib/scramble/rules";
import { getGameUser } from "../server/auth";

export async function loader({ request, params }: LoaderFunctionArgs) {
  const timeZone = resolveTimeZone(request.headers.get("Cookie"));
  const todayKey = getDateKey(new Date(), timeZone);
  const dateKey = params.dateKey ?? todayKey;
  const asked = new URL(request.url).searchParams.get("n");
  const number = asked === null ? 1 : Number(asked);
  // A bare visit resumes; a number we don't have shouldn't pose as the first.
  if (!Number.isInteger(number) || number < 1 || number > SCRAMBLES_PER_DAY) {
    throw redirect(params.dateKey ? `/scramble/${params.dateKey}` : "/scramble");
  }
  if (dateKey !== todayKey) {
    await requirePastWordPuzzle(request, "scramble", dateKey, number, todayKey);
  }
  const puzzle = await loadScramblePuzzle(dateKey, number);
  const shown = toPublicScramble(dateKey, puzzle, number);
  const user = await getGameUser(request);
  // A board that can't be restored is still a board you can play.
  const account =
    user && puzzle.rowId !== null
      ? await loadScrambleAccount(user.id, puzzle.rowId, shown.id, puzzle).catch(() => null)
      : null;
  return { puzzle: shown, account, signedIn: user !== null, past: dateKey !== todayKey };
}

export default function ScrambleRoute() {
  const { puzzle, account, signedIn, past } = useLoaderData<typeof loader>();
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
    <>
      {past && (
        <PastPuzzleLink
          dateKey={puzzle.dateKey}
          place={`${puzzle.number} of ${SCRAMBLES_PER_DAY}`}
        />
      )}
      <ScrambleBoard
        key={`${puzzle.dateKey}:${puzzle.number}:${puzzle.id}`}
        puzzle={puzzle}
        account={account}
        signedIn={signedIn}
        isToday={!past}
        // Picks up the new streak and score in the header.
        onSolved={() => void revalidator.revalidate()}
      />
    </>
  );
}
