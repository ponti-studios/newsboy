import { History as HistoryIcon, LogIn, Settings } from "lucide-react";
import type { MouseEvent } from "react";
import { Link } from "react-router";

import { BRAND_NAME } from "~/config/brand";
import { HowToPlaySheet } from "~/components/game/how-to-play-sheet";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "~/components/primitives";
import { SCRAMBLE_SLUG } from "~/lib/scramble/rules";
import styles from "./mobile-menu.module.css";
import type { NavigationGame } from "./newsboy-navigation";
import { TopicIcon } from "./topic-icon";

interface MobileMenuProps {
  games: NavigationGame[];
  currentSlug?: string;
  dateKey?: string;
  signedIn: boolean;
  canAccessAdmin: boolean;
  loginUrl: string;
}

/** Following a link leaves the menu; opening another sheet from it does not. */
function closeOnNavigate(event: MouseEvent<HTMLElement>) {
  if ((event.target as Element).closest("a")) event.currentTarget.closest("dialog")?.close();
}

/** The phone header: the logo alone, with everything else in a drawer behind it. */
export function MobileMenu({
  games,
  currentSlug,
  dateKey,
  signedIn,
  canAccessAdmin,
  loginUrl,
}: MobileMenuProps) {
  return (
    <div className="sm:hidden">
      <Sheet>
        <SheetTrigger className={styles.trigger} aria-label={`Open ${BRAND_NAME} menu`}>
          <img className="h-6 w-auto" src="/newsboy-logo.png" alt="" />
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
          <nav aria-label={`${BRAND_NAME} menu`} onClick={closeOnNavigate}>
            <p className={styles.heading}>Games</p>
            {games.map((game) => (
              <Link
                key={game.slug}
                to={`/${game.slug}`}
                className={styles.row}
                aria-current={currentSlug === game.slug ? "page" : undefined}
              >
                <TopicIcon slug={game.slug} className="size-6 shrink-0" />
                {game.name}
              </Link>
            ))}
            <hr className={styles.rule} />
            <HowToPlaySheet isScramble={currentSlug === SCRAMBLE_SLUG} rowClassName={styles.row} />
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
    </div>
  );
}
