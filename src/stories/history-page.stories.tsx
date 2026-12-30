import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";

import { HistoryPageView } from "../components/pages/history-page";
import type { HistoryCalendar } from "../lib/player/calendar";

const meta = { title: "Pages/History", parameters: { layout: "fullscreen" } } satisfies Meta;
export default meta;
type Story = StoryObj;

const day = {
  scoop: { business: "solved", health: "started", politics: "failed", science: "new" },
  scramble: { 1: "solved", 2: "solved", 3: "started", 4: "new" },
  punchline: "new",
} as const;

const calendar: HistoryCalendar = {
  month: "2026-12",
  todayKey: "2026-12-29",
  firstKey: "2026-11-01",
  topics: [
    { slug: "business", name: "Business" },
    { slug: "health", name: "Health" },
    { slug: "politics", name: "Politics" },
    { slug: "science", name: "Science" },
  ],
  days: { "2026-12-28": day, "2026-12-29": day },
};

const view = (signedIn: boolean, date: string) => (
  <HistoryPageView
    calendar={calendar}
    day={date}
    signedIn={signedIn}
    loginUrl="#sign-in"
    onDay={fn()}
  />
);

export const SignedIn: Story = { render: () => view(true, "2026-12-29") };
export const SignedOutOldDay: Story = { render: () => view(false, "2026-12-20") };
