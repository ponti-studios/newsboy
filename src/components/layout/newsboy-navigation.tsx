import { useLocation, useMatches } from "react-router";

import type { PlayerScore } from "~/lib/player/score";
import { PUNCHLINE_NAME, PUNCHLINE_SLUG } from "~/lib/punchline/rules";
import { SCRAMBLE_NAME, SCRAMBLE_SLUG } from "~/lib/scramble/rules";
import { MobileMenu } from "./mobile-menu";

export interface NavigationGame {
  slug: string;
  name: string;
}

export interface NewsboyNavigationProps {
  games: NavigationGame[];
  signedIn: boolean;
  canAccessAdmin: boolean;
  loginUrl: string;
  /** Signed-in players only. */
  score?: PlayerScore | null;
}

export function getCurrentGame(pathname: string, games: readonly NavigationGame[]) {
  const firstSegment = pathname.split("/").filter(Boolean)[0];
  return games.find((game) => game.slug === firstSegment) ?? null;
}

export function NewsboyNavigation({
  games: topicGames,
  signedIn,
  canAccessAdmin,
  loginUrl,
  score,
}: NewsboyNavigationProps) {
  const location = useLocation();
  const matches = useMatches();
  const games = [
    { slug: SCRAMBLE_SLUG, name: SCRAMBLE_NAME },
    { slug: PUNCHLINE_SLUG, name: PUNCHLINE_NAME },
    ...topicGames,
  ];
  const currentGame = getCurrentGame(location.pathname, games);
  const dateKey = matches.map(({ loaderData }) => puzzleDateKey(loaderData)).find(Boolean);

  return (
    <header
      className="sticky top-0 z-50 bg-transparent px-4 pb-3"
      style={{ paddingTop: "var(--game-gutter-top)" }}
    >
      <MobileMenu
        games={games}
        currentSlug={currentGame?.slug}
        dateKey={dateKey}
        signedIn={signedIn}
        canAccessAdmin={canAccessAdmin}
        loginUrl={loginUrl}
        score={score}
      />
    </header>
  );
}

function puzzleDateKey(data: unknown): string | undefined {
  if (typeof data !== "object" || data === null || !("puzzle" in data)) return;
  const puzzle = data.puzzle;
  if (typeof puzzle !== "object" || puzzle === null || !("dateKey" in puzzle)) return;
  return typeof puzzle.dateKey === "string" ? puzzle.dateKey : undefined;
}
