import { ChevronLeft } from "lucide-react";
import { Link } from "react-router";

/** Says an old puzzle is old, and goes back to its day in History. */
export function PastPuzzleLink({ dateKey, place }: { dateKey: string; place?: string }) {
  // A fixed locale, so the server and the browser write the same words.
  const date = new Date(`${dateKey}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  return (
    <Link
      to={`/history?day=${dateKey}`}
      className="mx-auto inline-flex min-h-8 items-center gap-1 text-sm text-[color:var(--text-secondary)] no-underline"
    >
      <ChevronLeft aria-hidden="true" size={16} />
      {date}
      {place && ` · ${place}`}
    </Link>
  );
}
