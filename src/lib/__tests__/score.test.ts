import { describe, expect, it } from "vitest";

import { rankFor } from "../player/rank";
import { computePlayerScore, scoopPoints, scramblePoints, type Solve } from "../player/score";

const now = new Date("2026-03-10T12:00:00Z");
const solve = (day: string, points = 100, kind: Solve["kind"] = "scoop"): Solve => ({
  kind,
  points,
  at: new Date(`${day}T12:00:00Z`),
});

describe("points", () => {
  it("rewards fewer guesses and fewer misses", () => {
    expect([scoopPoints(1), scoopPoints(6)]).toEqual([150, 100]);
    expect([scramblePoints(0), scramblePoints(1), scramblePoints(9)]).toEqual([150, 125, 75]);
  });
});

describe("computePlayerScore", () => {
  it("starts at nothing", () => {
    expect(computePlayerScore([], "UTC", now)).toEqual({
      streak: 0,
      bestStreak: 0,
      todayPoints: 0,
      totalPoints: 0,
      solvedToday: false,
      goldToday: false,
      hotType: { solved: 0, clean: 0, points: 0 },
      punchline: { solved: 0, bestSeconds: null, averageSeconds: null },
    });
  });

  it("keeps yesterday's streak alive until today is over", () => {
    const solves = [solve("2026-03-08"), solve("2026-03-09")];
    expect(computePlayerScore(solves, "UTC", now).streak).toBe(2);
  });

  it("drops the streak after a missed day but remembers the best", () => {
    const solves = [solve("2026-03-06"), solve("2026-03-07"), solve("2026-03-08")];
    expect(computePlayerScore(solves, "UTC", now)).toMatchObject({ streak: 0, bestStreak: 3 });
  });

  it("counts every solve, today and all time", () => {
    const solves = [150, 140, 130, 120, 110, 100].map((points) => solve("2026-03-10", points));
    expect(computePlayerScore([solve("2026-01-01"), ...solves], "UTC", now)).toMatchObject({
      todayPoints: 750,
      totalPoints: 850,
    });
  });

  it("promotes on lifetime points", () => {
    expect(rankFor(999)).toMatchObject({ name: "Paperboy", next: { name: "Stringer" } });
    expect(rankFor(3_000)).toMatchObject({ name: "Stringer", progress: 0.5 });
    expect(rankFor(90_000)).toMatchObject({ name: "Publisher", next: null, progress: 1 });
  });

  it("calls it gold with all three games in a day", () => {
    const two = [solve("2026-03-10"), solve("2026-03-10", 150, "scramble")];
    expect(computePlayerScore(two, "UTC", now).goldToday).toBe(false);
    const all = [...two, solve("2026-03-10", 160, "punchline")];
    expect(computePlayerScore(all, "UTC", now).goldToday).toBe(true);
  });

  it("cuts days at the player's midnight", () => {
    const late = { kind: "scoop" as const, points: 100, at: new Date("2026-03-10T02:00:00Z") };
    expect(computePlayerScore([late], "America/Los_Angeles", now).solvedToday).toBe(false);
  });
});

describe("per-game numbers", () => {
  const at = new Date("2026-05-20T12:00:00Z");

  it("counts clean Hot Types and times Punchlines, skipping untimed ones", () => {
    const score = computePlayerScore(
      [
        { kind: "scramble", at, points: 150, mistakes: 0 },
        { kind: "scramble", at, points: 125, mistakes: 1 },
        { kind: "punchline", at, points: 160, seconds: 60 },
        { kind: "punchline", at, points: 150, seconds: 120 },
        { kind: "punchline", at, points: 125, seconds: null },
      ],
      "UTC",
      at,
    );

    expect(score.hotType).toEqual({ solved: 2, clean: 1, points: 275 });
    expect(score.punchline).toEqual({ solved: 3, bestSeconds: 60, averageSeconds: 90 });
  });
});
