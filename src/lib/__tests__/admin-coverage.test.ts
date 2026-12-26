import { describe, expect, it } from "vitest";

import { countShort, coverageDateKeys, sortByTrouble } from "../admin/coverage";

const topic = (name: string, dateKeys: string[]) => ({
  slug: name,
  name,
  unusedArticles: 0,
  dateKeys,
});

describe("coverage", () => {
  it("runs from yesterday to three days out", () => {
    expect(coverageDateKeys("2026-08-13")).toEqual([
      "2026-08-12",
      "2026-08-13",
      "2026-08-14",
      "2026-08-15",
      "2026-08-16",
    ]);
  });

  it("counts Hot Type as short until every number is filled", () => {
    const topics = [topic("a", ["2026-08-13"]), topic("b", [])];
    expect(countShort("2026-08-13", topics, { "2026-08-13": 9 })).toBe(2);
    expect(countShort("2026-08-13", topics, { "2026-08-13": 10 })).toBe(1);
  });

  it("puts today's gaps first", () => {
    const sorted = sortByTrouble(
      [topic("a", ["2026-08-13"]), topic("b", ["2026-08-14", "2026-08-15"])],
      "2026-08-13",
    );
    expect(sorted.map((item) => item.name)).toEqual(["b", "a"]);
  });
});
