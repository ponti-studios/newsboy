import { BarChart3, History as HistoryIcon, LogIn, Menu, Newspaper, Settings } from "lucide-react";
import type { MouseEvent } from "react";
import { Link, useLocation } from "react-router";

import { BRAND_NAME } from "~/config/brand";
import { cn } from "~/lib/cn";
import { HowToPlaySheet } from "~/components/game/how-to-play-sheet";
import { GameList } from "~/components/layout/game-list";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "~/components/primitives";
import { PUNCHLINE_SLUG } from "~/lib/punchline/rules";
import { SCRAMBLE_SLUG } from "~/lib/scramble/rules";
import styles from "./mobile-menu.module.css";
import type { NavigationGame } from "./newsboy-navigation";
import { RankCard } from "./rank-card";
import { ScoreChip } from "./score-chip";
import type { PlayerScore } from "~/lib/player/score";

interface MobileMenuProps {
  games: NavigationGame[];
  currentSlug?: string;
  dateKey?: string;
  signedIn: boolean;
  canAccessAdmin: boolean;
  loginUrl: string;
  score?: PlayerScore | null;
}

/** Following a link leaves the menu; opening another sheet from it does not. */
function closeOnNavigate(event: MouseEvent<HTMLElement>) {
  if ((event.target as Element).closest("a")) event.currentTarget.closest("dialog")?.close();
}

/** The width of each page's content, inside its side padding, so the header lines up. */
function pageColumn(pathname: string) {
  const section = pathname.split("/")[1];
  // The header already pads 1rem a side; admin pads more from `sm` up.
  if (section === "admin") return "max-w-[78rem] sm:px-2 lg:px-4";
  return "max-w-[30rem]";
}

/**
 * The header: menu icon, logo and game name, with everything else in a drawer behind them.
 */
export function MobileMenu({
  games,
  currentSlug,
  dateKey,
  signedIn,
  canAccessAdmin,
  loginUrl,
  score,
}: MobileMenuProps) {
  const currentName = games.find((game) => game.slug === currentSlug)?.name;
  const column = pageColumn(useLocation().pathname);

  return (
    <div
      className={cn(styles.bar, "mx-auto flex w-full items-center justify-between gap-2", column)}
    >
      <Sheet>
        <SheetTrigger
          className={styles.trigger}
          aria-label={`Open ${BRAND_NAME} menu${currentName ? `, playing ${currentName}` : ""}`}
        >
          <Menu aria-hidden="true" className={styles.menuIcon} size={20} />
          <img className="h-6 w-auto" src="/newsboy-logo.png" alt="" />
          {currentName && <span className={styles.gameName}>{currentName}</span>}
        </SheetTrigger>
        <SheetContent className={styles.drawer}>
          {/* Opening focus lands at the top: no ring on a game, no scroll past the title. */}
          <div
            className={styles.top}
            tabIndex={-1}
            ref={(node) => node?.setAttribute("autofocus", "")}
          >
            <SheetHeader>
              <SheetTitle>{BRAND_NAME}</SheetTitle>
              {dateKey && (
                <time className={styles.date} dateTime={dateKey}>
                  {new Date(`${dateKey}T00:00:00`).toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </time>
              )}
            </SheetHeader>
            {score && <RankCard points={score.totalPoints} />}
          </div>
          <nav aria-label={`${BRAND_NAME} menu`} onClick={closeOnNavigate} className={styles.menu}>
            <GameList games={games} currentSlug={currentSlug} />
            <hr className={styles.rule} />
            {/* Punchline has no rules written yet, and the other games' would mislead. */}
            {currentSlug !== PUNCHLINE_SLUG && (
              <HowToPlaySheet
                isScramble={currentSlug === SCRAMBLE_SLUG}
                rowClassName={styles.row}
              />
            )}
            <Link to="/today" className={styles.row}>
              <Newspaper aria-hidden="true" size={20} />
              Today&apos;s Edition
            </Link>
            <Link to="/history" className={styles.row}>
              <HistoryIcon aria-hidden="true" size={20} />
              History
            </Link>
            <Link to="/stats" className={styles.row}>
              <BarChart3 aria-hidden="true" size={20} />
              Stats
            </Link>
            {canAccessAdmin && (
              <Link to="/admin" className={styles.row}>
                <Settings aria-hidden="true" size={20} />
                Admin
              </Link>
            )}
            {!signedIn && (
              <a href={loginUrl} className={styles.row}>
                <LogIn aria-hidden="true" size={20} />
                Sign in
              </a>
            )}
          </nav>
        </SheetContent>
      </Sheet>
      {score && <ScoreChip score={score} className={styles.score} />}
    </div>
  );
}
