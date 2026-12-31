/** Today's Edition: the three games side by side, from the account and this device. */
import { loadLocalPunchline } from "../punchline/local-punchline";
import { PUNCHLINE_NAME, PUNCHLINE_SLUG } from "../punchline/rules";
import { deriveGameStatus } from "../puzzle/rules";
import { localScrambleStatus } from "../scramble/local-scramble";
import { SCRAMBLE_NAME, SCRAMBLE_SLUG, SCRAMBLES_PER_DAY } from "../scramble/rules";
import type { PlayStatus } from "./calendar";
import { loadLocalGame, STORAGE_PREFIX } from "./local-game";

/** What the server knows about today. */
export interface EditionSource {
  todayKey: string;
  scoops: { slug: string; name: string; dateKey: string; status: PlayStatus; guesses: number }[];
  scramble: Record<number, PlayStatus>;
  punchline: PlayStatus;
}

export interface EditionStory {
  game: "scoop" | "scramble" | "punchline";
  name: string;
  to: string;
  done: boolean;
  /** One line on how it went, or what's waiting. */
  result: string;
  /** The line this story adds to a share; empty until it's finished. */
  share: string;
}

export function punchlineChanges(dateKey: string): number | null {
  try {
    const raw = window.localStorage.getItem(`newsboy:punchline:${dateKey}`);
    const { id } = JSON.parse(raw ?? "null") as { id: string };
    const state = loadLocalPunchline(dateKey, id);
    return state.solved ? state.changes : null;
  } catch {
    return null;
  }
}

/** Fills in what only this device knows. Safe to call in the browser only. */
export function withLocalEdition(source: EditionSource, signedIn: boolean): EditionSource {
  const { todayKey } = source;
  return {
    todayKey,
    scoops: source.scoops.map((scoop) => {
      // A signed-in board shows the account's guesses, never ones left here signed out.
      if (signedIn) return scoop;
      const { guesses } = loadLocalGame(scoop.slug, scoop.dateKey);
      if (guesses.length === 0) return scoop;
      const status = deriveGameStatus(guesses);
      return {
        ...scoop,
        status: status === "playing" ? ("started" as const) : status,
        guesses: guesses.length,
      };
    }),
    scramble: Object.fromEntries(
      Array.from({ length: SCRAMBLES_PER_DAY }, (_, i) => {
        const saved = source.scramble[i + 1] ?? "new";
        const local = localScrambleStatus(todayKey, i + 1);
        return [i + 1, saved === "solved" ? saved : (local ?? saved)];
      }),
    ),
    punchline: punchlineChanges(todayKey) === null ? source.punchline : "solved",
  };
}

export function editionStories(
  { scoops, scramble, punchline }: EditionSource,
  changes: number | null = null,
): EditionStory[] {
  const finished =
    scoops.find((s) => s.status === "solved") ?? scoops.find((s) => s.status === "failed");
  const scoop = finished ?? scoops.find((s) => s.status === "started") ?? scoops[0];
  const score = finished
    ? finished.status === "solved"
      ? finished.guesses > 0
        ? `${finished.guesses}/6`
        : "solved"
      : "X/6"
    : "";
  const solved = Object.values(scramble).filter((status) => status === "solved").length;
  const cracked = punchline === "solved";

  return [
    ...(scoop
      ? [
          {
            game: "scoop" as const,
            name: "Scoop",
            to: `/${scoop.slug}`,
            done: Boolean(finished),
            result: finished
              ? `${scoop.name}: ${score}`
              : scoop.status === "started"
                ? `${scoop.name}: in progress`
                : "Guess the story",
            share: finished ? `📰 Scoop ${score}` : "",
          },
        ]
      : []),
    {
      game: "scramble",
      name: SCRAMBLE_NAME,
      to: `/${SCRAMBLE_SLUG}`,
      done: solved > 0,
      result: solved > 0 ? `${solved} of ${SCRAMBLES_PER_DAY} set` : "Set the letters",
      share: solved > 0 ? `🔠 ${SCRAMBLE_NAME} ${solved}/${SCRAMBLES_PER_DAY}` : "",
    },
    {
      game: "punchline",
      name: PUNCHLINE_NAME,
      to: `/${PUNCHLINE_SLUG}`,
      done: cracked,
      result: cracked ? "Cracked" : punchline === "started" ? "In progress" : "Crack the joke",
      share: cracked ? `😂 ${PUNCHLINE_NAME} cracked${changes === 0 ? ", clean ink" : ""}` : "",
    },
  ];
}

const scoopMarker = (todayKey: string) => `newsboy:scoop-done:${todayKey}`;

/** A signed-in Scoop isn't saved on the device, so leave a note that it's finished. */
export function markScoopDone(todayKey: string): void {
  try {
    window.localStorage.setItem(scoopMarker(todayKey), "1");
  } catch {
    // Storage denied: the nudge may offer Scoop again, which is harmless.
  }
}

/** What of today's this device hasn't finished, per game, for a signed-out player. */
export function unplayedToday(todayKey: string, scoopSlug: string) {
  const scramble = Array.from({ length: SCRAMBLES_PER_DAY }, (_, i) => i + 1).find(
    (n) => localScrambleStatus(todayKey, n) !== "solved",
  );
  return {
    scoop: scoopDoneToday(todayKey) ? undefined : { label: "today's", to: `/${scoopSlug}` },
    scramble: scramble
      ? { label: `#${scramble}`, to: `/${SCRAMBLE_SLUG}?n=${scramble}` }
      : undefined,
    punchline:
      punchlineChanges(todayKey) === null
        ? { label: "Punchline", to: `/${PUNCHLINE_SLUG}` }
        : undefined,
  };
}

function scoopDoneToday(todayKey: string): boolean {
  return (
    window.localStorage.getItem(scoopMarker(todayKey)) !== null ||
    Object.keys(window.localStorage).some((key) => {
      if (!key.startsWith(STORAGE_PREFIX) || !key.endsWith(`:${todayKey}`)) return false;
      const slug = key.slice(STORAGE_PREFIX.length, -todayKey.length - 1);
      const { guesses } = loadLocalGame(slug, todayKey);
      return guesses.length > 0 && deriveGameStatus(guesses) !== "playing";
    })
  );
}

/**
 * Where to send someone who just finished a game: the next one this device
 * hasn't, or null when the edition is complete.
 */
export function nextStory(
  current: EditionStory["game"],
  todayKey: string,
  scoopSlug: string,
): { name: string; to: string } | null {
  const scoopDone = scoopDoneToday(todayKey);
  const scrambleDone = Array.from({ length: SCRAMBLES_PER_DAY }, (_, i) => i + 1).some(
    (n) => localScrambleStatus(todayKey, n) === "solved",
  );
  const order = [
    { game: "scoop", name: "Scoop", to: `/${scoopSlug}`, done: scoopDone },
    { game: "scramble", name: SCRAMBLE_NAME, to: `/${SCRAMBLE_SLUG}`, done: scrambleDone },
    {
      game: "punchline",
      name: PUNCHLINE_NAME,
      to: `/${PUNCHLINE_SLUG}`,
      done: punchlineChanges(todayKey) !== null,
    },
  ] as const;
  const at = order.findIndex((story) => story.game === current);
  const next = [...order.slice(at + 1), ...order.slice(0, at)].find((story) => !story.done);
  return next ? { name: next.name, to: next.to } : null;
}
