/** The eval report's record of what the model was handed: each tool call
 *  replayed in order on a fresh store from the scenario's setup (tools are
 *  pure over the memory store), and the proposed days' stops. */
import { describe, expect, it } from "vitest";
import { proposalDays, replayToolCalls } from "../evals/replay";
import { SCENARIOS } from "../evals/scenarios";

describe("replayToolCalls", () => {
  it("gives each call's result in order, with the turn's proposal carried across calls, as the chat does", async () => {
    const s = SCENARIOS.find((x) => x.id === "change-ride-pick-cheaper")!;
    const { calls, proposal } = await replayToolCalls(s.setup, "2026-09-15", [
      { name: "get_place", input: { query: "Koko-en" } },
      { name: "replan_day", input: { date: "2026-11-23", ops: [{ op: "remove", place_id: "hmj-kokoen" }] } },
    ]);
    expect(calls.map((c) => [c.name, c.isError])).toEqual([["get_place", false], ["replan_day", false]]);
    expect(calls[1].result).toMatch(/"proposed":true/);
    const days = proposalDays(proposal);
    expect(days[0]).toMatchObject({ date: "2026-11-23", cityId: "himeji" });
    expect(days[0].stops[0].start).toBe("09:33");
    expect(days[0].stops.map((x) => x.placeId)).not.toContain("hmj-kokoen");
    expect(Object.keys(days[0])).toEqual(expect.arrayContaining(["warnings", "activeMin", "budgetMin"]));
  });
});
