import { useLoaderData, useRevalidator, type LoaderFunctionArgs } from "react-router";

import { PastPuzzleLink } from "../components/game/past-puzzle-link";
import { PunchlineBoard } from "../components/punchline/punchline-board";
import { useTimeZone } from "../hooks/use-timezone";
import { requirePastWordPuzzle } from "../lib/data/past-word-puzzle.server";
import { loadPunchlineAccount } from "../lib/data/puzzle-progress.server";
import { getDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { loadPunchline, toPublicPunchline } from "../lib/punchline/game.server";
import { getGameUser } from "../server/auth";

// The notepad's handwriting: only the capitals and the dash, so it's a tiny file.
export const links = () => [
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&display=swap&text=ABCDEFGHIJKLMNOPQRSTUVWXYZ%E2%80%94",
  },
];

export async function loader({ request, params }: LoaderFunctionArgs) {
  const timeZone = resolveTimeZone(request.headers.get("Cookie"));
  const todayKey = getDateKey(new Date(), timeZone);
  const dateKey = params.dateKey ?? todayKey;
  if (dateKey !== todayKey) {
    await requirePastWordPuzzle(request, "punchline", dateKey, 1, todayKey);
  }
  const puzzle = await loadPunchline(dateKey);
  const user = await getGameUser(request);
  // A board that can't be restored is still a board you can play.
  const account =
    user && puzzle.rowId !== null
      ? await loadPunchlineAccount(user.id, puzzle.rowId, puzzle).catch(() => null)
      : null;
  return {
    puzzle: toPublicPunchline(dateKey, puzzle),
    account,
    signedIn: user !== null,
    past: dateKey !== todayKey,
  };
}

export default function PunchlineRoute() {
  const { puzzle, account, signedIn, past } = useLoaderData<typeof loader>();
  const revalidator = useRevalidator();

  useTimeZone(revalidator.revalidate);

  return (
    <>
      {past && <PastPuzzleLink dateKey={puzzle.dateKey} />}
      <PunchlineBoard
        key={`${puzzle.dateKey}:${puzzle.id}`}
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
