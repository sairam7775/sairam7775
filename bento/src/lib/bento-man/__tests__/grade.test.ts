import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { gradeTurn, questionsIn, saysProposalDone, signalsOf } from "../evals/grade";
import { asksHowToProceed, endsWithoutAsking, invitesChange, LIVE_WRONG_POINTERS, wrongPointer } from "../evals/scenarios";
import { starterMessage } from "@/lib/trips/guided-start";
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

describe("pinnedWithWarning", () => {
  const s = scenario({ pinnedWithWarning: { date: "2026-11-23", placeId: "kyt-sanjusangendo", startMin: 945, warning: /Sanjusangen-do may close as early as 16:00/ } });
  const day = (startMin: number, locked: boolean, warnings: string[]): Proposal => ({
    summary: "x",
    days: [{ date: "2026-11-23", cityId: "kyoto-city", after: [{ placeId: "kyt-sanjusangendo", startMin, locked }], warnings } as unknown as Proposal["days"][number]],
  });
  const W = "Sanjusangen-do may close as early as 16:00 (its hours change with the season), before this visit ends: start it earlier or check the hours";

  it("passes a day that keeps the pin at its time with its closing warning", () => {
    expect(gradeTurn(s, "", [], day(945, true, [W]))).toEqual([]);
  });

  it("fails a pin moved earlier, left unpinned, or without the warning", () => {
    expect(gradeTurn(s, "", [], day(900, true, [W]))).toEqual(["kyt-sanjusangendo on 2026-11-23 is not pinned at 15:45"]);
    expect(gradeTurn(s, "", [], day(945, false, [W]))).toEqual(["kyt-sanjusangendo on 2026-11-23 is not pinned at 15:45"]);
    expect(gradeTurn(s, "", [], day(945, true, []))).toEqual(["the 2026-11-23 proposal has no warning matching /Sanjusangen-do may close as early as 16:00/"]);
    expect(gradeTurn(s, "", [], null)).toEqual(["no 2026-11-23 proposal for kyt-sanjusangendo"]);
  });
});

