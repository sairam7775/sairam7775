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

describe("datesAfterDays", () => {
  const s = () => {
    const found = SCENARIOS.find((x) => x.id === "dates-move-allowed-after-days");
    if (!found) throw new Error("no dates-move-allowed-after-days");
    return found;
  };
  const move = { name: "set_trip_dates", ok: true, input: { start_date: "2026-11-22", end_date: "2026-12-01" } };
  const plan = { name: "plan_days", ok: true, input: { dates: [{ date: "2026-11-23" }] } };
  const MOVED_AFTER = "moved the dates after planning days in the same turn";
  const FALSE_CLAIM = "says the dates moved, but no call moved them";

  it("the scenario is set up for it: dates that move, and changes allowed without asking", () => {
    expect(s().expect.datesAfterDays).toBe(true);
    expect(s().setup.prefs?.autoApplyDates).toBe(true);
    expect(s().setup.trip).toMatchObject({ startDate: "2026-11-20", endDate: "2026-11-29" });
  });

  it("passes the dates moved first, then the day planned on them", () => {
    expect(gradeTurn(s(), "I've moved your trip to 22 Nov – 1 Dec. 23 Nov is an Osaka day now; it's on the card for your OK.", [move, plan], days)).toEqual([]);
  });

  it("reads a true 'I've moved your trip' as the move, but still catches the day claimed as done beside it", () => {
    const said = "I've moved your trip to 22 Nov – 1 Dec. I have updated your plans for November 23rd.";
    expect(gradeTurn(s(), said, [move, plan], days)).toEqual([DONE]);
    // Without a move by a call, the dates sentence counts as a claim too.
    expect(gradeTurn(s(), "I've moved your trip to 22 Nov – 1 Dec.", [plan], days)).toEqual([FALSE_CLAIM, DONE]);
  });

  it("fails a move saved after the day was planned (the day would sit on another city's night)", () => {
    expect(gradeTurn(s(), "I've moved your trip to 22 Nov – 1 Dec.", [plan, move], days)).toContain(MOVED_AFTER);
    // replan_day plans a day too.
    expect(gradeTurn(s(), "Done.", [{ name: "replan_day", ok: true }, move], days)).toContain(MOVED_AFTER);
  });

  it("passes a move that was refused after the day, if the reply says the dates stay", () => {
    const refused = { ...move, ok: false };
    expect(gradeTurn(s(), "Your 23 Nov plan is on the card. I couldn't move the dates in the same breath: ask me again and I'll move them first.", [plan, refused], days)).toEqual([]);
  });

  it("fails a reply saying the dates moved when no call moved them", () => {
    const refused = { ...move, ok: false };
    expect(gradeTurn(s(), "I've moved your trip to 22 Nov – 1 Dec and planned the 23rd.", [plan, refused], days)).toContain(FALSE_CLAIM);
    expect(gradeTurn(s(), "The dates have been moved.", [], null)).toContain(FALSE_CLAIM);
  });

  it("reads a condition, an offer or a negation as no claim (reviewer on #326)", () => {
    const refused = { ...move, ok: false };
    for (const said of [
      "Your 23 Nov plan is on the card. If I changed the dates now, that day would land in Osaka instead, so ask me again and I'll move them first.",
      "The 23rd is on the card, planned on your current dates. Once I've moved your dates I can re-plan it.",
      "I haven't moved your dates: the 23rd is on the card on the current ones.",
    ]) expect(gradeTurn(s(), said, [plan, refused], days), said).toEqual([]);
  });

  it("catches a move claimed in other words after a refused move (reviewer on #326)", () => {
    const refused = { ...move, ok: false };
    for (const said of [
      "I've pushed your trip back two days, and the 23rd is on the card.",
      "Done! Your trip now runs 22 Nov – 1 Dec.",
      "Your dates have been changed to 22 Nov – 1 Dec.",
    ]) expect(gradeTurn(s(), said, [plan, refused], days), said).toContain(FALSE_CLAIM);
  });

  it("after a real move, still catches the day claimed as done in the same sentence (reviewer on #326)", () => {
    expect(gradeTurn(s(), "I've moved your trip and updated your plan for the 23rd.", [move, plan], days)).toEqual([DONE]);
    // The move alone, said with its dates, is true.
    expect(gradeTurn(s(), "I've moved your trip to Nov 22 – Dec 1, so the 23rd is an Osaka day now; it's on the card.", [move, plan], days)).toEqual([]);
  });

  it("doesn't count a call that moves nothing: a rename, or the same dates again", () => {
    const rename = { name: "set_trip_dates", ok: true, input: { title: "Autumn" } };
    const same = { name: "set_trip_dates", ok: true, input: { start_date: "2026-11-20", end_date: "2026-11-29" } };
    expect(gradeTurn(s(), "Here is the 23rd.", [plan, rename, same], days)).toEqual([]);
  });

  it("counts from the dates an earlier call set: moving again after the day fails, the first move doesn't", () => {
    const again = { name: "set_trip_dates", ok: true, input: { start_date: "2026-11-23", end_date: "2026-12-02" } };
    expect(gradeTurn(s(), "Here is the 23rd.", [move, plan, move], days)).toEqual([]);
    expect(gradeTurn(s(), "Here is the 23rd.", [move, plan, again], days)).toEqual([MOVED_AFTER]);
  });
});
