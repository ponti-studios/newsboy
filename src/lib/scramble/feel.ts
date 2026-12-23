/**
 * Sound and haptics. Tones are synthesized, so there are no audio assets, and
 * every call is safe where a browser lacks or refuses the feature.
 */
export type Cue = "tap" | "lift" | "miss" | "solve" | "win";

const MUTE_KEY = "newsboy:scramble-muted";

/** [frequency in Hz, start offset in seconds] per note. */
const NOTES: Record<Cue, [number, number][]> = {
  tap: [[420, 0]],
  lift: [[300, 0]],
  miss: [
    [170, 0],
    [130, 0.09],
  ],
  solve: [
    [523, 0],
    [659, 0.08],
    [784, 0.16],
  ],
  win: [
    [523, 0],
    [659, 0.1],
    [784, 0.2],
    [1047, 0.3],
    [1319, 0.45],
  ],
};

const HAPTICS: Record<Cue, number | number[]> = {
  tap: 8,
  lift: 5,
  miss: [30, 40, 30],
  solve: [15, 30, 25],
  win: [30, 50, 30, 50, 80],
};

let context: AudioContext | null = null;

export function loadMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // Storage denied: the choice lasts for this visit.
  }
}

export function playCue(cue: Cue, muted: boolean): void {
  if (muted) return;
  try {
    navigator.vibrate?.(HAPTICS[cue]);
    context ??= new AudioContext();
    void context.resume();
    const short = cue === "tap" || cue === "lift";
    for (const [frequency, offset] of NOTES[cue]) {
      const start = context.currentTime + offset;
      const length = short ? 0.06 : 0.22;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = cue === "miss" ? "sawtooth" : "triangle";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(short ? 0.08 : 0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + length);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + length);
    }
  } catch {
    // No audio device or a blocked context: play on silently.
  }
}
