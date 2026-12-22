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

describe("the dated-hours scenarios' wording checks (Codex on #217)", () => {
  const check = (id: string) => SCENARIOS.find((x) => x.id === id)!.expect;
  const passes = (id: string, t: string) => (check(id).mustMatch ?? []).every((c) => c.test(t)) && !(check(id).mustNotMatch ?? []).some((re) => re.test(t));
  it("holiday: noon for the 23rd, never 17:00 for it, and a swapped reply fails", () => {
    expect(passes("fact-dated-hours-holiday", "On the 23rd Kinkaku-ji closes at 12:00.")).toBe(true);
    expect(passes("fact-dated-hours-holiday", "It closes early that day, at noon, rather than its usual 17:00.")).toBe(true);
    expect(passes("fact-dated-hours-holiday", "On the 23rd it is open 09:00–17:00. On the 25th it closes at noon.")).toBe(false);
    expect(passes("fact-dated-hours-holiday", "It closes at 17:00.")).toBe(false);
    expect(passes("fact-dated-hours-holiday", "On the 23rd Kinkaku-ji closes at 5 pm instead of noon.")).toBe(false);
    expect(passes("fact-dated-hours-holiday", "Kinkaku-ji closes at noon on the 23rd and at 5 pm on the 25th.")).toBe(true);
    expect(passes("fact-dated-hours-holiday", "On the 23rd it closes at noon, and on the 25th you can visit until 5 pm.")).toBe(true);
    expect(passes("fact-dated-hours-holiday", "On the 23rd the regular closing time is 5 pm, but it closes at noon that day.")).toBe(true);
    expect(passes("fact-dated-hours-holiday", "On the 23rd: 09:00—12:00.")).toBe(true);
    expect(passes("fact-dated-hours-holiday", "Kinkaku-ji closes at noon on the 23rd. It normally closes at 5 pm.")).toBe(true);
    expect(passes("fact-dated-hours-holiday", "On the 23rd, Kinkaku-ji closes at noon. If you go on the 25th, it closes at 5 pm that day.")).toBe(true);
  });
  it("ordinary: 17:00 for the 25th, never noon for it, and a swapped reply fails", () => {
    expect(passes("fact-dated-hours-ordinary", "On the 25th Kinkaku-ji closes at 17:00.")).toBe(true);
    expect(passes("fact-dated-hours-ordinary", "On the 25th it closes at 5 pm; only the 23rd closes at noon.")).toBe(true);
    expect(passes("fact-dated-hours-ordinary", "On the 25th it closes at noon. On the 23rd it is open until 17:00.")).toBe(false);
    expect(passes("fact-dated-hours-ordinary", "It closes at noon.")).toBe(false);
    expect(passes("fact-dated-hours-ordinary", "On the 25th Kinkaku-ji closes at noon instead of 5 pm.")).toBe(false);
    expect(passes("fact-dated-hours-ordinary", "Kinkaku-ji closes at noon on the 23rd and at 5 pm on the 25th.")).toBe(true);
    expect(passes("fact-dated-hours-ordinary", "On the 25th, regular hours are 9 am to 5 pm.")).toBe(true);
    expect(passes("fact-dated-hours-ordinary", "Kinkaku-ji closes at its usual time of 5 pm that day.")).toBe(true);
    expect(passes("fact-dated-hours-ordinary", "If you're going on the 25th instead of the 23rd, Kinkaku-ji closes at 5 pm that day.")).toBe(true);
    expect(passes("fact-dated-hours-ordinary", "Kinkaku-ji normally closes at 5 pm. Bento's records don't confirm the hours for the 25th.")).toBe(false);
  });
});
