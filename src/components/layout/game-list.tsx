import { Link } from "react-router";

import { SCRAMBLE_SLUG } from "~/lib/scramble/rules";
import styles from "./game-list.module.css";
import type { NavigationGame } from "./newsboy-navigation";
import { TopicIcon } from "./topic-icon";

/**
 * Two games, not a flat list: Hot Type stands alone, and the topics are
 * flavours of Scoop, the daily word game.
 */
export function GameList({
  games,
  currentSlug,
}: {
  games: NavigationGame[];
  currentSlug?: string;
}) {
  const scramble = games.find((game) => game.slug === SCRAMBLE_SLUG);
  const topics = games.filter((game) => game.slug !== SCRAMBLE_SLUG);
  const current = (slug: string) => (currentSlug === slug ? "page" : undefined);

  return (
    <div className={styles.games}>
      {scramble && (
        <Link
          to={`/${scramble.slug}`}
          className={`${styles.link} ${styles.feature}`}
          aria-current={current(scramble.slug)}
        >
          <TopicIcon slug={scramble.slug} className="size-8 shrink-0" />
          <span>
            <span className={styles.name}>{scramble.name}</span>
            <span className={styles.hint}>Unscramble the news</span>
          </span>
        </Link>
      )}
      {topics.length > 0 && (
        <section className={styles.daily} aria-label="Scoop">
          <p className={styles.dailyHeading}>
            <span className={`${styles.name} ${styles.logoName}`}>
              <img src="/topic-icons/scoop.svg" alt="" aria-hidden="true" className="size-7" />
              Scoop
            </span>
            <span className={styles.hint}>Pick a topic</span>
          </p>
          <div className={styles.topics}>
            {topics.map((topic) => (
              <Link
                key={topic.slug}
                to={`/${topic.slug}`}
                className={styles.link}
                aria-current={current(topic.slug)}
              >
                <TopicIcon slug={topic.slug} className="size-5 shrink-0" />
                {topic.name}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
