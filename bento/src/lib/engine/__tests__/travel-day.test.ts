import { describe, expect, it } from "vitest";
import { buildGraph } from "@/lib/transit/graph";
import { stations, edges } from "@/lib/transit/seed";
import { placeSeeds } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { DAY_BUDGET_MINUTES } from "@/lib/types";
import { copy } from "@/copy";
import { assessRoute, CITY_HUBS, hubFor, type CityFacts } from "../route";
import { savedDayProblems } from "../fit";
import { planDay } from "../schedule";
import { planTrip } from "../trip";
import { travelFromGraph } from "../travel";
import { cityTrainMinutes, MOVE_ALLOWANCE_MIN, travelDayMoves, travelDayOrigins, travelDayStart, travelMove, UNKNOWN_TRAIN_MIN } from "../travel-day";
import type { PlaceInput } from "../types";
import { owner } from "../__fixtures__/kyoto";
import { travelMoveLine } from "@/lib/bento-man/trip-view";

const graph = buildGraph(stations, edges);
const travel = travelFromGraph(graph);
const placesByCity: Record<string, PlaceInput[]> = {};
for (const p of placeSeeds.flatMap((s) => s.places)) (placesByCity[p.city] ??= []).push(seedToPlaceInput(p));
const trainMinutes = cityTrainMinutes(graph);
// The owner rises early (crowd tolerance 0.15): the usual start is 07:00.
const USUAL_START = 7 * 60;
const FULL = DAY_BUDGET_MINUTES[owner.pace];

describe("travelDayOrigins", () => {
  it("marks the arrival date of every stay after the first with the stay before it, and nothing else", () => {
    const route = [
      { cityId: "osaka-city", nights: 2 },
      { cityId: "kyoto-city", nights: 2 },
      { cityId: "nara-city", nights: 0 },
      { cityId: "hiroshima-city", nights: 1 },
    ];
    const origins = travelDayOrigins("2026-11-24", route, "2026-11-29");
    // Not the first day (arriving in Japan is another question), and the
    // day trip to Nara has no date of its own: it is not a move.
    expect([...origins]).toEqual([["2026-11-26", "osaka-city"], ["2026-11-28", "kyoto-city"]]);
  });

  it("has no travel days without a start date, or with one stay", () => {
    expect(travelDayOrigins(null, [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 2 }]).size).toBe(0);
    expect(travelDayOrigins("2026-11-24", [{ cityId: "kyoto-city", nights: 3 }, { cityId: "nara-city", nights: 0 }]).size).toBe(0);
  });
});

describe("travelDayStart", () => {
  const move = travelMove("osaka-city", 13);
  it("is the usual start plus the move when nothing is kept", () => {
    expect(travelDayStart(null, USUAL_START, move)).toBe(USUAL_START + 73);
    expect(travelDayStart(null, USUAL_START)).toBe(USUAL_START);
  });
  it("keeps a later kept start, and lifts one saved before the move was allowed for", () => {
    expect(travelDayStart(11 * 60, USUAL_START, move)).toBe(11 * 60);
    expect(travelDayStart(USUAL_START, USUAL_START, move)).toBe(USUAL_START + 73);
    expect(travelDayStart(USUAL_START, USUAL_START)).toBe(USUAL_START);
  });
});

describe("cityTrainMinutes", () => {
  it("is the hub-to-hub train a route leg shows", () => {
    const facts = new Map<string, CityFacts>(["osaka-city", "kyoto-city"].map((id) => [id, { id, name: id, tier: "deep", verifiedPlaces: 1, transitNote: null, hubStation: hubFor(id, graph) }]));
    const a = assessRoute([{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 2 }], facts, graph);
    expect(trainMinutes("osaka-city", "kyoto-city")).toBe(a.legs[0].minutes);
    expect(trainMinutes("osaka-city", "nowhere")).toBeNull();
  });

  it("moves an Osaka → Kyoto day by the Special Rapid from Osaka Station, as the leg shows", () => {
    const moveOn = travelDayMoves("2026-11-20", "2026-11-24", [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 2 }], trainMinutes);
    expect(moveOn("2026-11-22", "kyoto-city")).toEqual({ fromCityId: "osaka-city", trainMin: 29, minutes: MOVE_ALLOWANCE_MIN + 29 });
  });
});

