import {
  useLoaderData,
  useRevalidator,
  useSearchParams,
  type LoaderFunctionArgs,
} from "react-router";

import { HistoryPageView } from "../components/pages/history-page";
import { useTimeZone } from "../hooks/use-timezone";
import { loadHistoryCalendar } from "../lib/data/history-calendar.server";
import { getDateKey, isDateKey } from "../lib/puzzle/date";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { getGameUser, loginUrl } from "../server/auth";

export async function loader({ request }: LoaderFunctionArgs) {
  const user = await getGameUser(request);
  const todayKey = getDateKey(new Date(), resolveTimeZone(request.headers.get("Cookie")));
  const asked = new URL(request.url).searchParams.get("day") ?? "";
  const day = isDateKey(asked) && asked <= todayKey ? asked : todayKey;
  const calendar = await loadHistoryCalendar(user?.id ?? null, day.slice(0, 7), todayKey);

  return { calendar, day, signedIn: user !== null, loginUrl: loginUrl(request) };
}

export default function HistoryRoute() {
  const props = useLoaderData<typeof loader>();
  const revalidator = useRevalidator();
  const [, setSearchParams] = useSearchParams();

  useTimeZone(revalidator.revalidate);

  return (
    <HistoryPageView
      {...props}
      // Kept in the URL, so coming back from a puzzle lands on the same day.
      onDay={(day) => setSearchParams({ day }, { replace: true, preventScrollReset: true })}
    />
  );
}
