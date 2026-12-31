import {
  useLoaderData,
  useRevalidator,
  useRouteLoaderData,
  type LoaderFunctionArgs,
} from "react-router";

import { StatsPageView } from "../components/pages/stats-page";
import { useTimeZone } from "../hooks/use-timezone";
import { loadPlayerStats } from "../lib/data/history.server";
import { resolveTimeZone } from "../lib/puzzle/timezone";
import { getGameUser, loginUrl } from "../server/auth";
import type { loader as layoutLoader } from "./app-layout";

export async function loader({ request }: LoaderFunctionArgs) {
  const user = await getGameUser(request);
  const stats = user
    ? await loadPlayerStats(user.id, resolveTimeZone(request.headers.get("Cookie")))
    : null;

  return { stats, signedIn: user !== null, loginUrl: loginUrl(request) };
}

export default function StatsRoute() {
  const props = useLoaderData<typeof loader>();
  const layout = useRouteLoaderData<typeof layoutLoader>("routes/app-layout");
  const revalidator = useRevalidator();

  useTimeZone(revalidator.revalidate);

  return <StatsPageView {...props} score={layout?.score ?? null} />;
}
