/** The games a player finished signed out, packaged up to move into their account. */
import { z } from "zod";

import { isDateKey } from "../puzzle/date";
import { loadLocalGame, STORAGE_PREFIX } from "./local-game";

/** Marks a device save as already handled, so it can't land in a second account. */
const CLAIMED_PREFIX = "newsboy:claimed:";
export const CLAIM_BATCH = 100;

const key = z.string().max(100);
const dateKey = z.string().refine(isDateKey);
const time = z.number().int().positive().optional();
const count = z.number().int().min(0).max(10_000).default(0);
const word = z.string().max(32);

export const claimSchema = z.discriminatedUnion("game", [
  z.object({
    game: z.literal("scoop"),
    key,
    dateKey,
    slug: z.string().max(64),
    words: z
      .array(z.string().regex(/^[A-Z]{5}$/))
      .min(1)
      .max(6),
    solvedAt: time,
  }),
  z.object({
    game: z.literal("scramble"),
    key,
    dateKey,
    number: z.number().int().min(1).max(10),
    words: z.array(word).max(8),
    finalAnswer: word,
    misses: count,
    solvedAt: time,
  }),
  z.object({
    game: z.literal("punchline"),
    key,
    dateKey,
    guesses: z.record(z.string().max(1), z.string().max(1)),
    changes: count,
    startedAt: time,
    solvedAt: time,
  }),
]);

export type Claim = z.infer<typeof claimSchema>;

function readClaim(storageKey: string): Claim | null {
  if (storageKey.startsWith(STORAGE_PREFIX)) {
    const rest = storageKey.slice(STORAGE_PREFIX.length);
    const split = rest.lastIndexOf(":");
    const slug = rest.slice(0, split);
    const date = rest.slice(split + 1);
    const { guesses, solvedAt } = loadLocalGame(slug, date);
    // Unfinished ones move too, or signing in would hand back spent guesses.
    const words = guesses.map((guess) => guess.word);
    return { game: "scoop", key: storageKey, dateKey: date, slug, words, solvedAt };
  }

  const [, game, date = "", number = "1"] = storageKey.split(":");
  if (game !== "scramble" && game !== "punchline") return null;
  const value = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
  // Unfinished word puzzles already follow the player through progress sync.
  if (value?.solved !== true) return null;
  const shared = { key: storageKey, dateKey: date, solvedAt: value.at };
  return game === "scramble"
    ? {
        ...shared,
        game,
        number: Number(number),
        words: value.words,
        finalAnswer: value.finalAnswer,
        misses: value.misses,
      }
    : {
        ...shared,
        game,
        guesses: value.guesses,
        changes: value.changes,
        startedAt: value.startedAt,
      };
}

export function collectClaims(): Claim[] {
  const claims: Claim[] = [];
  try {
    for (const storageKey of Object.keys(window.localStorage)) {
      if (window.localStorage.getItem(CLAIMED_PREFIX + storageKey) !== null) continue;
      try {
        // Anything that doesn't parse stays behind rather than sinking the batch.
        const claim = claimSchema.safeParse(readClaim(storageKey));
        if (claim.success) claims.push(claim.data);
      } catch {
        // Mangled save.
      }
    }
  } catch {
    // Storage denied: nothing to move.
  }
  return claims.slice(0, CLAIM_BATCH);
}

/** False when the marks couldn't be saved. */
export function markClaimed(keys: readonly string[]): boolean {
  try {
    for (const storageKey of keys) window.localStorage.setItem(CLAIMED_PREFIX + storageKey, "1");
    return true;
  } catch {
    // Offered again next time; the account ignores repeats.
    return false;
  }
}

/** Sends every waiting game, a batch at a time. `send` answers false to stop. */
export async function drainClaims(send: (claims: Claim[]) => Promise<boolean>): Promise<void> {
  for (let claims = collectClaims(); claims.length > 0; claims = collectClaims()) {
    if (!(await send(claims))) return;
    // Unmarked games would come straight back round, for ever.
    if (!markClaimed(claims.map((item) => item.key))) return;
  }
}
