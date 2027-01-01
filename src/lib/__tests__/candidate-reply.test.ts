import { describe, expect, it, vi } from "vitest";

import { callGenerationApiForCandidates } from "../generation/candidate-generator.server";

const chat = vi.hoisted(() => vi.fn());
vi.mock("../infrastructure/ai", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  chatCompletion: chat,
}));

const candidate = (answer: string) => ({
  answer,
  answerType: "object",
  articleAbout: "A bakery",
  concept: "bread",
  answerMeaning: "a loaf",
  relationship: "direct-consequence",
  clue: "Rises in the morning",
  detail: "A bakery sold out",
  sources: [{ url: "https://www.bbc.co.uk/news/a", title: "Bakery", publishedAt: "" }],
});

describe("reading the model's candidates", () => {
  it("keeps the batch when one word is the wrong length", async () => {
    const content = JSON.stringify({ candidates: [candidate("BUN"), candidate("BREAD")] });
    chat.mockResolvedValue({ choices: [{ message: { content } }] });

    const result = await callGenerationApiForCandidates("2031-06-02", [], [], "", 5, []);

    expect(result.llmError).toBeNull();
    expect(result.candidates.map((item) => item.candidate.answer)).toEqual(["BUN", "BREAD"]);
    expect(result.candidates[0]!.validation.valid).toBe(false);
  });
});
