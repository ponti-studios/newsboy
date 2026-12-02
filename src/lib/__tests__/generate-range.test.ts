import { describe, expect, it } from "vitest";

import {
  isDisposableDatabase,
  isLiveDate,
  liveDateKeys,
  resolveGenerateRange,
} from "../generation/generate-range";

describe("generate range", () => {
  it("identifies the UTC and Pacific live dates", () => {
    const now = new Date("2026-08-13T06:00:00Z");
    expect(liveDateKeys(now)).toEqual(new Set(["2026-08-13", "2026-08-12"]));
    expect(isLiveDate("2026-08-12", now)).toBe(true);
    expect(isLiveDate("2026-08-14", now)).toBe(false);
  });

  it("resolves a relative range from tomorrow", () => {
    expect(
      resolveGenerateRange({
        force: true,
        daysAhead: 2,
        todayKey: "2026-08-12",
        now: new Date("2026-08-12T18:00:00Z"),
      }),
    ).toEqual({
      ok: true,
      fromKey: "2026-08-13",
      toKey: "2026-08-14",
      dateKeys: ["2026-08-13", "2026-08-14"],
      force: true,
      allowLiveDates: false,
    });
  });

  it("keeps the default gap-fill range tomorrow-only", () => {
    expect(
      resolveGenerateRange({
        force: false,
        daysAhead: 1,
        todayKey: "2026-08-12",
        now: new Date("2026-08-12T18:00:00Z"),
      }),
    ).toEqual({
      ok: true,
      fromKey: "2026-08-13",
      toKey: "2026-08-13",
      dateKeys: ["2026-08-13"],
      force: false,
      allowLiveDates: false,
    });
  });

  it("recovers today and tomorrow without force", () => {
    const input = {
      force: false,
      recoverToday: true,
      daysAhead: 1,
      todayKey: "2026-11-30",
      now: new Date("2026-11-30T02:00:00Z"),
    };
    expect(resolveGenerateRange(input)).toEqual({
      ok: true,
      fromKey: "2026-11-30",
      toKey: "2026-12-01",
      dateKeys: ["2026-11-30", "2026-12-01"],
      force: false,
      allowLiveDates: false,
    });
    expect(resolveGenerateRange({ ...input, force: true })).toMatchObject({ ok: false });
    expect(resolveGenerateRange({ ...input, daysAhead: 14 })).toMatchObject({ ok: false });
    expect(resolveGenerateRange({ ...input, from: "2026-11-30", to: "2026-12-01" })).toMatchObject({
      ok: false,
    });
  });

  it("applies the span cap to --days-ahead the same way as explicit ranges", () => {
    const at = (daysAhead: number) =>
      resolveGenerateRange({
        force: false,
        daysAhead,
        todayKey: "2026-08-12",
        now: new Date("2026-08-12T18:00:00Z"),
      });

    expect(at(14)).toMatchObject({ ok: true });
    expect(at(15)).toMatchObject({ ok: false });
  });

  it("lets explicit gap-fill ranges include live dates", () => {
    const result = resolveGenerateRange({
      force: false,
      daysAhead: 1,
      from: "2026-08-12",
      to: "2026-08-13",
      todayKey: "2026-08-12",
      now: new Date("2026-08-12T18:00:00Z"),
    });
    expect(result).toMatchObject({ ok: true, fromKey: "2026-08-12", force: false });
  });

  it("allows historical gap-fill across UTC midnight", () => {
    const now = new Date("2026-08-13T06:00:00Z");
    const range = (from: string) =>
      resolveGenerateRange({
        force: false,
        daysAhead: 1,
        from,
        to: "2026-08-13",
        todayKey: "2026-08-13",
        now,
      });

    expect(range("2026-08-12")).toMatchObject({ ok: true, fromKey: "2026-08-12" });
    expect(range("2026-08-11")).toMatchObject({
      ok: true,
      fromKey: "2026-08-11",
    });
  });

  it("allows the failed historical backfill but rejects force and oversized ranges", () => {
    const input = {
      force: false,
      daysAhead: 1,
      from: "2026-11-22",
      to: "2026-11-30",
      todayKey: "2026-11-30",
      now: new Date("2026-11-30T03:19:00Z"),
    };
    const result = resolveGenerateRange(input);
    expect(result).toMatchObject({ ok: true, force: false, allowLiveDates: false });
    if (result.ok) expect(result.dateKeys).toHaveLength(9);
    expect(resolveGenerateRange({ ...input, force: true })).toMatchObject({ ok: false });
    expect(resolveGenerateRange({ ...input, from: "2026-11-17" })).toMatchObject({ ok: true });
    expect(resolveGenerateRange({ ...input, from: "2026-11-16" })).toMatchObject({ ok: false });
  });

  it("requires explicit ranges to start after live dates", () => {
    const result = resolveGenerateRange({
      force: true,
      daysAhead: 7,
      from: "2026-08-12",
      to: "2026-08-14",
      todayKey: "2026-08-12",
      now: new Date("2026-08-12T18:00:00Z"),
    });

    expect(result).toEqual({
      ok: false,
      error:
        "range must start after the live dates (today: 2026-08-12); --from=2026-08-12 is too early — use --from=2026-08-13 or later",
    });
  });

  it("allows live-date ranges when allowLiveDates is set (dev scratch DB)", () => {
    const result = resolveGenerateRange({
      force: true,
      daysAhead: 7,
      from: "2026-08-12",
      to: "2026-08-14",
      todayKey: "2026-08-12",
      now: new Date("2026-08-12T18:00:00Z"),
      allowLiveDates: true,
    });

    expect(result).toEqual({
      ok: true,
      fromKey: "2026-08-12",
      toKey: "2026-08-14",
      dateKeys: ["2026-08-12", "2026-08-13", "2026-08-14"],
      force: true,
      allowLiveDates: true,
    });
  });

  it("treats only loopback databases as disposable", () => {
    expect(isDisposableDatabase("postgresql://postgres:postgres@localhost:5434/hominem")).toBe(
      true,
    );
    expect(isDisposableDatabase("postgresql://postgres:postgres@127.0.0.1:4433/hominem-test")).toBe(
      true,
    );
    expect(
      isDisposableDatabase("postgresql://postgres:postgres@railway.proxy.rlwy.net:59328/railway"),
    ).toBe(false);
    expect(isDisposableDatabase("")).toBe(false);
  });
});
