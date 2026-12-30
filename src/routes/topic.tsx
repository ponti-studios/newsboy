import { redirect, useLoaderData, useRevalidator, type LoaderFunctionArgs } from "react-router";

import { GameBoard } from "../components/game";
import { useTimeZone } from "../hooks/use-timezone";
import { getGameBySlug } from "../lib/data/games.server";
import { loadPlayerStats } from "../lib/data/history.server";
import { loadActivePublicPuzzleWithAttempt } from "../lib/data/puzzle.server";
import { DEFAULT_GAME_SLUG, RETIRED_TOPIC_SLUGS } from "../lib/generation/catalog";
import { readTimeZoneCookie } from "../lib/puzzle/timezone";
import { getGameUser } from "../server/auth";

export async function loader({ request, params }: LoaderFunctionArgs) {
  const topic = params.topic!;
  // Old links and home-screen shortcuts to a retired game land on its successor.
  if (RETIRED_TOPIC_SLUGS.includes(topic)) throw redirect(`/${DEFAULT_GAME_SLUG}`);
  const game = await getGameBySlug(topic);
  if (!game || !game.active) {
    throw new Response("Unknown game", { status: 404 });
  }

  const timeZone = readTimeZoneCookie(request.headers.get("Cookie")) ?? "UTC";
  const user = await getGameUser(request);

  const [envelope, stats] = await Promise.all([
    loadActivePublicPuzzleWithAttempt(new Date(), timeZone, user, topic),
    user ? loadPlayerStats(user.id, timeZone) : Promise.resolve(null),
  ]);

  if (!envelope) {
    return { puzzle: null, gameSlug: topic, isSignedIn: user !== null, stats };
  }

  return { ...envelope, gameSlug: topic, isSignedIn: user !== null, stats };
}

export default function TodayRoute() {
  const data = useLoaderData<typeof loader>();
  const revalidator = useRevalidator();

  useTimeZone(revalidator.revalidate);

  if (!data.puzzle) {
    return (
      <div style={{ textAlign: "center", padding: "2rem" }}>
        <p style={{ fontSize: "0.75rem", opacity: 0.7 }}>No puzzle available right now.</p>
      </div>
    );
  }

  // Not the guess count: that would rebuild the board mid-reveal after every guess.
  const boardKey = `${data.gameSlug}:${data.puzzle.dateKey}`;

  return (
    <GameBoard
      key={boardKey}
      puzzle={data.puzzle}
      initialGuesses={data.attempt?.guesses ?? []}
      gameSlug={data.gameSlug}
      isSignedIn={data.isSignedIn}
      isToday
      serverStats={data.stats}
    />
  );
}
