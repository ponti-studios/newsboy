/** The newsroom ladder: lifetime points earn the next job up. */
export const RANKS = [
  { name: "Paperboy", from: 0 },
  { name: "Stringer", from: 1_000 },
  { name: "Reporter", from: 5_000 },
  { name: "Editor", from: 20_000 },
  { name: "Publisher", from: 60_000 },
] as const;

export function rankFor(points: number) {
  const at = Math.max(0, RANKS.filter((rank) => points >= rank.from).length - 1);
  const current = RANKS[at]!;
  const next = RANKS[at + 1] ?? null;
  return {
    name: current.name,
    next,
    /** How far along to the next job, from 0 to 1. */
    progress: next ? (points - current.from) / (next.from - current.from) : 1,
  };
}
