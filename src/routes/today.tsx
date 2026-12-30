import {
  useLoaderData,
  useRevalidator,
  useRouteLoaderData,
  type LoaderFunctionArgs,
} from "react-router";

import { EditionPageView } from "../components/pages/edition-page";
import { useTimeZone } from "../hooks/use-timezone";
import { getActiveGames } from "../lib/data/games.server";
import { loadHistoryCalendar } from "../lib/data/history-calendar.server";
import { loadActivePublicPuzzleWithAttempt } from "../lib/data/puzzle.server";
import type { EditionSource } from "../lib/player/edition";
import { getDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { getGameUser, loginUrl } from "../server/auth";
import type { loader as layoutLoader } from "./app-layout";

export async function loader({ request }: LoaderFunctionArgs) {
  const user = await getGameUser(request);
  const timeZone = resolveTimeZone(request.headers.get("Cookie"));
  const now = new Date();
  const todayKey = getDateKey(now, timeZone);
  const [games, calendar] = await Promise.all([
    getActiveGames(),
    loadHistoryCalendar(user?.id ?? null, todayKey.slice(0, 7), todayKey),
  ]);
  // Asked the same way the board asks, so a stand-in puzzle counts too.
  const scoops = await Promise.all(
    games.map(async ({ slug, name }) => {
      const envelope = await loadActivePublicPuzzleWithAttempt(now, timeZone, user, slug);
      if (!envelope) return null;
      const { puzzle, attempt } = envelope;
      return {
        slug,
        name,
        dateKey: puzzle.dateKey,
        status: !attempt ? "new" : attempt.status === "playing" ? "started" : attempt.status,
        guesses: attempt?.guesses.length ?? 0,
      } satisfies EditionSource["scoops"][number];
    }),
  );
  const today = calendar.days[todayKey];
  const source: EditionSource = {
    todayKey,
    scoops: scoops.filter((scoop) => scoop !== null),
    scramble: today?.scramble ?? {},
    punchline: today?.punchline ?? "new",
  };

  return { source, signedIn: user !== null, loginUrl: loginUrl(request) };
}

export default function TodaysEditionRoute() {
  const props = useLoaderData<typeof loader>();
  const layout = useRouteLoaderData<typeof layoutLoader>("routes/app-layout");
  const revalidator = useRevalidator();

  useTimeZone(revalidator.revalidate);

  return <EditionPageView {...props} streak={layout?.score?.streak ?? 0} />;
}
