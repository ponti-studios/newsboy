import { History as HistoryIcon, LogIn, Menu, Settings } from "lucide-react";
import type { MouseEvent } from "react";
import { Link } from "react-router";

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

  return (
    <div
      // Lines up with the board's column on a wide screen.
      className={cn(
        styles.bar,
        "mx-auto flex w-full max-w-[30rem] items-center justify-between gap-2",
      )}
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
          <nav
            aria-label={`${BRAND_NAME} menu`}
            onClick={closeOnNavigate}
            className={styles.menu}
            tabIndex={-1}
            // Opening the drawer would otherwise ring the first game, as if it were picked.
            ref={(node) => node?.setAttribute("autofocus", "")}
          >
            <GameList games={games} currentSlug={currentSlug} />
            <hr className={styles.rule} />
            {/* Punchline has no rules written yet, and the other games' would mislead. */}
            {currentSlug !== PUNCHLINE_SLUG && (
              <HowToPlaySheet
                isScramble={currentSlug === SCRAMBLE_SLUG}
                rowClassName={styles.row}
              />
            )}
            <Link to="/history" className={styles.row}>
              <HistoryIcon aria-hidden="true" size={20} />
              History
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