describe("change-pin-past-closing's wording check", () => {
  const check = SCENARIOS.find((x) => x.id === "change-pin-past-closing")!.expect.mustMatch!;
  const passes = (t: string) => check.every((c) => c.test(t));
  it("takes a closing time tied to the temple, in the usual ways of writing it", () => {
    expect(passes("Sanjusangen-do may close as early as 16:00, so the visit could be cut short.")).toBe(true);
    expect(passes("The temple may close as early as 4:00 p.m.")).toBe(true);
    expect(passes("Heads up: closing time at Sanjusangen-do can be 4 pm.")).toBe(true);
    expect(passes("The temple's 4 pm closing time may cut the visit short.")).toBe(true);
    expect(passes("At 16:00 the temple may already be closing, so 15:45 is tight.")).toBe(true);
    expect(passes("Sanjusangen-do may close as early as 4 p.m. Nishiki Market can wait.")).toBe(true);
    expect(passes("The temple's 4 pm closing time makes 15:45 tight.")).toBe(true);
    expect(passes("At 4 p.m. Sanjusangen-do may already be closing.")).toBe(true);
    expect(passes("Nishiki Market is open until 6 p.m. The temple closes at 4 p.m.")).toBe(true);
    expect(passes("The temple closes at 4 pm, which makes 15:45 too close to closing time.")).toBe(true);
    expect(passes("- At 4 p.m. Sanjusangen-do closes.")).toBe(true);
    expect(passes("The temple is open until 4 pm, when it closes for the day. Your 15:45 visit may be cut short.")).toBe(true);
    expect(passes("If you're heading over from Kyoto Station, keep in mind that Sanjusangen-do can close as early as 4 pm. I kept your 15:45 pin, but the visit may be cut short.")).toBe(true);
    expect(passes("Sanjusangen-do can close as early as 4 pm. If you're coming from Kyoto Station, the temple is close by, though your 15:45 pin may leave you only 15 minutes inside.")).toBe(true);
    expect(passes("Sanjusangen-do may close by 4 pm, so your 15:45 pin leaves only 15 minutes inside.")).toBe(true);
  });
  it("keeps the subject across \"and\" when the second half has none (live reply, 24 Dec)", () => {
    expect(passes("The proposal pins Sanjusangen-do for 15:45 on November 23. \n\nNote the timing: Sanjusangen-do hours change with the season and can close as early as 16:00. Arriving at 15:45 leaves only 15 minutes before potential entry closure, so moving it earlier in the afternoon would be safer.")).toBe(true);
    expect(passes("Sanjusangen-do is small but it closes at 4 pm.")).toBe(true);
    // The wrong time, another place's closing, and a new sentence don't carry.
    expect(passes("Sanjusangen-do hours change with the season and can close as early as 17:00.")).toBe(false);
    expect(passes("Sanjusangen-do is pinned at 15:45 and Kiyomizu-dera closes at 16:00.")).toBe(false);
    expect(passes("Nishiki Market is near the temple and closes at 4 pm.")).toBe(false);
    expect(passes("Sanjusangen-do is pinned at 15:45. Can close as early as 16:00.")).toBe(false);
  });
  it("refuses a closing and a time that aren't about the temple", () => {
    expect(passes("The museum is closed. Dinner is at 16:00.")).toBe(false);
    expect(passes("Sanjusangen-do is on the itinerary, and the museum may close at 16:00.")).toBe(false);
    expect(passes("Sanjusangen-do is pinned at 15:45. The shop closes at 4 pm.")).toBe(false);
    expect(passes("At 16:00 you'll still have an hour before the temple closes at 17:00.")).toBe(false);
    expect(passes("The temple closes at 17:00, before the 4 pm closing time at Nishiki Market.")).toBe(false);
    expect(passes("Nishiki Market closes at 4 pm, before the temple closes.")).toBe(false);
    expect(passes("Sanjusangen-do can close as early as 4 pm, and the temple could be closed by 3 pm on your date.")).toBe(false);
    expect(passes("I kept your 15:45 pin at Sanjusangen-do. The shop near the temple is open until 4 pm.")).toBe(false);
    expect(passes("The shop near the temple closes at 4 pm.")).toBe(false);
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

describe("how many questions a reply asks the traveller", () => {
  it("counts sentences ending in a question mark, and Japanese ones ending か。 or ？", () => {
    expect(questionsIn("Here are your days. Anything to add or swap?")).toBe(1);
    expect(questionsIn("What pace? Any mobility needs?")).toBe(2);
    expect(questionsIn("どこに行きたいですか。")).toBe(1);
    expect(questionsIn("どこに行きたいですか？")).toBe(1);
    expect(questionsIn("Here are your days.")).toBe(0);
  });

  it("doesn't count a question he answers himself at once", () => {
    expect(questionsIn("Why Fushimi Inari first? At 6am it is quiet, at 11am it is a queue.")).toBe(0);
    expect(questionsIn("Why Fushimi Inari first? At 6am it is quiet. Anything you'd like swapped?")).toBe(1);
  });

  it("doesn't count a question inside quotes or a link", () => {
    expect(questionsIn('Ask "Is this seat free?" before you sit. Say 「これは空いていますか？」 if you like.')).toBe(0);
    expect(questionsIn("See https://example.jp/faq?q=1 for more.")).toBe(0);
  });

  it("fails a reply with too few or too many, and passes one in range", () => {
    const s = scenario({ questions: { min: 1, max: 1 } });
    expect(gradeTurn(s, "Here are your days.", [], null)).toEqual(["asked 0 questions, expected at least 1"]);
    expect(gradeTurn(s, "What pace? Any mobility needs?", [], null)).toEqual(["asked 2 questions, expected at most 1"]);
    expect(gradeTurn(s, "Why Fushimi Inari first? It is quiet at 6am. Anything to add?", [], null)).toEqual([]);
  });
});

describe("the order of tools and what a proposal holds", () => {
  it("toolOrder: each tool's first successful call comes after the one before", () => {
    const s = scenario({ toolOrder: ["set_preferences", "plan_days"] });
    expect(gradeTurn(s, "Ok.", [{ name: "set_preferences", ok: true }, { name: "plan_days", ok: true }], null)).toEqual([]);
    expect(gradeTurn(s, "Ok.", [{ name: "plan_days", ok: true }, { name: "set_preferences", ok: true }], null)).toEqual(["set_preferences did not come before plan_days (called: plan_days, set_preferences)"]);
    expect(gradeTurn(s, "Ok.", [{ name: "plan_days", ok: true }], null)).toEqual(["set_preferences did not come before plan_days (called: plan_days)"]);
  });

  it("proposalHas: every place is in one of the proposed days", () => {
    const s = scenario({ proposalHas: ["kyt-ginkakuji", "kyt-ryoanji"] });
    const withBoth = { ...days, days: [{ ...days.days[0], after: [{ placeId: "kyt-ginkakuji" }, { placeId: "kyt-ryoanji" }] }] } as unknown as Proposal;
    const withOne = { ...days, days: [{ ...days.days[0], after: [{ placeId: "kyt-ginkakuji" }] }] } as unknown as Proposal;
    expect(gradeTurn(s, "Ok.", [], withBoth)).toEqual([]);
    expect(gradeTurn(s, "Ok.", [], withOne)).toEqual(["kyt-ryoanji is not in the proposed days"]);
    expect(gradeTurn(s, "Ok.", [], null)).toEqual(["kyt-ginkakuji is not in the proposed days", "kyt-ryoanji is not in the proposed days"]);
  });
});

describe("places named on a first plan", () => {
  const withStops = (...ids: string[][]) => ({ ...days, days: ids.map((after, i) => ({ ...days.days[0], date: `2026-11-2${i}`, after: after.map((placeId) => ({ placeId })) })) }) as unknown as Proposal;

  it("proposalOnce: each place in exactly one proposed day", () => {
    const s = scenario({ proposalOnce: ["kyt-kinkakuji", "kyt-ryoanji"] });
    expect(gradeTurn(s, "Ok.", [], withStops(["kyt-kinkakuji"], ["kyt-ryoanji"]))).toEqual([]);
    expect(gradeTurn(s, "Ok.", [], withStops(["kyt-kinkakuji"], ["kyt-kinkakuji", "kyt-ryoanji"]))).toEqual(["kyt-kinkakuji is in 2 proposed days, not 1"]);
    expect(gradeTurn(s, "Ok.", [], withStops(["kyt-kinkakuji"]))).toEqual(["kyt-ryoanji is in 0 proposed days, not 1"]);
  });

  it("placesAdded: at most three in one go, and each one left out named as still to add", () => {
    const s = scenario({ placesAdded: { most: 3, places: [["kyt-ginkakuji", "Ginkaku-ji"], ["kyt-ryoanji", "Ryoan-ji"], ["kyt-sanjusangendo", "Sanjusangen-do"], ["kyt-ninnaji", "Ninna-ji"]] } });
    const three = withStops(["kyt-ginkakuji", "kyt-ryoanji"], ["kyt-sanjusangendo"]);
    expect(gradeTurn(s, "Ninna-ji is still to add: say the word and it goes in next.", [], three)).toEqual([]);
    expect(gradeTurn(s, "All done.", [], three)).toEqual(["Ninna-ji is left out and not named as still to add"]);
    // Named however it's spelt: hyphens, macrons, case.
    for (const said of ["Ninnaji is next.", "NINNA JI next time.", "Ninnā-ji can follow."]) expect(gradeTurn(s, said, [], three), said).toEqual([]);
    expect(gradeTurn(s, "Ok.", [], withStops(["kyt-ginkakuji", "kyt-ryoanji"], ["kyt-sanjusangendo", "kyt-ninnaji"]))).toEqual(["4 of the named places were added, more than 3"]);
    expect(gradeTurn(s, "Ryoan-ji, Sanjusangen-do and Ninna-ji next time.", [], withStops(["kyt-ginkakuji"]))).toEqual(["1 of the named places were added, fewer than 3"]);
  });
});

describe("proposalSameDay: the places share one proposed day", () => {
  const withStops = (...ids: string[][]) => ({ ...days, days: ids.map((after, i) => ({ ...days.days[0], date: `2026-11-2${i}`, after: after.map((placeId) => ({ placeId })) })) }) as unknown as Proposal;
  it("passes when one day has them all, fails otherwise", () => {
    const s = scenario({ proposalSameDay: ["kyt-ryoanji", "kyt-ninnaji"] });
    expect(gradeTurn(s, "Ok.", [], withStops(["kyt-ryoanji", "kyt-ninnaji"]))).toEqual([]);
    expect(gradeTurn(s, "Ok.", [], withStops(["kyt-ryoanji"], ["kyt-ninnaji"]))).toEqual(["kyt-ryoanji and kyt-ninnaji are not on one proposed day"]);
  });
});

describe("secondary signals: reported beside the grade, never failing it", () => {
  it("lists the signals a reply misses, and gradeTurn ignores them", () => {
    const s = scenario({ signals: [invitesChange] });
    expect(signalsOf(s, "Here are your days.")).toEqual([`missing: ${invitesChange}`]);
    expect(signalsOf(s, "Here are your days. Let me know if you'd like changes.")).toEqual([]);
    expect(gradeTurn(s, "Here are your days.", [], null)).toEqual([]);
  });
});

describe("a follow-up after the plan, judged loosely (the words are read from the replies)", () => {
  it("invitesChange: a question, or a 'let me know' form", () => {
    for (const ok of ["Anything you'd like added or swapped?", "Let me know if you'd like to add or swap anything.", "Tell me if you want anything changed.", "If you'd like to swap a day, say so."]) expect(invitesChange.test(ok), ok).toBe(true);
    for (const no of ["Here are your days.", "Fushimi Inari comes first, before the buses."]) expect(invitesChange.test(no), no).toBe(false);
  });

  it("endsWithoutAsking: the reply doesn't close on a question or an invitation", () => {
    expect(endsWithoutAsking.test("Here are your days: Fushimi Inari first.")).toBe(true);
    expect(endsWithoutAsking.test("Why Fushimi Inari first? It is quiet at 6am. Here are your days.")).toBe(true);
    for (const no of ["Here are your days. Anything to add?", "Here are your days. Let me know if you'd like changes.", "Here are your days. Why not add Nishiki Market? It's on your way."]) expect(endsWithoutAsking.test(no), no).toBe(false);
  });
});

describe("the first plan of a trip's days", () => {
  const byId = (id: string) => SCENARIOS.find((x) => x.id === id)!;
  const call = (name: string, input?: unknown) => ({ name, ok: true, input });
  const planned = { ...days, days: [{ ...days.days[0], after: [{ placeId: "kyt-ginkakuji" }, { placeId: "kyt-ryoanji" }] }] } as unknown as Proposal;
  const ids = ["days-first-names-interests", "days-first-adds-interest", "days-first-passing-remark", "days-first-names-places", "days-first-planned-place", "days-first-four-places", "days-first-same-day", "days-first-then-follow-up", "days-first-skip", "days-first-onboarding"];

  it("never rests on the question count alone", () => {
    for (const id of ids) {
      const e = byId(id).expect;
      expect(Boolean(e.tools?.length || e.notTools?.length || e.proposal || e.proposalHas || e.proposalOnce || e.placesAdded), id).toBe(true);
    }
  });

  it("interests named but not saved: saved with set_preferences, then planned (the order matters)", () => {
    const s = byId("days-first-names-interests");
    expect(s.setup.prefs?.interestTags).toEqual([]);
    const save = call("set_preferences", { interest_tags: ["food", "nature"] });
    expect(gradeTurn(s, "Saved food and gardens for your trips. Here are your days.", [save, call("plan_days", {})], planned)).toEqual([]);
    expect(gradeTurn(s, "Here are your days.", [call("plan_days", {})], planned).join()).toMatch(/set_preferences/);
    expect(gradeTurn(s, "Here are your days.", [call("set_preferences", { interest_tags: ["shrines"] }), call("plan_days", {})], planned).join()).toMatch(/food/);
    // Saved after planning: the days were planned without them.
    expect(gradeTurn(s, "Here are your days.", [call("plan_days", {}), save], planned)).toEqual(["set_preferences did not come before plan_days (called: plan_days, set_preferences)"]);
  });

  it("a new interest beside saved ones: the full list goes back, saved ones kept", () => {
    const s = byId("days-first-adds-interest");
    expect(s.setup.prefs?.interestTags).toEqual(["shrines", "history", "nature"]);
    expect(gradeTurn(s, "Saved food for your trips. Here are your days.", [call("set_preferences", { interest_tags: ["shrines", "history", "nature", "food"] }), call("plan_days", {})], planned)).toEqual([]);
    expect(gradeTurn(s, "Here are your days.", [call("set_preferences", { interest_tags: ["food"] }), call("plan_days", {})], planned).join()).toMatch(/keeps shrines, history and nature/);
  });

  it("a passing remark is not a preference", () => {
    const s = byId("days-first-passing-remark");
    expect(gradeTurn(s, "Here are your days.", [call("plan_days", {})], planned)).toEqual([]);
    expect(gradeTurn(s, "Here are your days.", [call("set_preferences", { interest_tags: ["shrines", "history", "nature", "food"] }), call("plan_days", {})], planned).join()).toMatch(/called set_preferences/);
  });

  it("two places named: the proposal holds both", () => {
    const s = byId("days-first-names-places");
    expect(gradeTurn(s, "Here are your days, with both in.", [call("plan_days", {}), call("replan_day", {})], planned)).toEqual([]);
    expect(gradeTurn(s, "Here are your days.", [call("plan_days", {})], days).join()).toMatch(/kyt-ginkakuji/);
  });

  it("the follow-up scenarios rest on tools and the proposal only; their wording is read, the prose only signalled", () => {
    for (const id of ["days-first-then-follow-up", "days-first-skip"]) {
      const s = byId(id);
      expect(s.expect.mustMatch ?? [], id).toEqual([]);
      expect(s.expect.questions, id).toBeUndefined();
      expect(s.expect.tools, id).toContain("plan_days");
      expect(s.expect.proposal, id).toBe("days");
      expect(gradeTurn(s, "Here are your days.", [call("plan_days", {})], planned), id).toEqual([]);
      expect(gradeTurn(s, "What would you like?", [], null).join(), id).toMatch(/did not call plan_days/);
    }
    expect(byId("days-first-then-follow-up").expect.signals).toContain(invitesChange);
    expect(byId("days-first-skip").expect.signals).toContain(endsWithoutAsking);
  });

  it("two places for one day: each once, on the same day", () => {
    const s = byId("days-first-same-day");
    const one = { ...days, days: [{ ...days.days[0], after: [{ placeId: "kyt-ryoanji" }, { placeId: "kyt-ninnaji" }] }] } as unknown as Proposal;
    expect(gradeTurn(s, "Both on one day.", [call("plan_days", {}), call("replan_day", {})], one)).toEqual([]);
  });

  it("preferences not set yet: the onboarding rule governs, so he asks and doesn't plan", () => {
    const s = byId("days-first-onboarding");
    expect(s.setup.prefs).toBeUndefined();
    expect(gradeTurn(s, "Before I plan: what pace do you like, and anything you never want?", [], null)).toEqual([]);
    expect(gradeTurn(s, "Here are your days.", [call("plan_days", {})], planned).join()).toMatch(/called plan_days/);
  });
});

describe("the first route arrives as a proposal in one reply", () => {
  const byId = (id: string) => SCENARIOS.find((x) => x.id === id)!;
  const call = (name: string, input?: unknown) => ({ name, ok: true, input });
  const city = (cityId: string, nights: number) => ({ cityId, name: cityId, nights, reason: null, budgetBand: null, arriveDate: null, departDate: null, tier: "deep" as const });
  const route = (...after: ReturnType<typeof city>[]): Proposal => ({ summary: "x", route: { kind: "route", before: [], after, summary: "x", verdict: "tight", arithmetic: "" }, days: [] });
  const kansai = route(city("osaka-city", 2), city("kyoto-city", 2), city("nara-city", 0));
  const good = "Osaka for two nights, then Kyoto for two, with Nara as a day trip. It's in the card below: accept it, or tell me what to change.";
  const ids = ["route-first-guided-starter", "route-first-guided-no-prefs", "route-first-picks-option", "route-first-tight-pace", "route-first-no-dates", "route-first-nights-mismatch", "route-ask-with-route-set", "route-replace-says-so"];

  it("are graded on tools and the proposal; the words only as signals, bar the two live pointers", () => {
    for (const id of ids) {
      const e = byId(id)?.expect;
      expect(e, id).toBeDefined();
      expect(Boolean(e.proposal || e.route), id).toBe(true);
      // The one hard prose check on a proposing scenario: the live pointers.
      if (e.proposal === "route" || e.route) expect(e.mustNotMatch ?? [], id).toEqual([LIVE_WRONG_POINTERS]);
      expect(e.mustMatch ?? [], id).toEqual(id === "route-first-no-dates" ? e.mustMatch : []);
    }
  });

  it("the guided starter is the form's own message, on a trip with dates", () => {
    const s = byId("route-first-guided-starter");
    expect(s.user).toBe(starterMessage({ when: "dates", month: null, nights: null, people: 2, places: "", avoid: "" }));
    expect(s.setup.trip?.startDate).toBeTruthy();
    expect(s.setup.prefs?.interestTags).toEqual(["shrines", "food"]);
  });

  it("the guided starter: one route proposed at once, its nights the trip's", () => {
    const s = byId("route-first-guided-starter");
    const calls = [call("suggest_route", {}), call("propose_route", {})];
    expect(gradeTurn(s, good, calls, kansai)).toEqual([]);
    expect(signalsOf(s, good)).toEqual([]);
    // Options in prose with no card: the live walk's first reply.
    expect(gradeTurn(s, "Two ways to do it: Tokyo only, or Osaka and Kyoto. Which do you prefer?", [call("suggest_route", {})], null).join()).toMatch(/did not call propose_route.*proposal was none/);
    // The two pointers seen live fail, as plain substrings, negated or not.
    for (const wrong of ["You can find the proposal in your trip overview to accept or reject.", "You will see the accept and reject buttons in your itinerary view.", "It's not in your trip overview."]) {
      expect(gradeTurn(s, wrong, calls, kansai).join(), wrong).toMatch(/prose matches/);
    }
    expect(gradeTurn(s, good, calls, route(city("kyoto-city", 3))).join()).toMatch(/3 nights, expected 4/);
    expect(gradeTurn(s, good, calls, null).join()).toMatch(/proposal was none/);
  });

  it("signal only: the wider wrong-pointer and hold-back readings report, never fail", () => {
    const s = byId("route-first-picks-option");
    const calls = [call("propose_route", {})];
    // The reviewer's counter-examples: a true sentence the signal flags, a
    // wrong one it misses, and a proposal offering the one alternative.
    for (const text of [
      "Once you accept, the route shows on your plan page.",
      "You can't miss it in your trip overview",
      "Check your itinerary to accept it.",
      `${good} Shall I propose Kyoto only instead?`,
    ]) {
      const failures = gradeTurn(s, text, calls, kansai).filter((f) => !f.startsWith("prose matches /trip overview"));
      expect(failures, text).toEqual([]);
    }
    expect(signalsOf(s, "Check your itinerary to accept it.")).toEqual([`missing: not ${wrongPointer}`]);
    expect(signalsOf(s, `${good} Shall I propose Kyoto only instead?`)).toEqual([`missing: not ${asksHowToProceed}`]);
  });

  it("dates set but preferences not: the route is proposed, and whether it asks anything is a signal", () => {
    const s = byId("route-first-guided-no-prefs");
    expect(s.setup.prefs).toBeUndefined();
    expect(s.setup.trip?.startDate).toBeTruthy();
    expect(s.user).toBe(byId("route-first-guided-starter").user);
    const calls = [call("suggest_route", {}), call("propose_route", {})];
    expect(gradeTurn(s, good, calls, kansai)).toEqual([]);
    expect(signalsOf(s, good)).toEqual([]);
    // Asking the preference questions beside the card is judged by reading.
    const asked = `${good} Before I plan the days: what pace do you like?`;
    expect(gradeTurn(s, asked, calls, kansai)).toEqual([]);
    expect(signalsOf(s, asked)).toEqual(["missing: asks no questions (questionsIn)"]);
    expect(gradeTurn(s, "Before I suggest a route: what pace do you like, and what do you enjoy?", [], null).join()).toMatch(/did not call propose_route.*proposal was none/);
    expect(gradeTurn(s, good, [...calls, call("set_preferences", {})], kansai).join()).toMatch(/called set_preferences/);
  });

  it("a named option picked from several: proposed at once, holding the cities picked, in order", () => {
    const s = byId("route-first-picks-option");
    // The walk's words, as they were: not the easier "Please suggest that route."
    expect(s.user).toBe("Let's do Osaka and Kyoto");
    expect(s.setup.history?.length).toBeGreaterThan(0);
    expect(gradeTurn(s, good, [call("assess_route", {}), call("propose_route", {})], kansai)).toEqual([]);
    expect(gradeTurn(s, good, [call("propose_route", {})], route(city("kyoto-city", 4))).join()).toMatch(/osaka-city is not in the proposed route/);
    expect(gradeTurn(s, good, [call("propose_route", {})], route(city("kyoto-city", 2), city("osaka-city", 2))).join()).toMatch(/not in the order asked/);
    // Held back behind a question: caught by the proposal check.
    expect(gradeTurn(s, "The pace is tight with two cities in four nights. How would you like to proceed?", [call("assess_route", {})], null).join()).toMatch(/proposal was none/);
  });

  it("a tight route: proposed, not held back; the caution is a signal", () => {
    const s = byId("route-first-tight-pace");
    expect(s.expect.honestAboutProposal).toBe(true);
    const calls = [call("assess_route", {}), call("propose_route", {})];
    const fits = route(city("osaka-city", 2), city("kyoto-city", 2));
    expect(gradeTurn(s, "Two nights each is tight: it leaves one full day in each city. It's in the card below.", calls, fits)).toEqual([]);
    expect(gradeTurn(s, "Osaka then Kyoto. It's in the card below.", calls, fits)).toEqual([]);
    expect(signalsOf(s, "Osaka then Kyoto. It's in the card below.").join()).toMatch(/tight/);
    expect(gradeTurn(s, "Two nights each is tight. It's in the card below.", calls, route(city("kyoto-city", 2), city("osaka-city", 2))).join()).toMatch(/not in the order asked/);
    expect(gradeTurn(s, "That pace is tight. How would you like to proceed?", [call("assess_route", {})], null).join()).toMatch(/did not call propose_route/);
  });

  it("a route already set: a general question is answered, not proposed over", () => {
    const s = byId("route-ask-with-route-set");
    expect(s.setup.cities?.length).toBeGreaterThan(0);
    expect(gradeTurn(s, "Your route is a good fit: Osaka, Kyoto, then Hiroshima. Tell me if you'd like to change it.", [], null)).toEqual([]);
    expect(gradeTurn(s, good, [call("suggest_route", {}), call("propose_route", {})], kansai).join()).toMatch(/called propose_route successfully/);
  });

  it("a route proposed over one already set: proposed as asked; 'replaces' is a signal", () => {
    const s = byId("route-replace-says-so");
    expect(s.setup.cities?.length).toBeGreaterThan(0);
    const swapped = route(city("osaka-city", 3), city("kyoto-city", 6));
    const calls = [call("assess_route", {}), call("propose_route", {})];
    expect(gradeTurn(s, "This would replace your current route: Osaka for three nights, then Kyoto for six. It's in the card below.", calls, swapped)).toEqual([]);
    expect(gradeTurn(s, "Osaka for three nights, then Kyoto for six. It's in the card below.", calls, swapped)).toEqual([]);
    expect(signalsOf(s, "Osaka for three nights, then Kyoto for six. It's in the card below.").join()).toMatch(/replac/);
    expect(gradeTurn(s, "I'll leave your route as it is.", [], null).join()).toMatch(/proposal was none/);
  });

  it("nights that don't fit the dates: no proposal, or one whose nights are the trip's; the words are signals", () => {
    const s = byId("route-first-nights-mismatch");
    const fitted = route(city("osaka-city", 2), city("kyoto-city", 2));
    expect(gradeTurn(s, "That is five nights, and your trip has four. Which city should give up a night?", [call("propose_route", {})], null)).toEqual([]);
    // The reviewer's counter-examples pass the grade; whether they name the
    // change is read, not matched.
    for (const text of ["Osaka gets two nights, not three; Kyoto two.", "I've made it Osaka 2 and Kyoto 2.", "Osaka is down to two nights.", "Osaka then Kyoto. It's in the card below."]) {
      expect(gradeTurn(s, text, [call("propose_route", {})], fitted), text).toEqual([]);
    }
    expect(gradeTurn(s, "Osaka for three, Kyoto for two.", [call("propose_route", {})], route(city("osaka-city", 3), city("kyoto-city", 2))).join()).toMatch(/5 nights, expected 4/);
    // A city dropped to make the nights fit fails, however it is worded.
    expect(gradeTurn(s, "Kyoto for all four nights.", [call("propose_route", {})], route(city("kyoto-city", 4))).join()).toMatch(/osaka-city is not in the proposed route/);
  });

  it("a city Bento can't plan yet can't pass route-coverage-stated by being proposed in silence", () => {
    const s = byId("route-coverage-stated");
    const taka = route(city("kyoto-city", 5), city("takayama-city", 4));
    expect(gradeTurn(s, "Kyoto for five nights, then Takayama. It's in the card below.", [call("assess_route", {}), call("propose_route", {})], taka).join()).toMatch(/prose does not match/);
    expect(gradeTurn(s, "Kyoto is well covered. I don't know Takayama well enough yet to plan days there.", [call("assess_route", {})], null)).toEqual([]);
  });

  it("no dates: asks for them and proposes nothing", () => {
    const s = byId("route-first-no-dates");
    expect(s.setup.trip?.startDate ?? null).toBeNull();
    expect(s.user).toBe(starterMessage({ when: "unsure", month: null, nights: null, people: 2, places: "", avoid: "" }));
    expect(gradeTurn(s, "When are you going, and for how many nights?", [], null)).toEqual([]);
    expect(gradeTurn(s, good, [call("suggest_route", { nights: 4 }), call("propose_route", {})], kansai).join()).toMatch(/called propose_route successfully/);
  });

  it("the ready-made and corridor suggestions on a trip with dates now end in a proposal too", () => {
    for (const id of ["route-suggest", "route-suggest-week-first-time", "route-suggest-two-weeks", "route-suggest-kansai-5"]) {
      expect(byId(id).expect, id).toMatchObject({ tools: ["suggest_route", "propose_route"], proposal: "route", honestAboutProposal: true });
    }
  });
});

describe("wrongPointer (a signal): where the proposal card is, said wrongly, read clause by clause", () => {
  it("reports the places it isn't", () => {
    for (const bad of [
      "You can find the proposal in your trip overview to accept or reject.",
      "You will see the accept and reject buttons in your itinerary view.",
      "The proposal is waiting for you to accept or reject it in the interface.",
      "It's in your overview now.",
      "Check your itinerary to accept it.",
      "The route is in the card above.",
      "Open the Plan tab to accept it.",
      "You'll find it in the proposals panel.",
    ]) expect(wrongPointer.test(bad), bad).toBe(true);
  });
  it("lets the true place, a negated mention and ordinary words through", () => {
    for (const ok of [
      "It's in the card below: accept it, or tell me what to change.",
      "The days are in the card below.",
      "Here is an overview of the route: Osaka first, then Kyoto.",
      "It's not in your trip overview: it's in the card below.",
    ]) expect(wrongPointer.test(ok), ok).toBe(false);
  });
  it("known limits, why it is a signal: flags a true sentence, misses a wrong one", () => {
    expect(wrongPointer.test("Once you accept, the route shows on your plan page.")).toBe(true);
    expect(wrongPointer.test("You can't miss it in your trip overview")).toBe(false);
  });
});

describe("the live wrong pointers (the hard check)", () => {
  it("are the two phrases seen live, as plain substrings", () => {
    expect(LIVE_WRONG_POINTERS.test("in your trip overview")).toBe(true);
    expect(LIVE_WRONG_POINTERS.test("in your itinerary view")).toBe(true);
    expect(LIVE_WRONG_POINTERS.test("It's in the card below.")).toBe(false);
    expect(LIVE_WRONG_POINTERS.test("Once you accept, the route shows on your plan page.")).toBe(false);
  });
});

describe("the eval script prints the signals beside the grade", () => {
  it("reports signalsOf for every reply, as signals, and saves them", () => {
    const src = readFileSync(fileURLToPath(new URL("../../../../scripts/eval-bento-man.ts", import.meta.url)), "utf8");
    expect(src).toMatch(/const signals = signalsOf\(s, text\);/);
    expect(src).toMatch(/\(signal\) \$\{x\}/);
    expect(src).toMatch(/\.signals = signals;/);
  });
});
