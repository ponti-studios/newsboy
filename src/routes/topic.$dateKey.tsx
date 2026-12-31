import { useLoaderData, type LoaderFunctionArgs } from "react-router";

import { GameBoard } from "../components/game";
import { BackIssue } from "../components/pages/back-issue";
import { BRAND_NAME } from "../config/brand";
import { getGameBySlug } from "../lib/data/games.server";
import { loadPuzzleForSpecificDate } from "../lib/data/puzzle.server";
import { RETIRED_TOPIC_SLUGS } from "../lib/generation/catalog";
import { getDateKey, isDateKey, isRecentDateKey } from "../lib/puzzle/date";
import { getGameUser, loginUrl } from "../server/auth";

import { resolveTimeZone } from "../lib/puzzle/timezone";

export async function loader({ request, params }: LoaderFunctionArgs) {
  const topic = params.topic!;
  const dateKey = params.dateKey!;

  const game = await getGameBySlug(topic);
  if (!game || (!game.active && !RETIRED_TOPIC_SLUGS.includes(topic))) {
    throw new Response("Unknown game", { status: 404 });
  }
  if (!isDateKey(dateKey)) {
    throw new Response("Invalid puzzle date", { status: 400 });
  }

  const user = await getGameUser(request);
  const timeZone = resolveTimeZone(request.headers.get("Cookie"));
  const envelope = await loadPuzzleForSpecificDate(dateKey, user, topic);
  if (!envelope) {
    throw new Response(`No ${BRAND_NAME} puzzle found for that date`, { status: 404 });
  }

  // Signed out, you get today and yesterday, as with Hot Type and Punchline.
  const todayKey = getDateKey(new Date(), timeZone);
  const canPlayAsGuest = isRecentDateKey(dateKey, todayKey);

  return {
    ...envelope,
    signedIn: user !== null,
    canPlayAsGuest,
    loginUrl: loginUrl(request),
    gameSlug: topic,
    gameName: game.name,
  };
}

export default function DatedPuzzleRoute() {
  const { puzzle, attempt, signedIn, canPlayAsGuest, loginUrl, gameSlug, gameName } =
    useLoaderData<typeof loader>();
  if (!signedIn && !canPlayAsGuest) {
    return (
      <BackIssue
        topic={gameName}
        dateKey={puzzle.dateKey}
        loginUrl={loginUrl}
        todayUrl={`/${gameSlug}`}
      />
    );
  }

  return (
    <GameBoard
      puzzle={puzzle}
      initialGuesses={attempt?.guesses ?? []}
      gameSlug={gameSlug}
      isSignedIn={signedIn}
    />
  );
}
