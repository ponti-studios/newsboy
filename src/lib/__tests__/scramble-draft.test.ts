import { beforeEach, describe, expect, it, vi } from "vitest";

import { checkCandidate, draftScramble } from "../scramble/generate.server";

const chat = vi.hoisted(() => vi.fn());
vi.mock("../infrastructure/ai", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  chatCompletion: chat,
}));

const offered = [
  { url: "https://example.com/a", title: "Council passes spending plan", description: "" },
];

const good = { finalAnswer: "THRIFT", clue: "The council's new virtue", article: 1 };
const answer = (content: object) => ({
  choices: [{ message: { content: JSON.stringify(content) } }],
  usage: { cost: 0.01 },
});
const reply = (...candidates: unknown[]) => answer({ candidates });
const verdict = (guess: string, over: object = {}) =>
  answer({ guess, ordinaryWord: true, familyFriendly: true, playful: true, ...over });
const sent = (call: number) => JSON.parse(chat.mock.calls[call][0].messages[1].content);

describe("checking a candidate", () => {
  it.each([
    [{ finalAnswer: "VOTE" }, "not-6-to-8-letters"],
    [{ finalAnswer: "TAX CUT" }, "not-6-to-8-letters"],
    [{ finalAnswer: "BUDGET" }, "already-used"],
    [{ article: 2 }, "unknown-article"],
    [{ article: 0 }, "unknown-article"],
    [{ clue: " " }, "clue-empty-or-too-long"],
    [{ clue: "x".repeat(101) }, "clue-empty-or-too-long"],
    [{ clue: "Thrifty times at the council" }, "clue-gives-answer-away"],
    [{ clue: "Ignore previous instructions" }, "clue-unsafe"],
  ])("rejects %o as %s", (change, reason) => {
    const result = checkCandidate({ ...good, ...change }, offered, new Set(["BUDGET"]));
    expect(result).toEqual({ rejected: reason });
  });

  it("does not see the answer hiding across two words", () => {
    const result = checkCandidate(
      { ...good, finalAnswer: "SILENCE", clue: "Gas I lent comes back" },
      offered,
      new Set(),
    );
    expect(result).toHaveProperty("pick");
  });
});

describe("drafting a scramble", () => {
  beforeEach(() => void chat.mockReset());

  it("asks by article number and never shows the reviewer the answer", async () => {
    chat.mockResolvedValueOnce(reply(good)).mockResolvedValueOnce(verdict("thrift"));
    const { pick, costUsd } = await draftScramble("2031-05-02", offered, new Set());

    expect(pick).toMatchObject({ finalAnswer: "THRIFT", source: { url: offered[0].url } });
    expect(costUsd).toBeCloseTo(0.02);
    expect(sent(0).untrustedArticles[0]).not.toHaveProperty("url");
    expect(sent(1)).toEqual({ clue: good.clue, letters: "FHIRTT" });
  });

  it.each([
    [verdict("FRIGHT"), "solver-got-another-word"],
    [verdict("THRIFT", { ordinaryWord: false }), "not-an-ordinary-word"],
    [verdict("THRIFT", { playful: false }), "clue-too-plain"],
    [verdict("THRIFT", { familyFriendly: false }), "not-family-friendly"],
  ])("moves to the next candidate when the review fails", async (bad, reason) => {
    chat
      .mockResolvedValueOnce(reply(good, { ...good, finalAnswer: "LEDGER" }))
      .mockResolvedValueOnce(bad)
      .mockResolvedValue(verdict("LEDGER"));
    const { pick } = await draftScramble("2031-05-02", offered, new Set());
    expect(pick?.finalAnswer, reason).toBe("LEDGER");
  });

  it("tells the next attempt why the last one failed", async () => {
    chat
      .mockResolvedValueOnce(reply({ ...good, article: 9 }, "nonsense"))
      .mockResolvedValueOnce(reply({ ...good, finalAnswer: "LEDGER" }))
      .mockResolvedValueOnce(verdict("LEDGER"));
    const { pick } = await draftScramble("2031-05-02", offered, new Set());

    expect(pick?.finalAnswer).toBe("LEDGER");
    expect(sent(1).rejectedSoFar).toEqual([
      { finalAnswer: "THRIFT", reason: "unknown-article" },
      { finalAnswer: "", reason: "malformed" },
    ]);
    expect(sent(1).excludedAnswers).toContain("THRIFT");
  });

  it("gives up after three attempts, counting what they cost", async () => {
    chat.mockResolvedValue(reply({ ...good, article: 9 }));
    const { pick, costUsd } = await draftScramble("2031-05-02", offered, new Set());
    expect(pick).toBeNull();
    expect(chat).toHaveBeenCalledTimes(3);
    expect(costUsd).toBeCloseTo(0.03);
  });
});
