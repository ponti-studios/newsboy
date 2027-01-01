/** Where a signed-in player should go next, found in one query. */
import { db, sql } from "~/lib/infrastructure/db";

import { DEFAULT_GAME_SLUG } from "../generation/catalog";
import { PUNCHLINE_SLUG } from "../punchline/rules";
import { SCRAMBLE_SLUG, SCRAMBLES_PER_DAY } from "../scramble/rules";

export interface NextGame {
  /** What to call it on a card already headed with the game's name. */
  label: string;
  to: string;
  dateKey: string;
}

/** The next puzzle in each game; a game with nothing left is absent. */
export type NextGames = Partial<Record<"scoop" | "scramble" | "punchline", NextGame>>;

type Row = {
  game: "scoop" | "scramble" | "punchline";
  date_key: string;
  number: number;
  slug: string | null;
  name: string | null;
};

/**
 * The newest unfinished puzzle of each game, so today's comes before any back
 * issue.
 *
 * Each game walks its own unique index backwards and stops at the first puzzle
 * the player hasn't finished, so the cost grows with what they've cleared, not
 * with the size of the archive.
 */
export async function loadNextGames(userId: string, todayKey: string): Promise<NextGames> {
  const rows = (await db.execute(sql`
    with candidates as (
      select 'scoop' as game, p.date_utc, 0 as number, t.slug, t.name
      from labs.games_topics t
      cross join lateral (
        select p.date_utc
        from labs.games_puzzles p
        where p.games_topic_id = t.id
          and p.date_utc <= ${todayKey}
          and not exists (
            select 1 from labs.games_attempts a
            where a.hominem_user_id = ${userId}
              and a.games_topic_id = t.id
              and a.date_utc = p.date_utc
              and a.status <> 'playing'
          )
        order by p.date_utc desc
        limit 1
      ) p
      where t.active

      union all

      -- Today's word puzzles can be played before anyone has saved them.
      select slot.game, ${todayKey}::date, slot.number, null, null
      from (
        select 'scramble' as game, n as number
        from generate_series(1, ${SCRAMBLES_PER_DAY}::int) n
        union all
        select 'punchline', 1
      ) slot
      left join labs.games_word_puzzles w
        on w.game = slot.game and w.date_utc = ${todayKey} and w.number = slot.number
      where not exists (
        select 1 from labs.games_puzzle_attempts a
        where a.user_id = ${userId} and a.puzzle_id = w.id and a.solved_at is not null
      )

      union all

      -- Older ones only exist if they were saved.
      select g.game, w.date_utc, w.number, null, null
      from (values ('scramble'), ('punchline')) g(game)
      cross join lateral (
        select w.date_utc, w.number
        from labs.games_word_puzzles w
        where w.game = g.game
          and w.date_utc < ${todayKey}
          and w.content is not null
          and not exists (
            select 1 from labs.games_puzzle_attempts a
            where a.user_id = ${userId} and a.puzzle_id = w.id and a.solved_at is not null
          )
        order by w.date_utc desc, w.number
        limit 1
      ) w
    )
    select distinct on (c.game)
      c.game, c.date_utc::text as date_key, c.number, c.slug, c.name
    from candidates c
    order by c.game, c.date_utc desc, c.slug <> ${DEFAULT_GAME_SLUG}, c.slug, c.number
  `)) as unknown as Row[];

  return Object.fromEntries(rows.map((row) => [row.game, toLink(row, todayKey)]));
}

function toLink({ game, date_key: dateKey, number, slug, name }: Row, todayKey: string): NextGame {
  const date = dateKey === todayKey ? "" : `/${dateKey}`;
  if (game === "scoop") return { label: name!, to: `/${slug}${date}`, dateKey };
  if (game === "punchline") return { label: "Punchline", to: `/${PUNCHLINE_SLUG}${date}`, dateKey };
  return { label: `#${number}`, to: `/${SCRAMBLE_SLUG}${date}?n=${number}`, dateKey };
}
