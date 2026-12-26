import { EmptyState } from "@ponti-studios/ui/feedback";
import { Button } from "@ponti-studios/ui/primitives";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link, useLoaderData, type LoaderFunctionArgs } from "react-router";

import { formatUsd } from "~/lib/admin/format";
import { listScramblesForDate } from "~/lib/data/scramble.server";
import { addDaysToDateKey, getDateKey, isDateKey } from "~/lib/puzzle/date";
import { SCRAMBLE_NAME, SCRAMBLES_PER_DAY } from "~/lib/scramble/rules";

import { BRAND_NAME } from "~/config/brand";

export function meta() {
  return [{ title: `${BRAND_NAME} ${SCRAMBLE_NAME}` }, { name: "robots", content: "noindex" }];
}

export async function loader({ request }: LoaderFunctionArgs) {
  const dateKey = new URL(request.url).searchParams.get("date") ?? getDateKey(new Date(), "UTC");
  if (!isDateKey(dateKey)) throw Response.json({ error: "Invalid date" }, { status: 400 });
  const rows = (await listScramblesForDate(dateKey)).filter(
    (row) => row.number <= SCRAMBLES_PER_DAY,
  );
  return {
    dateKey,
    previous: addDaysToDateKey(dateKey, -1),
    next: addDaysToDateKey(dateKey, 1),
    costUsd: rows.reduce((sum, row) => sum + (row.costUsd ?? 0), 0),
    total: rows.length,
    // One entry per number, so a hole in the middle shows up where it is.
    puzzles: Array.from({ length: SCRAMBLES_PER_DAY }, (_, index) => {
      const row = rows.find((item) => item.number === index + 1);
      return {
        number: index + 1,
        puzzle: row
          ? {
              clue: row.clue,
              finalAnswer: row.finalAnswer,
              words: row.words.map((word) => word.answer),
              sourceUrl: row.sourceUrl,
              sourceTitle: row.sourceTitle,
            }
          : null,
      };
    }),
  };
}

export default function GameAdminHotType() {
  const { dateKey, previous, next, costUsd, total, puzzles } = useLoaderData<typeof loader>();

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
            {total} of {SCRAMBLES_PER_DAY}
          </h1>
          <p className="text-muted-foreground mt-1">
            {dateKey} · {formatUsd(costUsd)}
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="icon">
            <Link to={`?date=${previous}`} aria-label="Previous day">
              <ChevronLeft aria-hidden="true" className="size-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="icon">
            <Link to={`?date=${next}`} aria-label="Next day">
              <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          </Button>
        </div>
      </header>

      {total === 0 ? (
        <EmptyState title="Nothing made" description="Players get the built-in spares." />
      ) : (
        <ol className="divide-y border-y">
          {puzzles.map(({ number, puzzle }) => (
            <li key={number} className="flex gap-3 py-3">
              <span className="text-muted-foreground w-5 shrink-0 text-sm tabular-nums">
                {number}
              </span>
              {puzzle ? (
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="font-medium">{puzzle.clue}</p>
                  <p className="text-sm">
                    <strong>{puzzle.finalAnswer}</strong>
                    <span className="text-muted-foreground"> · {puzzle.words.join(", ")}</span>
                  </p>
                  <a
                    href={puzzle.sourceUrl}
                    className="text-primary text-sm underline-offset-4 hover:underline"
                  >
                    {puzzle.sourceTitle}
                  </a>
                </div>
              ) : (
                <p className="text-destructive text-sm">Missing · players get a spare</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
