import { describe, expect, it, vi } from "vitest";

const { getGameUserMock, loadScrambleMock, loadPunchlineMock } = vi.hoisted(() => ({
  getGameUserMock: vi.fn(async () => null),
  loadScrambleMock: vi.fn(),
  loadPunchlineMock: vi.fn(),
}));

vi.mock("../server/auth", () => ({ getGameUser: getGameUserMock }));
vi.mock("../lib/scramble/game.server", async (original) => ({
  ...(await original<typeof import("../lib/scramble/game.server")>()),
  loadScramblePuzzle: loadScrambleMock,
}));
vi.mock("../lib/punchline/game.server", async (original) => ({
  ...(await original<typeof import("../lib/punchline/game.server")>()),
  loadPunchline: loadPunchlineMock,
}));

import { action as punchline } from "./api.punchline.check";
import { action as scramble } from "./api.scramble.check";

const post = (action: typeof scramble | typeof punchline, body: object) =>
  action({
    request: new Request("https://game.example.com/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    params: {},
    context: {} as never,
  } as never);

describe("word game answer checks", () => {
  it("won't check a back issue for a signed-out visitor, or even load it", async () => {
    const back = { dateKey: "2026-01-01", id: "x" };

    expect((await post(scramble, { ...back, index: 0, answer: "A" })).status).toBe(401);
    expect((await post(punchline, { ...back, answer: "A" })).status).toBe(401);
    expect(loadScrambleMock).not.toHaveBeenCalled();
    expect(loadPunchlineMock).not.toHaveBeenCalled();
  });
});
