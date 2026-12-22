/** The eval report's record of what the model was handed: the tool results
 *  as they went into the model's requests (cleaned, as sent), each with the
 *  call's input, and the proposed days' stops. */
import { describe, expect, it } from "vitest";
import { proposalDays, recordingProvider } from "../evals/replay";
import type { ChatProvider, ModelRequest, ModelResult } from "../provider";
import type { Proposal } from "../diff";

const usage = { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 } as unknown as ModelResult["usage"];
function fake(): ChatProvider & { requests: ModelRequest[] } {
  const requests: ModelRequest[] = [];
  return {
    model: "fake", requests,
    async call(r) {
      requests.push(r);
      if (requests.length === 1) return { text: "", toolCalls: [{ id: "a", name: "replan_day", input: { ops: [{ op: "remove" }] } }, { id: "b", name: "get_place", input: { query: "x" } }], stopReason: "tool_use", usage, model: "fake" };
      return { text: "done", toolCalls: [{ id: "c", name: "plan_days", input: {} }], stopReason: "tool_use", usage, model: "fake" };
    },
  };
}

describe("recordingProvider", () => {
  it("records each tool result as it was sent to the model, with the call's input, and nothing the model never saw", async () => {
    const inner = fake();
    const { provider, sent } = recordingProvider(inner);
    const base = { system: "s", tools: [], maxOutputTokens: 10 };
    const first = await provider.call({ ...base, messages: [{ role: "user", content: "hi" }] });
    await provider.call({ ...base, messages: [
      { role: "user", content: "hi" },
      { role: "assistant", content: "", toolCalls: first.toolCalls },
      { role: "user", content: [{ id: "a", name: "replan_day", content: "R1" }, { id: "b", name: "get_place", content: "R2", isError: true }] },
    ] });
    expect(sent()).toEqual([
      { name: "replan_day", input: { ops: [{ op: "remove" }] }, result: "R1", isError: false },
      { name: "get_place", input: { query: "x" }, result: "R2", isError: true },
    ]);
    expect(provider.model).toBe("fake");
  });
});

describe("recordingProvider when the model refuses the request", () => {
  it("records nothing from a request the provider rejected (a 429 after a tool round)", async () => {
    let n = 0;
    const inner: ChatProvider = { model: "fake", async call() {
      n++;
      if (n === 1) return { text: "", toolCalls: [{ id: "a", name: "replan_day", input: {} }], stopReason: "tool_use", usage, model: "fake" };
      throw new Error("429");
    } };
    const { provider, sent } = recordingProvider(inner);
    const base = { system: "s", tools: [], maxOutputTokens: 10 };
    const first = await provider.call({ ...base, messages: [{ role: "user", content: "hi" }] });
    await expect(provider.call({ ...base, messages: [{ role: "user", content: "hi" }, { role: "assistant", content: "", toolCalls: first.toolCalls }, { role: "user", content: [{ id: "a", name: "replan_day", content: "R1" }] }] })).rejects.toThrow("429");
    expect(sent()).toEqual([]);
  });
});

describe("proposalDays", () => {
  it("lists each day's stops with times, warnings and budget", () => {
    const p = { summary: "x", days: [{ date: "2026-11-23", cityId: "himeji", after: [{ placeId: "hmj-castle", name: "Himeji Castle", startMin: 573, endMin: 693, locked: false }], warnings: ["w"], activeMin: 200, budgetMin: 400 }] } as unknown as Proposal;
    expect(proposalDays(p)).toEqual([{ date: "2026-11-23", cityId: "himeji", stops: [{ placeId: "hmj-castle", name: "Himeji Castle", start: "09:33", end: "11:33", locked: false }], warnings: ["w"], activeMin: 200, budgetMin: 400 }]);
  });
});
