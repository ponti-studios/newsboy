import { cn } from "cn";
import { Link, useLoaderData } from "react-router";

import { countShort } from "~/lib/admin/coverage";
import { loadAdminCoverage } from "~/lib/admin/coverage.server";
import { reapStaleGenerations } from "~/lib/admin/generate.server";
import { SCRAMBLE_NAME, SCRAMBLES_PER_DAY } from "~/lib/scramble/rules";

import { BRAND_NAME } from "~/config/brand";

export function meta() {
  return [{ title: `${BRAND_NAME} admin` }, { name: "robots", content: "noindex" }];
}

export async function loader() {
  await reapStaleGenerations();
  return loadAdminCoverage();
}

function dayLabel(dateKey: string, utcToday: string) {
  if (dateKey === utcToday) return "Today";
  return new Date(`${dateKey}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function Cell({ to, label, ok, text }: { to: string; label: string; ok: boolean; text: string }) {
  return (
    <td className="p-0.5 text-center">
      <Link
        to={to}
        aria-label={label}
        className={cn(
          "flex h-10 items-center justify-center rounded-md text-sm font-semibold tabular-nums",
          ok
            ? "bg-green-600/14 text-green-800 hover:bg-green-600/22 dark:text-green-400"
            : "bg-destructive/12 text-destructive hover:bg-destructive/20",
        )}
      >
        {text}
      </Link>
    </td>
  );
}

export default function GameAdminCoverage() {
  const { utcToday, dateKeys, scrambleCounts, topics } = useLoaderData<typeof loader>();
  const tomorrow = dateKeys[dateKeys.indexOf(utcToday) + 1];
  const shortToday = countShort(utcToday, topics, scrambleCounts);
  const shortTomorrow = countShort(tomorrow, topics, scrambleCounts);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <header>
        <h1
          className={cn(
            "text-3xl font-semibold tracking-tight sm:text-4xl",
            shortToday > 0 && "text-destructive",
          )}
        >
          {shortToday > 0 ? `${shortToday} missing today` : "Today's covered"}
        </h1>
        <p className="text-muted-foreground mt-1">
          {shortTomorrow > 0 ? `${shortTomorrow} missing tomorrow` : "Tomorrow's covered"} · UTC
        </p>
      </header>

      <table className="w-full table-fixed border-collapse">
        <thead>
          <tr className="border-b">
            <th scope="col" className="w-[34%] py-2 text-left">
              <span className="sr-only">Game</span>
            </th>
            {dateKeys.map((dateKey) => (
              <th
                key={dateKey}
                scope="col"
                className={cn(
                  "py-2 text-xs font-medium",
                  dateKey === utcToday ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {dayLabel(dateKey, utcToday)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="border-b">
            <th scope="row" className="py-1 pr-2 text-left text-sm font-semibold">
              <Link className="hover:underline" to="/admin/hot-type">
                {SCRAMBLE_NAME}
              </Link>
            </th>
            {dateKeys.map((dateKey) => {
              const total = scrambleCounts[dateKey] ?? 0;
              return (
                <Cell
                  key={dateKey}
                  to={`/admin/hot-type?date=${dateKey}`}
                  label={`${SCRAMBLE_NAME} ${dateKey}: ${total} of ${SCRAMBLES_PER_DAY}`}
                  ok={total >= SCRAMBLES_PER_DAY}
                  text={String(total)}
                />
              );
            })}
          </tr>
          {topics.map((topic) => (
            <tr key={topic.slug} className="border-b">
              <th scope="row" className="py-1 pr-2 text-left text-sm font-medium">
                <Link className="hover:underline" to={`/admin/topics/${topic.slug}`}>
                  {topic.name}
                </Link>
                <span className="text-muted-foreground block text-xs font-normal">
                  {topic.unusedArticles} unused
                </span>
              </th>
              {dateKeys.map((dateKey) => {
                const ok = topic.dateKeys.includes(dateKey);
                return (
                  <Cell
                    key={dateKey}
                    to={`/admin/topics/${topic.slug}/schedule/dates/${dateKey}`}
                    label={`${topic.name} ${dateKey}: ${ok ? "ready" : "missing"}`}
                    ok={ok}
                    text={ok ? "✓" : "–"}
                  />
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
