/** Where a signed-in player should go next, found in one query. */
import { db, sql } from "~/lib/infrastructure/db";

import { DEFAULT_GAME_SLUG } from "../generation/catalog";
import { PUNCHLINE_NAME, PUNCHLINE_SLUG } from "../punchline/rules";
import { SCRAMBLE_NAME, SCRAMBLE_SLUG, SCRAMBLES_PER_DAY } from "../scramble/rules";

export interface NextGame {
  name: string;
  to: string;
  dateKey: string;
}

type Row = {
  game: "scoop" | "scramble" | "punchline";
  date_key: string;
  number: number;
  slug: string | null;
  name: string | null;
};

/**
 * Newest first, so today's leftovers come before back issues, and on any day a
 * game not yet played comes before a second helping of one that has been.
 *
 * Each game walks its own unique index backwards and stops at the first puzzle
 * the player hasn't finished, so the cost grows with what they've cleared, not
 * with the size of the archive.
 */
export async function loadNextGame(userId: string, todayKey: string): Promise<NextGame | null> {
  const [row] = (await db.execute(sql`
    with candidates as (
      select 'scoop' as game, p.date_utc, 0 as number, t.slug, t.name, 0 as rank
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
      select slot.game, ${todayKey}::date, slot.number, null, null, slot.rank
      from (
        select 'scramble' as game, n as number, 1 as rank
        from generate_series(1, ${SCRAMBLES_PER_DAY}::int) n
        union all
        select 'punchline', 1, 2
      ) slot
      left join labs.games_word_puzzles w
        on w.game = slot.game and w.date_utc = ${todayKey} and w.number = slot.number
      where not exists (
        select 1 from labs.games_puzzle_attempts a
        where a.user_id = ${userId} and a.puzzle_id = w.id and a.solved_at is not null
      )

      union all

      -- Older ones only exist if they were saved.
      select g.game, w.date_utc, w.number, null, null, g.rank
      from (values ('scramble', 1), ('punchline', 2)) g(game, rank)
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
    select c.game, c.date_utc::text as date_key, c.number, c.slug, c.name
    from candidates c
    order by
      c.date_utc desc,
      -- Has this game already had a turn today?
      c.date_utc = ${todayKey} and case c.game
        when 'scoop' then exists (
          select 1 from labs.games_topics t
          join labs.games_attempts a
            on a.hominem_user_id = ${userId} and a.games_topic_id = t.id
          where a.date_utc = ${todayKey} and a.status <> 'playing'
        )
        when 'scramble' then exists (
          select 1 from labs.games_word_puzzles w
          join labs.games_puzzle_attempts a on a.user_id = ${userId} and a.puzzle_id = w.id
          where w.game = 'scramble' and w.date_utc = ${todayKey} and a.solved_at is not null
        )
        else false
      end,
      c.rank,
      c.slug <> ${DEFAULT_GAME_SLUG},
      c.slug,
      c.number
    limit 1
  `)) as unknown as Row[];

  if (!row) return null;
  const { game, date_key: dateKey, number } = row;
  const date = dateKey === todayKey ? "" : `/${dateKey}`;
  if (game === "scoop") return { name: `Scoop: ${row.name}`, to: `/${row.slug}${date}`, dateKey };
  if (game === "punchline") {
    return { name: PUNCHLINE_NAME, to: `/${PUNCHLINE_SLUG}${date}`, dateKey };
  }
  return {
    name: `${SCRAMBLE_NAME} #${number}`,
    to: `/${SCRAMBLE_SLUG}${date}?n=${number}`,
    dateKey,
  };
}
