import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import type { HistoryCalendar, PlayStatus } from "../../lib/player/calendar";
import { summarize } from "../../lib/player/calendar";
import { withLocalProgress } from "../../lib/player/local-calendar";
import { PUNCHLINE_NAME } from "../../lib/punchline/rules";
import { addDaysToDateKey } from "../../lib/puzzle/date";
import { SCRAMBLE_NAME } from "../../lib/scramble/rules";
import { Button } from "../primitives";
import { BackIssue } from "./back-issue";
import styles from "./history-page.module.css";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const STATUS_LABEL: Record<PlayStatus, string> = {
  new: "not played",
  started: "in progress",
  solved: "solved",
  failed: "out of guesses",
};

/** The order of the dots under each day. A game keeps its slot even when the others are missing. */
const DOT_ORDER = ["Scoop", SCRAMBLE_NAME, PUNCHLINE_NAME];

/** A fixed locale, so the server and the browser write the same words. */
const format = (dateKey: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${dateKey}T12:00:00Z`).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

export interface HistoryPageViewProps {
  calendar: HistoryCalendar;
  day: string;
  signedIn: boolean;
  loginUrl: string;
  onDay: (day: string) => void;
}

export function HistoryPageView({
  calendar: saved,
  day,
  signedIn,
  loginUrl,
  onDay,
}: HistoryPageViewProps) {
  const [calendar, setCalendar] = useState(saved);
  useEffect(() => setCalendar(withLocalProgress(saved, signedIn)), [saved, signedIn]);

  const { month, todayKey, firstKey, topics, days } = calendar;
  const firstOfMonth = `${month}-01`;
  const lead = (new Date(`${firstOfMonth}T00:00:00Z`).getUTCDay() + 6) % 7;
  const [year, monthNumber] = month.split("-").map(Number);
  const length = new Date(Date.UTC(year!, monthNumber!, 0)).getUTCDate();
  const dateKeys = Array.from({ length }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  const lastOfPrevious = addDaysToDateKey(firstOfMonth, -1)!;
  const firstOfNext = addDaysToDateKey(dateKeys.at(-1)!, 1)!;
  const endOfNext = addDaysToDateKey(firstOfNext, 27)!;

  const selected = days[day];
  const locked = !signedIn && day < addDaysToDateKey(todayKey, -1)!;

  return (
    <div className={styles.page}>
      <header className={styles.month}>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Previous month"
          disabled={lastOfPrevious < firstKey}
          onClick={() => onDay(lastOfPrevious)}
        >
          <ChevronLeft aria-hidden="true" size={20} />
        </Button>
        <h1 className={styles.title}>{format(firstOfMonth, { month: "long", year: "numeric" })}</h1>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next month"
          disabled={firstOfNext > todayKey}
          onClick={() => onDay(endOfNext < todayKey ? endOfNext : todayKey)}
        >
          <ChevronRight aria-hidden="true" size={20} />
        </Button>
      </header>

      <div className={styles.calendar}>
        {WEEKDAYS.map((name) => (
          <abbr key={name} title={name} className={styles.weekday}>
            {name[0]}
          </abbr>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={i} />
        ))}
        {dateKeys.map((dateKey) => {
          const entry = days[dateKey];
          const dots = entry
            ? [
                summarize(Object.values(entry.scoop)),
                summarize(Object.values(entry.scramble)),
                summarize(entry.punchline ? [entry.punchline] : []),
              ]
            : [];
          return (
            <button
              key={dateKey}
              type="button"
              className={styles.day}
              disabled={!entry}
              aria-pressed={dateKey === day}
              aria-label={format(dateKey, { month: "long", day: "numeric" })}
              onClick={() => onDay(dateKey)}
            >
              {Number(dateKey.slice(-2))}
              <span className={styles.dots}>
                {dots.map((dot, i) => (
                  <i key={i} className={styles.dot} data-state={dot} />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <DotKey />

      <h2 className={styles.dayTitle}>
        {day === todayKey
          ? "Today"
          : format(day, { weekday: "long", month: "long", day: "numeric" })}
      </h2>

      {!selected ? (
        <p className={styles.empty}>No puzzles</p>
      ) : locked ? (
        // Keyed by day, so the stamp lands again on each one.
        <BackIssue key={day} topic="Archive" dateKey={day} loginUrl={loginUrl} compact />
      ) : (
        <div className={styles.games}>
          <Game name="Scoop" statuses={Object.values(selected.scoop)}>
            {topics.map(({ slug, name }) =>
              selected.scoop[slug] ? (
                <Chip
                  key={slug}
                  to={`/${slug}/${day}`}
                  status={selected.scoop[slug]}
                  label={name}
                  name={name}
                />
              ) : null,
            )}
          </Game>
          <Game name={SCRAMBLE_NAME} statuses={Object.values(selected.scramble)} numbered>
            {Object.entries(selected.scramble).map(([number, status]) => (
              <Chip
                key={number}
                to={`/scramble/${day}?n=${number}`}
                status={status}
                label={number}
                name={`${SCRAMBLE_NAME} ${number}`}
              />
            ))}
          </Game>
          {selected.punchline && (
            <Game name={PUNCHLINE_NAME} statuses={[selected.punchline]}>
              <Chip
                to={`/punchline/${day}`}
                status={selected.punchline}
                label={
                  { new: "Play", started: "Resume", solved: "Solved", failed: "See" }[
                    selected.punchline
                  ]
                }
                name={PUNCHLINE_NAME}
              />
            </Game>
          )}
        </div>
      )}
    </div>
  );
}

/** Says which dot is which game, and what its colour means. */
function DotKey() {
  return (
    <div className={styles.key}>
      <ul>
        {DOT_ORDER.map((name, slot) => (
          <li key={name}>
            <span className={styles.dots} aria-hidden="true">
              {DOT_ORDER.map((other, i) => (
                <i key={other} className={styles.dot} data-state={i === slot ? "slot" : "new"} />
              ))}
            </span>
            {name}
          </li>
        ))}
      </ul>
      <ul>
        {[
          ["new", "Not played"],
          ["started", "Started"],
          ["done", "Finished"],
        ].map(([state, label]) => (
          <li key={state}>
            <i className={styles.dot} data-state={state} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Game({
  name,
  statuses,
  numbered = false,
  children,
}: {
  name: string;
  statuses: readonly PlayStatus[];
  numbered?: boolean;
  children: React.ReactNode;
}) {
  if (statuses.length === 0) return null;
  const solved = statuses.filter((status) => status === "solved").length;
  return (
    <section className={styles.game} aria-label={name}>
      <div className={styles.gameHead}>
        <h3 className={styles.gameName}>{name}</h3>
        {statuses.length > 1 && (
          <span className={styles.count}>
            {solved}/{statuses.length}
          </span>
        )}
      </div>
      <div className={numbered ? styles.numbers : styles.chips}>{children}</div>
    </section>
  );
}

function Chip({
  to,
  status,
  label,
  name,
}: {
  to: string;
  status: PlayStatus;
  label: string;
  name: string;
}) {
  return (
    <Link
      to={to}
      className={styles.chip}
      data-state={status}
      aria-label={`${name}, ${STATUS_LABEL[status]}`}
    >
      {label}
    </Link>
  );
}
