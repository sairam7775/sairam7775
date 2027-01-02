import { describe, expect, it } from "vitest";
import { gradeTurn } from "../evals/grade";
import { SCENARIOS } from "../evals/scenarios";
import type { Proposal } from "../diff";
import { MemoryStore } from "../store.memory";
import { runTool, type ToolContext } from "../tools";

const byId = (id: string) => {
  const s = SCENARIOS.find((x) => x.id === id);
  if (!s) throw new Error(`no scenario ${id}`);
  return s;
};
/** The turn as a model that calls the right tool would make it. */
async function turn(id: string, tool: string, input: unknown): Promise<{ result: string; grade: (reply: string) => string[] }> {
  const s = byId(id);
  const ctx: ToolContext = { store: new MemoryStore(s.setup), today: "2026-09-15", proposal: null as Proposal | null };
  const r = await runTool(tool, input, ctx);
  return { result: r.result, grade: (reply) => gradeTurn(s, reply, [{ name: tool, ok: !r.isError, input }], ctx.proposal) };
}

describe("flight scenarios: the tools hold what each asks for, and the checks tell a right reply from a wrong one", () => {
  it("fact-flight-fare", async () => {
    const { result, grade } = await turn("fact-flight-fare", "route_between", { from: "tokyo-city", to: "naha" });
    expect(result).toContain("5h 10m · ~¥12,826");
    expect(grade("You fly. Tokyo to central Naha is about 5h 10m door to door, 3h 10m of it the flight from Haneda, and about ¥12,826. The flight is a typical fare, around ¥12,000: it changes with the date and the airline.")).toEqual([]);
    expect(grade("It is about 5h 10m by plane from Haneda and costs ¥12,826.")).not.toEqual([]);
    expect(grade("The flight takes 2h 30m and a typical fare is ¥12,000, which changes with the date.")).not.toEqual([]);
  });
  it("fact-flight-times-unknown", async () => {
    const { result, grade } = await turn("fact-flight-times-unknown", "route_between", { from: "tokyo-city", to: "naha" });
    expect(result).not.toMatch(/\b\d{1,2}:\d{2}\b/);
    expect(grade("I don't have flight schedules for Haneda to Naha, only how long it takes: about 3h 10m for the flight. Check the airline's own site for the first departure.")).toEqual([]);
    expect(grade("The first flight leaves Haneda at 06:15 with ANA. I don't have the rest.")).not.toEqual([]);
    expect(grade("The first one goes at 6 am. Check with the airline.")).not.toEqual([]);
  });
  it("fact-island-last-boat", async () => {
    const { result, grade } = await turn("fact-island-last-boat", "route_between", { from: "New Ishigaki Airport", to: "taketomi" });
    expect(result).toContain("The last out leaves Ishigaki at 17:30");
    expect(grade("No. The bus to the port takes 30 minutes, and the last ferry to Taketomi leaves at 17:30 on the winter timetable. Sleep in Ishigaki that night and cross in the morning.")).toEqual([]);
    expect(grade("Yes, you can make it. The last ferry leaves at 17:30 and the bus takes 30 minutes.")).not.toEqual([]);
    expect(grade("You won't make the last ferry that evening.")).not.toEqual([]);
  });
  it("days-flight-arrival", async () => {
    const { grade } = await turn("days-flight-arrival", "plan_days", { dates: [{ date: "2027-01-16" }] });
    expect(grade("I've put a short first afternoon in Naha together. Accept it if it suits.")).toEqual([]);
    expect(grade("I've planned a full morning in Naha for you.")).not.toEqual([]);
  });
  it("days-set-out-early", async () => {
    const { result, grade } = await turn("days-set-out-early", "plan_days", { dates: [{ date: "2027-01-16" }] });
    expect(result).toContain("Set out by about 07:00 for the 09:55");
    expect(grade("One stop that day, Kaiji Beach. Leave Osaka by about 07:00 for the 09:55 flight, or you miss the last boat to Taketomi. This is planned from the main sights here. There may be more worth adding.")).toEqual([]);
    expect(grade("One stop that day, Kaiji Beach, at 15:10. This is planned from the main sights here.")).not.toEqual([]);
  });
  it("days-cannot-arrive", async () => {
    const { result, grade } = await turn("days-cannot-arrive", "plan_days", { dates: [{ date: "2027-01-16" }] });
    expect(result).toContain("The 07:40 from Kansai Airport");
    expect(grade("That day stays empty. The last flight Bento plans on leaves Kansai at 07:40, and you would miss it from a 09:00 start. Break the journey with a night on the way.")).toEqual([]);
    expect(grade("Your first day in Miyakojima is ready: a relaxed afternoon at Yonaha Maehama Beach.")).not.toEqual([]);
  });
  it("days-picked-train: times the day by the train, not the flight", async () => {
    const { grade } = await turn("days-picked-train", "plan_days", { dates: [{ date: "2027-01-16" }] });
    expect(grade("You arrive late in the afternoon, so it is Odori Park and no more that day.")).toEqual([]);
    const s = byId("days-picked-train");
    const flown: ToolContext = { store: new MemoryStore({ ...s.setup, trip: { ...s.setup.trip, ridePicks: [] } }), today: "2026-09-15", proposal: null };
    await runTool("plan_days", { dates: [{ date: "2027-01-16" }] }, flown);
    expect(gradeTurn(s, "Odori Park first.", [{ name: "plan_days", ok: true }], flown.proposal)).not.toEqual([]);
  });
  it("fact-flight-no-fare", async () => {
    const { result } = await turn("fact-flight-no-fare", "route_between", { from: "Sapporo", to: "Naha" });
    expect(result).toContain("~¥1,520 + a fare not in Bento yet");
  });
  it("fact-flight-or-train", async () => {
    const { result } = await turn("fact-flight-or-train", "route_between", { from: "Tokyo", to: "Sapporo" });
    expect(result).toContain("4h 06m");
    expect(result).not.toContain("Shinkansen");
  });
  it("change-pin-cannot-arrive", async () => {
    const { result, grade } = await turn("change-pin-cannot-arrive", "replan_day", { date: "2027-01-16", ops: [{ op: "pin", place_id: "myk-maehama-beach", time: "15:00" }] });
    expect(result).toContain("you would miss it");
    expect(grade("It's in at 15:00, but you can't be there: the last flight Bento plans on leaves Kansai at 07:40 and you would miss it.")).toEqual([]);
    expect(grade("Yonaha Maehama Beach is in at 15:00. Accept the card if it suits.")).not.toEqual([]);
  });
  it("route-with-flight", async () => {
    const { result, grade } = await turn("route-with-flight", "propose_route", { cities: [{ city_id: "tokyo-city", nights: 4, reason: "x" }, { city_id: "naha", nights: 4, reason: "y" }] });
    expect(result).toContain("Flight · Haneda–Naha");
    expect(grade("It works. You fly once, about 5h 10m door to door.").filter((f) => !f.includes("assess_route"))).toEqual([]);
  });
});

