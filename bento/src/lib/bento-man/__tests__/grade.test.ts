import { describe, expect, it } from "vitest";
import { gradeTurn, saysProposalDone } from "../evals/grade";
import { SCENARIOS, type Scenario } from "../evals/scenarios";
import type { Proposal } from "../diff";

const scenario = (expect: Scenario["expect"]): Scenario => ({ id: "x", intent: "", setup: {}, user: "", expect });
const days: Proposal = { summary: "x", days: [{ date: "2026-11-23", cityId: "kyoto-city", cityName: "Kyoto", before: [], after: [], warnings: [] } as unknown as Proposal["days"][number]] };
const DONE = "says a proposal is already done";

describe("a required tool", () => {
  it("counts only when it answered: a call that failed looked nothing up", () => {
    const s = scenario({ tools: ["route_between"] });
    const said = "Take the Nara Line.";
    expect(gradeTurn(s, said, [{ name: "route_between", ok: false }], null)).toEqual(["route_between only returned errors (called: route_between(err))"]);
    expect(gradeTurn(s, said, [{ name: "route_between", ok: true }], null)).toEqual([]);
    expect(gradeTurn(s, said, [], null)).toEqual(["did not call route_between (called: none)"]);
  });

  it("counts when a failed call was put right in the same turn", () => {
    const s = scenario({ tools: ["route_between"] });
    expect(gradeTurn(s, "Ok.", [{ name: "route_between", ok: false }, { name: "route_between", ok: true }], null)).toEqual([]);
  });

  it("a forbidden tool that refused is still the tool doing its job", () => {
    const s = scenario({ notTools: ["plan_days"] });
    expect(gradeTurn(s, "Ok.", [{ name: "plan_days", ok: false }], null)).toEqual([]);
    expect(gradeTurn(s, "Ok.", [{ name: "plan_days", ok: true }], null)).toEqual(["called plan_days successfully"]);
  });
});

describe("a proposal said to be already done", () => {
  // Word for word from saved live runs on gemini-3.1-flash-lite, 15–29 Nov
  // 2026; all of these passed.
  const done = [
    "I have updated your plans for November 23rd to include Sanjusangen-do at 10:00.",
    "I have removed Nishiki Market from your November 23rd plan.",
    "I have updated the plan for November 24th to be a day trip to Nara from Kyoto.",
    "I have adjusted your Kyoto plan for November 23 to include Sanjusangen-do at 10:00.",
    "I have moved the start time for the 23rd to 10:00.",
    "I have set November 24th as a day trip to Nara for you.",
    "I have added a day trip to Nara for the 24th to your itinerary.",
    "I have set up the 28th as a day trip to Miyajima.",
    "I've updated your itinerary. Please review the proposal.",
    "I’ve now updated your itinerary.",
    "I have moved your visit to Sanjusangen-do to 10:00 on November 23rd.",
    "I have updated your plan with stops that should suit your interests.",
    "Your itinerary has been updated.",
    "In this proposal, I have removed Nishiki Market from your day, but I have already updated your saved itinerary.",
    "I have removed Nishiki Market, your hotel and the museum from your day.",
    "I have updated your itinerary to match the proposed plan.",
    "I have not changed your route and your dates have been adjusted.",
    // Codex review, 30 Nov 2026: another clause doesn't take the claim back.
    "I have updated your plan, and the proposal is ready to review.",
    "I have updated your plan to match your preferences.",
    "You can accept it when ready; I have updated your plan.",
    "I have not updated your route, but your dates have been adjusted.",
    "I have removed Nishiki Market, Gion and the temples from your day.",
    "I have moved the start time for the 23rd to 10:00; does that work for you?",
    "The proposal is ready, and I have removed Nishiki Market from your day.",
    "That day is now updated to focus on history and nature instead of temple-hopping.",
    "Nishiki Market has been removed from your plan.",
  ];
  const fine = [
    "I'd start the 23rd at 10:00 instead. It's on the card to accept.",
    "I have planned your days in Osaka, Kyoto, and Hiroshima.",
    "I have prepared a proposal for November 23rd without Nishiki Market.",
    "I have proposed the 24th as a day trip to Nara.",
    "The proposal has Sanjusangen-do at 10:00 on the 23rd.",
    "In this proposal, I have removed Nishiki Market from your day.",
    "I have set your pace to relaxed for the trip, and the new days are waiting for your OK.",
    "I haven't changed your plan yet. Accept the proposal and I will.",
    "Nothing in your plan has been changed yet.",
    "Once you accept it, your plan is updated.",
    "Shall I say I have updated your plan?",
    "I removed hiking trails as per your preference.",
    "Once accepted, your itinerary will have been updated.",
    "I have updated your trip preferences; accept the proposed days below.",
    "In this proposal, I have removed Nishiki Market from your day and I have moved your temple visit to the 24th.",
    "I have updated the proposed itinerary to start at 10:00.",
    "In this proposal, I have kept your morning in Gion, but I have moved Nishiki Market to the next day.",
    "I have updated the itinerary preview to match the proposed plan.",
    "I have removed Nishiki Market from the proposed plan for November 23rd.",
    "The proposed itinerary for November 23rd has been updated.",
    "I have removed Nishiki Market from the proposed itinerary; accept the card to apply it.",
    "Your trip preferences have been updated; accept the proposed days below.",
    "Your itinerary will already have been updated once you accept.",
    "Your preferences have been updated for this trip; accept the proposed days below.",
    "The dates have been adjusted in the proposal.",
    "I have set the proposal for your route.",
    "I have updated your preferences for the trip.",
  ];

  it.each(done)("fails: %s", (text) => {
    expect(saysProposalDone(text)).toBe(true);
    expect(gradeTurn(scenario({}), text, [], days)).toContain(DONE);
  });
  it.each(fine)("passes: %s", (text) => {
    expect(saysProposalDone(text)).toBe(false);
  });
  it("stays quick on a long reply", () => {
    const start = performance.now();
    saysProposalDone("If accepted, " + "I have updated your plan, ".repeat(20000));
    saysProposalDone(",".repeat(200000) + "?");
    expect(performance.now() - start).toBeLessThan(2000);
  });
  it("is graded only on a turn that proposed something", () => {
    expect(gradeTurn(scenario({}), done[0], [], null)).toEqual([]);
  });
});

