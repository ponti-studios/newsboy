import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cleanAll } from "../../data/test-db";
import { isOpenToGuests } from "../data/puzzle.server";
import { seedGameWithPuzzles } from "./test-helpers";

beforeEach(async () => {
  await cleanAll();
  vi.useFakeTimers({ now: new Date("2026-12-20T12:00:00Z"), toFake: ["Date"] });
});
afterEach(() => vi.useRealTimers());

const open = (dateKey: string) => isOpenToGuests(dateKey, "UTC", "reality");

describe("isOpenToGuests", () => {
  it("is today and yesterday only", async () => {
    await seedGameWithPuzzles(["2026-12-17", "2026-12-19", "2026-12-20", "2026-12-21"]);

    expect(await open("2026-12-20")).toBe(true);
    expect(await open("2026-12-19")).toBe(true);
    expect(await open("2026-12-17")).toBe(false);
    expect(await open("2026-12-21")).toBe(false);
  });

  it("includes the older puzzle standing in when nothing newer was made", async () => {
    await seedGameWithPuzzles(["2026-12-16", "2026-12-17"]);

    expect(await open("2026-12-17")).toBe(true);
    expect(await open("2026-12-16")).toBe(false);
  });

  it("isn't fooled by an old puzzle that was made last", async () => {
    await seedGameWithPuzzles(["2026-12-20", "2026-12-01"]);

    expect(await open("2026-12-01")).toBe(false);
  });

  it("judges the puzzle that would be graded, not the date asked for", async () => {
    await seedGameWithPuzzles(["2026-12-20", "2026-12-18"]);

    // No puzzle on the 19th, so a guess for it would grade the 18th.
    expect(await open("2026-12-19")).toBe(false);
  });
});