describe("planDay on a travel day", () => {
  const day = (move?: ReturnType<typeof travelMove>) =>
    planDay({ date: "2026-11-25", cityId: "kyoto-city", places: placesByCity["kyoto-city"], traveller: owner, travel, move });

  it("starts after the move and holds that much less time", () => {
    const train = trainMinutes("osaka-city", "kyoto-city")!;
    const move = travelMove("osaka-city", train);
    expect(move.minutes).toBe(MOVE_ALLOWANCE_MIN + train);
    const usual = day();
    const moved = day(move);
    expect(usual.budgetMin).toBe(FULL);
    expect(moved.budgetMin).toBe(FULL - move.minutes);
    expect(moved.items[0].startMin).toBeGreaterThanOrEqual(USUAL_START + move.minutes);
    expect(moved.activeMin).toBeLessThan(usual.activeMin);
    // Less time at places too. Not fewer stops: the travel day leaves out
    // Fushimi Inari, off its way, and refills with shorter visits on it.
    const visits = (d: typeof usual) => d.items.reduce((s, i) => s + i.durationMin, 0);
    expect(visits(moved)).toBeLessThan(visits(usual));
    // A known train needs no warning.
    expect(moved.warnings.some((w) => w === copy.plan.warnings.moveUnknown(UNKNOWN_TRAIN_MIN + MOVE_ALLOWANCE_MIN))).toBe(false);
  });

  it("starts at a start given as a clock time, and still takes the move out of the day", () => {
    const move = travelMove("osaka-city", trainMinutes("osaka-city", "kyoto-city"));
    const plan = planDay({ date: "2026-11-25", cityId: "kyoto-city", places: placesByCity["kyoto-city"], traveller: owner, travel, move, dayStartMin: 10 * 60 });
    expect(plan.budgetMin).toBe(FULL - move.minutes);
    expect(plan.startMin).toBeGreaterThanOrEqual(10 * 60);
    expect(plan.startMin).toBeLessThan(10 * 60 + move.minutes);
  });

  it("finds each date's move from the route, for the day's own city", () => {
    const moves = travelDayMoves("2026-11-24", "2026-11-29", [
      { cityId: "osaka-city", nights: 2 },
      { cityId: "kyoto-city", nights: 2 },
      { cityId: "hiroshima-city", nights: 1 },
    ], trainMinutes);
    expect(moves("2026-11-26", "kyoto-city")).toEqual(travelMove("osaka-city", trainMinutes("osaka-city", "kyoto-city")));
    // Himeji on the way: the move from the last stay to Himeji before the
    // day, and (since the one travel rule, `dayTravel`) the ride on to
    // Hiroshima after it, both out of the day. It used to leave the ride on
    // out, so the day was planned longer than the traveller has.
    const there = MOVE_ALLOWANCE_MIN + trainMinutes("kyoto-city", "himeji")!;
    expect(moves("2026-11-28", "himeji")).toEqual({ fromCityId: "kyoto-city", trainMin: trainMinutes("kyoto-city", "himeji"), minutes: there + trainMinutes("himeji", "hiroshima-city")!, beforeMin: there });
    expect(moves("2026-11-25", "osaka-city")).toBeUndefined();
    expect(moves("2026-11-24", "osaka-city")).toBeUndefined();
  });

  it("times a stored day in another city on an arrival date as a day on the way, and a day trip from the bed on any other date", () => {
    const moves = travelDayMoves("2026-11-24", "2026-11-29", [
      { cityId: "osaka-city", nights: 2 },
      { cityId: "kyoto-city", nights: 2 },
      { cityId: "hiroshima-city", nights: 1 },
    ], trainMinutes);
    // Another stay of the route on Kyoto's arrival date (a day saved before
    // the route changed, or a swap). It used to be measured as a whole day;
    // the one travel rule (`dayTravel`) times it as the traveller would go:
    // from Osaka to Hiroshima, then on to Kyoto's bed after the day.
    const toHiroshima = MOVE_ALLOWANCE_MIN + trainMinutes("osaka-city", "hiroshima-city")!;
    expect(moves("2026-11-26", "hiroshima-city")).toEqual({ fromCityId: "osaka-city", trainMin: trainMinutes("osaka-city", "hiroshima-city"), minutes: toHiroshima + trainMinutes("hiroshima-city", "kyoto-city")!, beforeMin: toHiroshima });
    // A day trip on the arrival date: the move is to it from the last stay,
    // and (newly) the ride on to Kyoto after it.
    const toNara = MOVE_ALLOWANCE_MIN + trainMinutes("osaka-city", "nara-city")!;
    expect(moves("2026-11-26", "nara-city")).toEqual({ fromCityId: "osaka-city", trainMin: trainMinutes("osaka-city", "nara-city"), minutes: toNara + trainMinutes("nara-city", "kyoto-city")!, beforeMin: toNara });
    // A day trip on a stay's own date: no move, but its trains there and
    // back (it used to be measured as a whole day).
    const naraThere = trainMinutes("osaka-city", "nara-city")!;
    expect(moves("2026-11-25", "nara-city")).toEqual({ fromCityId: "osaka-city", trainMin: naraThere, minutes: naraThere + trainMinutes("nara-city", "osaka-city")!, beforeMin: naraThere, dayTrip: true });
  });

  it("warns when a named start is before the traveller can arrive", () => {
    const move = travelMove("osaka-city", trainMinutes("osaka-city", "kyoto-city"));
    const arrive = USUAL_START + move.minutes;
    const at = (dayStartMin: number) => planDay({ date: "2026-11-25", cityId: "kyoto-city", places: placesByCity["kyoto-city"], traveller: owner, travel, move, dayStartMin });
    // 07:00 + 89 min (60 + the 29-minute Special Rapid) is 08:29, said to five minutes.
    expect(arrive).toBe(8 * 60 + 29);
    expect(at(8 * 60).warnings).toContain(copy.plan.warnings.beforeArrival("08:00", "08:30"));
    expect(at(10 * 60).warnings.filter((w) => w.includes("08:30"))).toEqual([]);
  });

  it("on a day trip, starts after the train there, takes both trains out of the day, and never speaks of checking out", () => {
    const moves = travelDayMoves("2026-11-24", "2026-11-27", [{ cityId: "kyoto-city", nights: 3 }], trainMinutes);
    const move = moves("2026-11-25", "nara-city")!;
    const there = trainMinutes("kyoto-city", "nara-city")!;
    const back = trainMinutes("nara-city", "kyoto-city")!;
    expect(move).toEqual({ fromCityId: "kyoto-city", trainMin: there, minutes: there + back, beforeMin: there, dayTrip: true });
    const plan = planDay({ date: "2026-11-25", cityId: "nara-city", places: placesByCity["nara-city"], traveller: owner, travel, move });
    expect(plan.budgetMin).toBe(FULL - there - back);
    expect(plan.startMin).toBeGreaterThanOrEqual(USUAL_START + there);
    // A named start before the train gets there: said, in a day trip's words.
    const early = planDay({ date: "2026-11-25", cityId: "nara-city", places: placesByCity["nara-city"], traveller: owner, travel, move, dayStartMin: 7 * 60 });
    const arrive = Math.round((USUAL_START + there) / 5) * 5;
    const hhmm = `${String(Math.floor(arrive / 60)).padStart(2, "0")}:${String(arrive % 60).padStart(2, "0")}`;
    expect(early.warnings).toContain(copy.plan.warnings.beforeDayTripArrival("07:00", hhmm));
    expect(early.warnings).not.toContain(copy.plan.warnings.beforeArrival("07:00", hhmm));
    // A train Bento doesn't know: nothing is counted, as the swap does.
    expect(moves("2026-11-25", "nowhere")).toBeUndefined();
  });

  it("keeps a pin timed before the move, and says the day reaches it late", () => {
    const move = travelMove("osaka-city", trainMinutes("osaka-city", "kyoto-city"));
    const plan = planDay({ date: "2026-11-25", cityId: "kyoto-city", places: placesByCity["kyoto-city"], traveller: owner, travel, move, locked: [{ placeId: "kyt-sanjusangendo", startMin: 8 * 60 }] });
    const pin = plan.items.find((i) => i.placeId === "kyt-sanjusangendo");
    expect(pin?.locked).toBe(true);
    expect(pin!.startMin).toBeGreaterThanOrEqual(USUAL_START + move.minutes);
    expect(plan.warnings.some((w) => w.startsWith("Sanjusangen-do is pinned for 08:00"))).toBe(true);
  });

  it("allows a cautious time for a move with no known train, and says so", () => {
    const move = travelMove("somewhere", null);
    expect(move.minutes).toBe(MOVE_ALLOWANCE_MIN + UNKNOWN_TRAIN_MIN);
    const moved = day(move);
    expect(moved.budgetMin).toBe(FULL - move.minutes);
    expect(moved.warnings).toContain(copy.plan.warnings.moveUnknown(move.minutes));
  });
});