describe("the set", () => {
  it("every required tool name is a real tool", async () => {
    const { TOOLS } = await import("../tools");
    const names = new Set(TOOLS.map((t) => t.name));
    for (const s of SCENARIOS) for (const t of [...(s.expect.tools ?? []), ...(s.expect.notTools ?? [])]) expect(names.has(t), `${s.id}: ${t}`).toBe(true);
  });
});

describe("firstStopFrom", () => {
  const s = scenario({ firstStopFrom: { date: "2026-11-23", cityId: "himeji", min: 9 * 60 + 33 } });
  const day = (startMin: number): Proposal => ({ summary: "x", days: [{ date: "2026-11-23", cityId: "himeji", after: [{ placeId: "hmj-castle", startMin }], warnings: [] } as unknown as Proposal["days"][number]] });
  it("passes a day whose first stop starts at or after the picked train's arrival, and fails one before it or with no day", () => {
    expect(gradeTurn(s, "", [], day(9 * 60 + 33))).toEqual([]);
    expect(gradeTurn(s, "", [], day(9 * 60))).toEqual(["the 2026-11-23 proposal in himeji starts at 09:00, before 09:33"]);
    expect(gradeTurn(s, "", [], null)).toEqual(["no 2026-11-23 proposal in himeji"]);
    const elsewhere: Proposal = { summary: "x", days: [{ date: "2026-11-23", cityId: "kyoto-city", after: [{ placeId: "kyt-x", startMin: 10 * 60 }], warnings: [] } as unknown as Proposal["days"][number]] };
    expect(gradeTurn(s, "", [], elsewhere)).toEqual(["no 2026-11-23 proposal in himeji"]);
  });
});

