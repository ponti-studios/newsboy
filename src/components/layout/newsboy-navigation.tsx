import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@ponti-studios/ui/overlays";
import { History as HistoryIcon, LogIn, LucideChevronDown, Menu as MenuIcon } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useMatches, useNavigate } from "react-router";

import { BRAND_NAME } from "~/config/brand";
import { HowToPlaySheet } from "~/components/game/how-to-play-sheet";
import { Button } from "~/components/primitives";
import { SCRAMBLE_NAME, SCRAMBLE_SLUG } from "~/lib/scramble/rules";
import { TopicIcon } from "./topic-icon";

const navActionClass =
  "border-navigation/18 bg-navigation/10 text-navigation hover:bg-navigation/18 inline-flex min-h-9 items-center gap-1 rounded-lg border px-2 py-1.5 text-xs leading-none font-medium whitespace-nowrap transition-colors sm:gap-2 sm:px-3 sm:text-sm";

export interface NavigationGame {
  slug: string;
  name: string;
}

export interface NewsboyNavigationProps {
  games: NavigationGame[];
  signedIn: boolean;
  canAccessAdmin: boolean;
  loginUrl: string;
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
}: NewsboyNavigationProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const matches = useMatches();
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const games = [...topicGames, { slug: SCRAMBLE_SLUG, name: SCRAMBLE_NAME }];
  const currentGame = getCurrentGame(location.pathname, games);
  const dateKey = matches.map(({ loaderData }) => puzzleDateKey(loaderData)).find(Boolean);
  const isHistory = location.pathname === "/history";
  const isAdmin = location.pathname === "/admin" || location.pathname.startsWith("/admin/");
  const hasSelectedGame = currentGame !== null;

  return (
    <header
      className="sticky top-0 z-50 bg-transparent px-4 pb-3"
      style={{ paddingTop: "var(--game-gutter-top)" }}
    >
      <nav
        aria-label={`${BRAND_NAME} navigation`}
        className="bg-surface-navigation text-navigation mx-auto flex min-h-14 w-full max-w-5xl items-center gap-1 rounded-full border border-navigation/10 px-2 py-2 shadow-lg sm:w-fit sm:gap-2 sm:px-3 sm:py-2.5"
      >
        <Link to="/" aria-label={`${BRAND_NAME} home`}>
          <img className="h-6 w-auto sm:h-8" src="/newsboy-logo.png" alt="" />
        </Link>

        {dateKey && (
          <time
            className="text-navigation-muted ml-auto shrink-0 text-[0.625rem] font-medium tabular-nums whitespace-nowrap sm:ml-0 sm:text-xs"
            dateTime={dateKey}
            aria-label={`Puzzle date ${dateKey}`}
            data-testid="game-date-key"
          >
            <span className="sm:hidden">
              {new Date(`${dateKey}T00:00:00`).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })}
            </span>
            <span className="hidden sm:inline">{dateKey}</span>
          </time>
        )}

        <div className="ml-auto flex items-center gap-2 border-l border-navigation/12 pl-2 sm:ml-auto">
          <HowToPlaySheet isScramble={currentGame?.slug === SCRAMBLE_SLUG} />
          <div className="hidden items-center gap-2 sm:flex">
            <Button asChild variant="ghost" size="icon">
              <Link
                to="/history"
                aria-current={isHistory ? "page" : undefined}
                aria-label="History"
                title="History"
              >
                <HistoryIcon aria-hidden="true" className="size-5" />
              </Link>
            </Button>
            {canAccessAdmin && (
              <Link
                to="/admin"
                aria-current={isAdmin ? "page" : undefined}
                className="text-navigation-muted hover:bg-navigation/12 hover:text-navigation aria-[current=page]:bg-navigation/12 aria-[current=page]:text-navigation rounded-lg px-3 py-2 text-sm font-medium transition-colors"
              >
                Admin
              </Link>
            )}
          </div>
        </div>

        {!signedIn && (
          <Button asChild variant="ghost" size="icon" className="hidden shrink-0 sm:inline-flex">
            <a href={loginUrl} aria-label="Sign in" title="Sign in">
              <LogIn aria-hidden="true" className="size-4" />
            </a>
          </Button>
        )}

        {games.length === 1 ? (
          <ul className="flex items-center gap-2">
            <li>
              <Link
                to={`/${games[0].slug}`}
                aria-current={currentGame?.slug === games[0].slug ? "page" : undefined}
                className="text-navigation-muted hover:bg-navigation/12 hover:text-navigation aria-[current=page]:bg-navigation/12 aria-[current=page]:text-navigation rounded-lg px-3 py-2 text-sm font-medium transition-colors"
              >
                Play
              </Link>
            </li>
          </ul>
        ) : games.length > 1 ? (
          <Popover open={isGameMenuOpen} onOpenChange={setIsGameMenuOpen}>
            <PopoverTrigger
              className={navActionClass}
              style={{ fontSize: "var(--text-sm)", lineHeight: 1 }}
              aria-label={hasSelectedGame ? `Current game: ${currentGame?.name}` : "Choose a game"}
            >
              {currentGame && <TopicIcon slug={currentGame.slug} className="size-5 shrink-0" />}
              <span>{currentGame?.name ?? "Games"}</span>
              <span aria-hidden="true">
                <LucideChevronDown className="size-4" />
              </span>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-2xs rounded-xl p-2" sideOffset={20}>
              <p className="text-muted-foreground m-0 px-2.5 pt-1.5 pb-1 text-[0.6875rem] font-extrabold tracking-[0.14em] uppercase">
                Games
              </p>
              <div className="grid gap-0.5">
                {games.map((game) => (
                  <button
                    key={game.slug}
                    type="button"
                    aria-current={currentGame?.slug === game.slug ? "page" : undefined}
                    onClick={() => {
                      setIsGameMenuOpen(false);
                      void navigate(`/${game.slug}`);
                    }}
                    className="text-foreground hover:bg-muted aria-[current=page]:bg-muted flex w-full items-center gap-2.5 rounded-lg bg-transparent p-2.5 text-left"
                  >
                    <TopicIcon slug={game.slug} className="size-6 shrink-0" />
                    <span>{game.name}</span>
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        ) : null}

        <div className="ml-1 sm:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger
              className="border-navigation/18 bg-navigation/10 text-navigation hover:bg-navigation/18 inline-flex size-11 items-center justify-center rounded-xl border"
              aria-label="Open navigation menu"
            >
              <MenuIcon aria-hidden="true" className="size-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="p-2">
              <DropdownMenuItem render={<Link to="/history" />}>History</DropdownMenuItem>
              {canAccessAdmin && (
                <DropdownMenuItem render={<Link to="/admin" />}>Admin</DropdownMenuItem>
              )}
              {!signedIn && (
                <DropdownMenuItem render={<a href={loginUrl} />}>Sign in</DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </nav>
    </header>
  );
}

function puzzleDateKey(data: unknown): string | undefined {
  if (typeof data !== "object" || data === null || !("puzzle" in data)) return;
  const puzzle = data.puzzle;
  if (typeof puzzle !== "object" || puzzle === null || !("dateKey" in puzzle)) return;
  return typeof puzzle.dateKey === "string" ? puzzle.dateKey : undefined;
}
