import { beforeEach, describe, expect, it, vi } from "vitest";

const { getGameUserMock, loadHistoryCalendarMock } = vi.hoisted(() => ({
  getGameUserMock: vi.fn(),
  loadHistoryCalendarMock: vi.fn(),
}));

vi.mock("../server/auth", () => ({
  getGameUser: getGameUserMock,
  loginUrl: () => "https://login.test",
}));
vi.mock("../lib/data/history-calendar.server", () => ({
  loadHistoryCalendar: loadHistoryCalendarMock,
}));

const load = async (url: string) => {
  const { loader } = await import("./history");
  return loader({ request: new Request(url), params: {} } as never);
};

describe("history loader", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-29T12:00:00Z"), toFake: ["Date"] });
    loadHistoryCalendarMock.mockResolvedValue({});
  });

  it("opens on today for a signed-out visitor", async () => {
    getGameUserMock.mockResolvedValue(null);
    const result = await load("https://newsboy.test/history");
    expect(result).toMatchObject({ day: "2026-12-29", signedIn: false });
    expect(loadHistoryCalendarMock).toHaveBeenCalledWith(null, "2026-12", "2026-12-29");
  });

  it("loads the month of the asked-for day", async () => {
    getGameUserMock.mockResolvedValue({ id: "user-1" });
    const result = await load("https://newsboy.test/history?day=2026-11-03");
    expect(result).toMatchObject({ day: "2026-11-03", signedIn: true });
    expect(loadHistoryCalendarMock).toHaveBeenCalledWith("user-1", "2026-11", "2026-12-29");
  });

  it("falls back to today for a future or broken day", async () => {
    getGameUserMock.mockResolvedValue(null);
    for (const day of ["2027-01-01", "nope"]) {
      expect(await load(`https://newsboy.test/history?day=${day}`)).toMatchObject({
        day: "2026-12-29",
      });
    }
  });
});