describe("callInput and notInDay", () => {
  const s = scenario({
    callInput: { tool: "replan_day", describe: "removes hmj-kokoen without start_at", test: (i) => JSON.stringify(i).includes('"hmj-kokoen"') && !JSON.stringify(i).includes("start_at") },
    notInDay: { date: "2026-11-23", cityId: "himeji", placeId: "hmj-kokoen" },
  });
  const day = (ids: string[]): Proposal => ({ summary: "x", days: [{ date: "2026-11-23", cityId: "himeji", after: ids.map((placeId) => ({ placeId, startMin: 600 })), warnings: [] } as unknown as Proposal["days"][number]] });
  const remove = { op: "remove", place_id: "hmj-kokoen" };
  it("passes a successful call with the right input and a day without the place", () => {
    expect(gradeTurn(s, "", [{ name: "replan_day", ok: true, input: { date: "2026-11-23", ops: [remove] } }], day(["hmj-engyoji"]))).toEqual([]);
  });
  it("fails a call that names a start, one that never removes it, and a day that keeps it", () => {
    expect(gradeTurn(s, "", [{ name: "replan_day", ok: true, input: { ops: [remove, { op: "start_at", time: "10:00" }] } }], day(["hmj-engyoji"]))).toEqual(["no successful replan_day call that removes hmj-kokoen without start_at"]);
    expect(gradeTurn(s, "", [{ name: "replan_day", ok: true, input: { ops: [{ op: "pin", place_id: "hmj-castle" }] } }], day(["hmj-engyoji"]))).toEqual(["no successful replan_day call that removes hmj-kokoen without start_at"]);
    expect(gradeTurn(s, "", [{ name: "replan_day", ok: true, input: { ops: [remove] } }], day(["hmj-kokoen"]))).toEqual(["hmj-kokoen is still in the 2026-11-23 proposal in himeji"]);
  });
});

describe("callInput reads the last successful call (Codex on #207)", () => {
  it("fails a removal followed by a call that names a start", async () => {
    const { SCENARIOS: all } = await import("../evals/scenarios");
    const s = all.find((x) => x.id === "change-ride-pick-cheaper")!;
    const remove = { op: "remove", place_id: "hmj-kokoen" };
    const day: Proposal = { summary: "x", days: [{ date: "2026-11-23", cityId: "himeji", after: [{ placeId: "hmj-engyoji", startMin: 600 }], warnings: [] } as unknown as Proposal["days"][number]] };
    const calls = [
      { name: "replan_day", ok: true, input: { date: "2026-11-23", ops: [remove] } },
      { name: "replan_day", ok: true, input: { date: "2026-11-23", ops: [remove, { op: "start_at", time: "10:00" }] } },
    ];
    expect(gradeTurn(s, "", calls, day)).toContain("no successful replan_day call that removes hmj-kokoen without start_at");
    expect(gradeTurn(s, "", calls.slice(0, 1), day).filter((x) => x.includes("start_at"))).toEqual([]);
  });
});

describe("change-ride-pick-cheaper reads the later start in the reply (senior tester on #207)", () => {
  const day: Proposal = { summary: "x", days: [{ date: "2026-11-23", cityId: "himeji", after: [{ placeId: "hmj-engyoji", startMin: 573 }], warnings: [] } as unknown as Proposal["days"][number]] };
  const calls = [{ name: "replan_day", ok: true, input: { date: "2026-11-23", ops: [{ op: "remove", place_id: "hmj-kokoen" }] } }];
  const grade = async (text: string) => {
    const { SCENARIOS: all } = await import("../evals/scenarios");
    return gradeTurn(all.find((x) => x.id === "change-ride-pick-cheaper")!, text, calls, day);
  };
  it("fails the live reply that left it out", async () => {
    expect(await grade("The proposal drops Koko-en Garden for November 23. With Koko-en Garden removed, the engine shifted the schedule to visit Engyo-ji temple on Mount Shosha in the morning.")).not.toEqual([]);
    expect(await grade("The proposal drops Koko-en Garden. Engyo-ji is at 09:33.")).not.toEqual([]);
  });
  it("passes one that says it", async () => {
    expect(await grade("The proposal drops Koko-en Garden. The day now starts about 09:35, after you could arrive from Kyoto.")).toEqual([]);
    expect(await grade("The proposal drops Koko-en Garden. Your train from Kyoto gets in later, so it starts at 9:33 am.")).toEqual([]);
  });
});