// Review R2 (Codex, 29 Nov 2026): a guessed train anywhere in the date's
// travel is said, as the swap says it, not only a guessed first train.
describe("a day on the way with its ride on unknown", () => {
  const known = (from: string, to: string) => (from === "kyoto-city" && to === "himeji" ? 40 : null);
  const moves = travelDayMoves("2026-11-24", "2026-11-28", [
    { cityId: "kyoto-city", nights: 2 },
    { cityId: "himeji", nights: 0 },
    { cityId: "somewhere", nights: 2 },
  ], known);

  it("counts the guess, keeps the known first train, and marks the move guessed", () => {
    expect(moves("2026-11-26", "himeji")).toEqual({ fromCityId: "kyoto-city", trainMin: 40, minutes: MOVE_ALLOWANCE_MIN + 40 + UNKNOWN_TRAIN_MIN, beforeMin: MOVE_ALLOWANCE_MIN + 40, guessed: true });
  });

  it("warns in the plan, and the card gives no figure", () => {
    const move = moves("2026-11-26", "himeji")!;
    const plan = planDay({ date: "2026-11-26", cityId: "himeji", places: placesByCity["himeji"], traveller: owner, travel, move });
    expect(plan.warnings).toContain(copy.plan.warnings.moveUnknown(move.minutes));
    expect(travelMoveLine(move, "Kyoto")).toBe(copy.trip.travelDay.moveUnknown("Kyoto"));
  });
});

