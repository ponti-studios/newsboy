import { describe, expect, it, vi } from "vitest";

const { getGameUserMock, loadPlayerStatsMock } = vi.hoisted(() => ({
  getGameUserMock: vi.fn(),
  loadPlayerStatsMock: vi.fn(),
}));

vi.mock("../server/auth", () => ({
  getGameUser: getGameUserMock,
  loginUrl: () => "https://api.ponti.io/login",
}));

vi.mock("../lib/data/next-game.server", () => ({ loadNextGames: async () => ({}) }));

vi.mock("../lib/data/history.server", () => ({
  loadPlayerStats: loadPlayerStatsMock,
}));

async function load(headers?: HeadersInit) {
  const { loader } = await import("./stats");
  const request = new Request("https://game.example.com/stats", { headers });
  return loader({ request, params: {}, context: {} as never } as never);
}

describe("stats route loader", () => {
  it("leaves a guest's stats to the browser", async () => {
    getGameUserMock.mockResolvedValueOnce(null);

    expect(await load()).toMatchObject({ signedIn: false, stats: null });
    expect(loadPlayerStatsMock).not.toHaveBeenCalled();
  });

  it("loads a player's stats in their own time zone", async () => {
    getGameUserMock.mockResolvedValueOnce({ id: "user-1", email: null });
    loadPlayerStatsMock.mockResolvedValueOnce({ gamesPlayed: 4 });

    expect(await load({ Cookie: "newsboy_timezone=America%2FNew_York" })).toMatchObject({
      signedIn: true,
      stats: { gamesPlayed: 4 },
    });
    expect(loadPlayerStatsMock).toHaveBeenCalledWith("user-1", "America/New_York");
  });
});