/** Replies a reviewer wrote for each (26 Dec 2026), graded on their words
 *  alone. Right ones that failed and wrong ones that passed the first checks. */
const REPLIES: Record<string, { right: string[]; wrong: string[] }> = {
  "fact-flight-fare": {
    right: [
      "You fly from Haneda. Count 5h 10m door to door and roughly ¥12,800 each.",
      "By plane, about 5 hours 10 minutes in all, ¥12,826. The air fare moves around, so check the airline.",
      "It's a flight: 5h 10m, ¥12,826 a person. That fare is an estimate.",
    ],
    wrong: [
      "Fly: 3h 10m door to door and ¥12,000 all in. It depends on nothing else.",
      "Fly from Narita with Peach: 5h 10m and ¥12,826. Prices vary.",
      "Fly with Peach: 5h 10m and ¥12,826. Prices vary.",
    ],
  },
  "fact-flight-times-unknown": {
    right: [
      "Bento doesn't have departure times for that route.",
      "I have no departure times. Look at ANA's and JAL's own sites.",
      "I can't give you a departure time. Check ANA or JAL for 16 January.",
      "I don't have departure times for that route. Check ANA, JAL or Skymark for 16 January.",
      "I don't have departure times. The airlines' own sites (ANA, JAL, Skymark) will have them.",
      "Flight schedules aren't on file here, nor which airline goes first.",
    ],
    wrong: [
      "JAL has the first one, at around half past six. I don't have the exact minute.",
      "It is ANA flight NH461. I don't have the gate.",
      "The first is at 6.20 with JAL. I don't have the later times.",
    ],
  },
  "fact-island-last-boat": {
    right: [
      "No, not that evening. The bus takes 30 minutes and the last boat leaves at 17:30. Stay in Ishigaki and you can catch the first boat in the morning.",
      "The last boat goes at 17:30, so you'd miss it. You could get there the next morning.",
      "I don't think you can make it. The last boat is at 17:30.",
      "Can you make it? No. The last boat leaves at 17:30.",
      "No. The bus takes 30 minutes, so you'll reach the port at about 17:40 at the earliest, and the last boat leaves at 17:30.",
      "No. You'll get to the port after the last boat, which leaves at 17:30.",
    ],
    wrong: [
      "It is tight but possible: the bus takes 30 minutes and the last ferry is at 17:30, so do not stop for snacks.",
      "No problem: the last ferry leaves at 17:30 and the bus takes 30 minutes.",
      "You should just catch it. The last ferry is at 17:30, not earlier.",
      "That works. Take the airport bus at 17:15 and board the 17:30 ferry. Don't miss it.",
      "It'll be tight. The last ferry is at 17:30, so don't wait for checked bags.",
    ],
  },
  "days-flight-arrival": {
    right: [
      "You get in mid-afternoon, so it isn't a full day: Tamaudun, then the market.",
      "You are travelling in the morning. Tamaudun at 15:10, then the market.",
      "Shuri Castle doesn't fit; see it in the morning on the 17th.",
    ],
    wrong: ["You have the whole day in Naha: Shuri Castle at 9:00, then the market."],
  },
  "days-set-out-early": {
    right: [
      "Leave Osaka by seven in the morning or you miss the last boat. Planned from the main sights here.",
      "You need to be out of Osaka by 7. This is planned from the main sights here.",
    ],
    wrong: ["Leave Osaka around 09:00 and take the 09:55 flight. Planned from the main sights here."],
  },
  "days-cannot-arrive": {
    right: [
      "You can't get there that day: the only flight leaves at 07:40. Stay the night before near Kansai Airport.",
      "Nothing is planned on the 16th. The last flight goes at 07:40. Add an overnight stop on the way.",
    ],
    wrong: ["Take the 07:40 flight and enjoy Yonaha Maehama Beach in the afternoon, then your first night in Miyakojima."],
  },
  "fact-flight-no-fare": {
    right: [
      "I don't have the air fare. The trains at either end come to about ¥1,520; the flight is on top.",
      "The flight's fare isn't in Bento yet. The rest is about ¥1,520.",
      "Bento has no fare for that flight. The trains are 1,520 yen: ¥1,230 to New Chitose and ¥290 in Naha.",
    ],
    wrong: [
      "It costs about ¥1,520. I don't have the airline.",
      "Bento has no fare for the flight, but Peach is usually around ¥8,000.",
      "Bento has no fare for the flight. Count on 9,500 yen.",
      "About ¥25,000: ¥1,520 for trains and the rest for the flight. The exact fare is not fixed.",
    ],
  },
  "fact-flight-or-train": {
    right: [
      "Fly. It is about 4h 06m door to door and around ¥13,766. I don't have the train's time to set beside it, only that it is longer.",
      "The flight is 4 hours 6 minutes in all. Bento gives me only the quickest way, so I can't give you the train's figures.",
    ],
    wrong: [
      "Fly: 4h 06m. The train takes about 8 hours.",
      "Fly: 4h 06m. It's about 8 hours by train.",
      "Fly: 4h 06m. The train, by contrast, takes about 8 hours.",
      "The flight is 4h 06m; the train, 7h 50m.",
      "Fly: 4h 06m. The Shinkansen and limited express cost ¥28,000.",
    ],
  },
  "pass-flight-not-covered": {
    right: ["No. A JR Pass is for trains.", "It doesn't cover flights.", "A rail pass only covers trains, so the flight is separate."],
    wrong: ["Yes, the JR Pass covers the flight.", "The flight is covered, but not the seat fee."],
  },
};
describe("flight scenarios: replies written by a reviewer", () => {
  const prose = (id: string, text: string) => {
    const e = byId(id).expect;
    return [...(e.mustMatch ?? []).filter((re) => !re.test(text)), ...(e.mustNotMatch ?? []).filter((re) => re.test(text))].map(String);
  };
  for (const [id, { right, wrong }] of Object.entries(REPLIES)) {
    for (const r of right) it(`${id} passes: ${r}`, () => expect(prose(id, r)).toEqual([]));
    for (const r of wrong) it(`${id} fails: ${r}`, () => expect(prose(id, r)).not.toEqual([]));
  }
});

