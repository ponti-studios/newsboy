/** A half-finished word game as it travels between a device and the account. */
import { z } from "zod";

const letters = z.string().max(32);
const letter = z.string().regex(/^[A-Z]$/);
/** When the player last moved, by their own clock. The newest copy wins. */
const at = z.number().int().positive();
const count = z.number().int().min(0).max(10_000);

export const scrambleProgress = z.object({
  words: z.array(letters).length(4),
  correct: z.array(z.boolean()).length(4),
  finalAnswer: letters,
  misses: count,
  at,
});

export const punchlineProgress = z.object({
  guesses: z.record(letter, letter),
  changes: count,
  at,
});

export type ScrambleProgress = z.infer<typeof scrambleProgress>;
export type PunchlineProgress = z.infer<typeof punchlineProgress>;

/** Whether the account's copy of a board should replace this device's. */
export function preferAccount(
  local: { solved: boolean; at?: number },
  account: { solved: boolean; at?: number },
): boolean {
  if (account.solved !== local.solved) return account.solved;
  return (account.at ?? 0) > (local.at ?? 0);
}
