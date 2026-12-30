import {
  isRouteErrorResponse,
  Outlet,
  useLoaderData,
  useRevalidator,
  type LoaderFunctionArgs,
} from "react-router";

import { NewsboyNavigation } from "~/components/layout/newsboy-navigation";
import { ErrorPage } from "~/components/pages/error-page";
import { useClaimGuestGames } from "~/hooks/use-claim-guest-games";
import { useLocalScore } from "~/hooks/use-local-score";
import { canAccessGameAdmin } from "~/lib/admin/auth";
import { getActiveGames } from "~/lib/data/games.server";
import { loadPlayerScore } from "~/lib/data/player-score.server";
import { resolveTimeZone } from "~/lib/puzzle/timezone";
import { getGameUser, loginUrl } from "~/server/auth";

import type { Route } from "./+types/app-layout";

export async function loader({ request }: LoaderFunctionArgs) {
  const [user, games] = await Promise.all([
    getGameUser(request).catch(() => null),
    getActiveGames().catch(() => []),
  ]);

  const score = user
    ? await loadPlayerScore(user.id, resolveTimeZone(request.headers.get("Cookie"))).catch(
        () => null,
      )
    : null;

  return {
    score,
    games: games.map(({ slug, name }) => ({ slug, name })),
    signedIn: user !== null,
    canAccessAdmin: canAccessGameAdmin(user),
    loginUrl: loginUrl(request),
  };
}

export default function AppLayout() {
  const navigation = useLoaderData<typeof loader>();
  const localScore = useLocalScore(!navigation.signedIn);
  const revalidator = useRevalidator();
  useClaimGuestGames(navigation.signedIn, () => void revalidator.revalidate());

  return (
    <>
      <NewsboyNavigation {...navigation} score={navigation.score ?? localScore} />
      <Outlet />
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const navigation = useLoaderData<typeof loader>();
  const status = isRouteErrorResponse(error) ? error.status : 500;
  const message = isRouteErrorResponse(error)
    ? typeof error.data === "string"
      ? error.data
      : error.statusText
    : "An unexpected error occurred.";

  return (
    <>
      <NewsboyNavigation {...navigation} />
      <ErrorPage status={status} message={status === 404 ? undefined : message} />
    </>
  );
}