describe("planTrip with travel days", () => {
  // Osaka 2 nights, Kyoto 2 with a Nara day trip, as a ready-made trip lays it out.
  const days = [
    { date: "2026-11-24", cityId: "osaka-city" },
    { date: "2026-11-25", cityId: "osaka-city" },
    { date: "2026-11-26", cityId: "kyoto-city", movingFrom: "osaka-city" },
    { date: "2026-11-27", cityId: "nara-city" },
    { date: "2026-11-28", cityId: "kyoto-city" },
  ];
  const plan = planTrip({ days, traveller: owner, budgetByCity: {}, placesByCity, travel, trainMinutes });
  const move = MOVE_ALLOWANCE_MIN + trainMinutes("osaka-city", "kyoto-city")!;

  it("starts the travel day after the move", () => {
    expect(plan.days[2].budgetMin).toBe(FULL - move);
    expect(plan.days[2].items[0].startMin).toBeGreaterThanOrEqual(USUAL_START + move);
  });

  it("leaves the first day, the other days and the day trip at the usual start and length", () => {
    for (const i of [0, 1, 3, 4]) expect(plan.days[i].budgetMin, days[i].date).toBe(FULL);
    // The days before the move are planned exactly as without it.
    const still = planTrip({ days: days.map((d) => ({ date: d.date, cityId: d.cityId })), traveller: owner, budgetByCity: {}, placesByCity, travel, trainMinutes });
    expect(still.days.slice(0, 2)).toEqual(plan.days.slice(0, 2));
    expect(still.days[2].budgetMin).toBe(FULL);
    // The Nara day trip starts at the usual time: no stop waits for the move.
    expect(plan.days[3].items[0].startMin).toBeLessThan(USUAL_START + move);
  });

  it("does nothing for a day whose city is where the traveller already slept", () => {
    const same = planTrip({ days: [{ date: "2026-11-24", cityId: "kyoto-city", movingFrom: "kyoto-city" }], traveller: owner, budgetByCity: {}, placesByCity, travel, trainMinutes });
    expect(same.days[0].budgetMin).toBe(FULL);
  });
});

