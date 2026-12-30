/** Fired whenever a board is saved to this device, so the score can catch up. */
export const PROGRESS_EVENT = "newsboy:progress";

export function announceProgress(): void {
  window.dispatchEvent?.(new Event(PROGRESS_EVENT));
}
