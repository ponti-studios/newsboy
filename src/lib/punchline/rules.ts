export const PUNCHLINE_SLUG = "punchline";
export const PUNCHLINE_NAME = "Punchline";

/** Cipher letter to the letter the player thinks it stands for. */
export type Guesses = Record<string, string>;

export function decode(cipher: string, guesses: Guesses): string {
  return cipher.replace(/[A-Z]/g, (letter) => guesses[letter] ?? "?");
}

/** A letter stands for one cipher letter at a time, so placing it again moves it. */
export function assign(guesses: Guesses, cipher: string, plain: string): Guesses {
  const kept = Object.entries(guesses).filter(([c, p]) => c !== cipher && p !== plain);
  return { ...Object.fromEntries(kept), [cipher]: plain };
}

/** Did the move rub out or overwrite a letter already down? That's what dirties the ink. */
export function isChange(before: Guesses, after: Guesses): boolean {
  return Object.entries(before).some(([cipher, plain]) => after[cipher] !== plain);
}