describe("a city whose first bus or train in is later than the usual start", () => {
  const route = [{ cityId: "kanazawa", nights: 2 }, { cityId: "shirakawa-go", nights: 0 }];

  const on = (city: string) => travelDayMoves("2027-05-10", "2027-05-12", route, trainMinutes)("2027-05-11", city);

  it("starts no day there before it gets in, kept start or not", () => {
    const move = on("shirakawa-go")!;
    expect(move.notBeforeMin).toBe(565);
    expect(travelDayStart(null, 420, move)).toBe(565);
    expect(travelDayStart(480, 420, move)).toBe(565);
    // Someone who starts later isn't moved.
    expect(travelDayStart(null, 540, move)).toBe(540 + 85);
    expect(on("kanazawa")).toBeUndefined();
  });

  it("plans the first stop after it, unless the traveller names a start", () => {
    const places = placesByCity["shirakawa-go"];
    const day = (extra: object = {}) => planDay({ date: "2027-05-11", cityId: "shirakawa-go", places, travel, move: on("shirakawa-go"),
      traveller: { pace: "packed", interestTags: [], energy: 0.5, crowdTolerance: 0.2, discovery: 0.5, excludes: [], mobility: [], budgetBand: null }, ...extra });
    expect(day().items[0].startMin).toBeGreaterThanOrEqual(565);
    const named = day({ dayStartMin: 510, startNamed: true });
    expect(named.warnings.join(" ")).toContain("09:25");
    expect(named.dayStartMin).toBe(510);
    expect(named.items[0].startMin).toBeLessThan(565);
  });
});

// Codex review, Dec 2026: a bath pinned for 18:00, after the last bus.
describe("a city whose last bus out is early", () => {
  const places = placesByCity["shirakawa-go"];
  const move = () => travelDayMoves("2027-05-10", "2027-05-12", [{ cityId: "kanazawa", nights: 2 }, { cityId: "shirakawa-go", nights: 0 }], trainMinutes)("2027-05-11", "shirakawa-go")!;
  const traveller = { pace: "packed" as const, interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null };

  it("only holds for someone leaving that day", () => {
    expect(move().leaveByMin).toBe(17 * 60 + 30);
    const staying = travelDayMoves("2027-05-10", "2027-05-13", [{ cityId: "kanazawa", nights: 1 }, { cityId: "shirakawa-go", nights: 2 }], trainMinutes);
    expect(staying("2027-05-11", "shirakawa-go")!.leaveByMin).toBeUndefined();
    expect(staying("2027-05-11", "shirakawa-go")!.notBeforeMin).toBe(565);
    expect(staying("2027-05-12", "shirakawa-go")).toBeUndefined();
    // Waking there and spending the day before moving on.
    const on = travelDayMoves("2027-05-10", "2027-05-12", [{ cityId: "shirakawa-go", nights: 1 }, { cityId: "kanazawa", nights: 1 }], trainMinutes)("2027-05-11", "shirakawa-go")!;
    expect([on.leaveByMin, on.notBeforeMin]).toEqual([17 * 60 + 30, undefined]);
  });

  it("chooses no stop that ends after it, even from a late start", () => {
    for (const date of ["2027-05-10", "2027-05-11"]) {
      const day = planDay({ date, cityId: "shirakawa-go", places, travel, traveller, move: move(), dayStartMin: 15 * 60, startNamed: true });
      expect(day.items.length).toBeGreaterThan(0);
      for (const i of day.items) expect(i.endMin, i.placeId).toBeLessThanOrEqual(17 * 60 + 30 - places.find((p) => p.id === i.placeId)!.stationWalkMin!);
    }
  });

  it("keeps a stop the traveller pinned later, with a warning, when planned and when shown", () => {
    const day = planDay({ date: "2027-05-10", cityId: "shirakawa-go", places, travel, traveller, move: move(), locked: [{ placeId: "sgo-yu", startMin: 18 * 60 }] });
    expect(day.items.find((i) => i.placeId === "sgo-yu")?.startMin).toBe(18 * 60);
    expect(day.warnings).toContain(copy.plan.warnings.missesLastRide("Shirakawa-go no Yu", "17:30"));

    const saved = (leaveByMin?: number) => savedDayProblems({ date: "2027-05-10", places: new Map(places.map((p) => [p.id, p])), traveller, moveMin: 170, leaveByMin,
      items: [{ placeId: "sgo-ogimachi", startMin: 900, durationMin: 60 }, { placeId: "sgo-yu", startMin: 1080, durationMin: 60 }, { placeId: "custom:x", startMin: 1020, durationMin: 60, unchecked: true }] });
    const line = copy.plan.fit.missesLastRide("17:30");
    expect(saved(1050).map((p) => p.includes(line))).toEqual([false, true, true]);
    expect(saved().flat()).not.toContain(line);
  });
});

