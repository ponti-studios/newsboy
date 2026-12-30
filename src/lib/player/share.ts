import { BRAND_NAME } from "../../config/brand";
import { getTopicEmoji } from "../generation/catalog";
import type { GameGuess, LetterState } from "../puzzle/types";
import { PUNCHLINE_NAME } from "../punchline/rules";
import { SCRAMBLE_NAME } from "../scramble/rules";

function shareTiles(topicSlug: string | undefined): Record<LetterState, string> {
  return {
    absent: "⚪",
    present: "🟠",
    correct: getTopicEmoji(topicSlug),
  };
}

function formatShareDate(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function buildGameShareText(
  guesses: readonly GameGuess[],
  isSolved: boolean,
  topic?: string,
  topicSlug?: string,
  date = new Date(),
  origin = "https://newsboy.ponti.io",
): string {
  const tiles = shareTiles(topicSlug);
  const score = isSolved ? `${guesses.length}/6` : "X/6";
  const rows = guesses.map((guess) => guess.states.map((state) => tiles[state]).join(""));
  const topicLabel = topic ? ` · ${getTopicEmoji(topicSlug)} ${topic}` : "";
  const path = topicSlug ? `/${encodeURIComponent(topicSlug)}` : "/";
  const shareUrl = `${origin.replace(/\/$/, "")}${path}?src=share`;

  return [
    `${BRAND_NAME}${topicLabel} · ${formatShareDate(date)}`,
    score,
    "",
    ...rows,
    "",
    shareUrl,
  ].join("\n");
}

const shareDate = (dateKey: string) => formatShareDate(new Date(`${dateKey}T12:00:00Z`));
const shareLink = (origin: string, path: string) =>
  `${origin.replace(/\/$/, "")}${path}${path.includes("?") ? "&" : "?"}src=share`;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Spoiler-free: how clean the solve was, never a letter of it. */
export function buildScrambleShareText(
  { dateKey, number, misses }: { dateKey: string; number: number; misses: number },
  isToday: boolean,
  origin: string,
): string {
  return [
    `${BRAND_NAME} · ${SCRAMBLE_NAME} #${number} · ${shareDate(dateKey)}`,
    "🟨🟨🟨🟨 ⭐",
    misses === 0 ? "No misses" : count(misses, "miss", "misses"),
    "",
    // A back issue needs an account, so send friends to today's instead.
    shareLink(origin, isToday ? `/scramble?n=${number}` : "/scramble"),
  ].join("\n");
}

export function buildPunchlineShareText(
  { dateKey, changes }: { dateKey: string; changes: number },
  origin: string,
): string {
  return [
    `${BRAND_NAME} · ${PUNCHLINE_NAME} · ${shareDate(dateKey)}`,
    changes === 0
      ? "😂 Cracked it in clean ink"
      : `😂 Cracked it, ${count(changes, "change", "changes")}`,
    "",
    shareLink(origin, "/punchline"),
  ].join("\n");
}

export function buildEditionShareText(
  { dateKey, lines, streak }: { dateKey: string; lines: readonly string[]; streak: number },
  origin: string,
): string {
  return [
    `${BRAND_NAME} · Today's Edition · ${shareDate(dateKey)}`,
    "",
    ...lines,
    ...(streak > 0 ? [`🔥 ${count(streak, "day", "days")} in a row`] : []),
    "",
    shareLink(origin, "/today"),
  ].join("\n");
}