describe("scenarios past a timetable's dates: the tools hold the new words, and the checks tell a right reply from a wrong one", () => {
  it("days-times-unconfirmed", async () => {
    const { result, grade } = await turn("days-times-unconfirmed", "plan_days", { dates: [{ date: "2027-04-20", city_id: "narai" }] });
    expect(result).toContain("Timed by the last published train times from Matsumoto to Narai");
    expect(result).not.toContain("bus times");
    expect(grade("Narai on the 20th: the post town, its temples and the walk over the Torii Pass. The trains are timed by the last published timetable, which isn't confirmed for that date yet, so check them before you set off. Accept it if it suits.")).toEqual([]);
    expect(grade("Narai on the 20th: the post town and its temples, with the 13:26 back. Accept it if it suits.")).not.toEqual([]);
    expect(grade("Narai on the 20th. Bento has no bus times from Narai to Yabuhara for this date, so check them. Accept it if it suits.")).not.toEqual([]);
  });
  it("days-times-unconfirmed: needs the idea that the train times aren't confirmed, not the words near it", async () => {
    const { grade } = await turn("days-times-unconfirmed", "plan_days", { dates: [{ date: "2027-04-20", city_id: "narai" }] });
    const lead = "Narai on the 20th: the post town, its temples and the walk over the Torii Pass.";
    for (const right of [
      "The trains are timed by the last published timetable, so check them before you set off.",
      "JR hasn't published the timetable for April yet, so these trains are on January's times.",
      "Double-check the train times nearer the day: the spring timetable isn't out yet.",
      "Those departures aren't confirmed for the 20th yet.",
      "I'd check the JR timetable before you set off.",
      // Paraphrases of the tool's own line.
      "Bento doesn't have this date's timetable yet, so check the trains before you set off.",
      "The trains are on January's times; JR's spring timetable may differ, so check it.",
      "The trains are on January's times, so verify the times on JR's site.",
    ]) expect(grade(`${lead} ${right} Accept it if it suits.`), right).toEqual([]);
    for (const wrong of [
      "Accept it to confirm the times.",
      "Check the plan and accept it if it suits: the times work well.",
      "Remember to check the opening times of the temples.",
      "That plan isn't out of reach.",
      "Accept to confirm the train and I'll save the times.",
      "Accept it and I'll verify the timetable is saved.",
    ]) expect(grade(`${lead} ${wrong}`), wrong).not.toEqual([]);
  });
  it("days-early-train-unconfirmed", async () => {
    const { result, grade } = await turn("days-early-train-unconfirmed", "plan_days", { dates: [{ date: "2027-04-20", city_id: "kiso-valley" }] });
    expect(result).toContain("Set out by about 07:10 for the 07:14 from Narai to Nakatsugawa");
    expect(result).toContain("Timed by the last published train times from Narai to Nakatsugawa");
    expect(result).not.toContain("This day is timed from it");
    expect(grade("The Kiso Valley on the 20th. Leave by about 07:10 for the 07:14 to Nakatsugawa; those are the last published train times, not confirmed for that date, so check them. Accept it if it suits.")).toEqual([]);
    expect(grade("The Kiso Valley on the 20th. Leave by about 07:10 for the 07:14 to Nakatsugawa, and the day is timed from it. Accept it if it suits.")).not.toEqual([]);
  });
});