// Codex review, Dec 2026: Daimon Gate until 17:19 on the night of a temple stay.
describe("Koyasan, where the temples want their guests in by 17:00", () => {
  const places = placesByCity.koyasan;
  // The whole way back to the middle of town, the bus from Okunoin included.
  const back = (id: string) => {
    const p = places.find((x) => x.id === id)!;
    return Math.max(p.stationWalkMin!, travel(p, { ...p, id: "hub", category: "station", nearestStation: CITY_HUBS.koyasan, stationWalkMin: 0, lat: null, lon: null })!.minutes);
  };
  const moves = travelDayMoves("2027-05-10", "2027-05-13", [{ cityId: "osaka-city", nights: 1 }, { cityId: "koyasan", nights: 2 }], trainMinutes);

  it("chooses no stop that gets them back later, on the day they come up or the next", () => {
    for (const date of ["2027-05-11", "2027-05-12"]) for (const pace of ["relaxed", "standard", "packed"] as const) for (const crowdTolerance of [0.2, 0.6]) for (const dayStartMin of [undefined, 13 * 60]) {
      const day = planDay({ date, cityId: "koyasan", places, travel, move: moves(date, "koyasan"), dayStartMin, startNamed: dayStartMin != null,
        traveller: { pace, interestTags: [], energy: 0.5, crowdTolerance, discovery: 0.5, excludes: [], mobility: [], budgetBand: null } });
      expect(day.items.length, `${date} ${pace}`).toBeGreaterThan(0);
      for (const i of day.items) expect(i.endMin + back(i.placeId), `${date} ${pace} ${crowdTolerance} ${i.placeId}`).toBeLessThanOrEqual(17 * 60);
    }
  });

  it("counts the bus back from Okunoin, not just the walk to it", () => {
    expect(back("koy-okunoin")).toBe(25);
    const only = (dayStartMin: number) => planDay({ date: "2027-05-12", cityId: "koyasan", places: places.filter((p) => p.id === "koy-okunoin"), travel, dayStartMin, startNamed: true,
      traveller: { pace: "standard", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null } }).items;
    expect(only(15 * 60).map((i) => i.endMin)).toEqual([16 * 60 + 30]);
    expect(only(15 * 60 + 10)).toEqual([]);
  });

  it("keeps a later stop the traveller pinned: Okunoin after dark", () => {
    const day = planDay({ date: "2027-05-12", cityId: "koyasan", places, travel, locked: [{ placeId: "koy-okunoin", startMin: 19 * 60 }],
      traveller: { pace: "standard", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null } });
    expect(day.items.find((i) => i.placeId === "koy-okunoin")?.startMin).toBe(19 * 60);
  });
});
