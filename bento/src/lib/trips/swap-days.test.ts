/** Swapping two days' plans: the pure planner behind the swap sheet. The
 *  route never changes; the plans trade dates, are re-timed for them, and
 *  the sheet says why each day is where it is and what the move does. */
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { kyoto, owner } from "@/lib/engine/__fixtures__/kyoto";
import type { PlaceInput, TravelFn } from "@/lib/engine/types";
import type { TrainMinutes } from "@/lib/engine/travel-day";
import type { ItemRow } from "@/lib/bento-man/store";
import { DAY_TRIP_MAX_SHARE, planSwap, type SwapBooking, type SwapInput, type SwapPlan } from "./swap-days";

const s = copy.day.swap;
const dur = copy.time.duration;
const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(copy.locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const byId = new Map(kyoto.map((p) => [p.id, p]));
const P = (id: string) => byId.get(id)!;
// An Osaka place, as the engine sees one.
const castle: PlaceInput = { ...P("kyt-sanjusangendo"), id: "osk-castle", cityId: "osaka-city", name: "Osaka Castle", nearestStation: null };
const aquarium: PlaceInput = { ...P("kyt-sanjusangendo"), id: "osk-aquarium", cityId: "osaka-city", name: "Kaiyukan", nearestStation: null };
// A hike with a position: it must end in daylight.
const hike: PlaceInput = { ...P("kyt-tofukuji"), id: "kyt-daimonji", name: "Daimonji hike", category: "hike", opensAt: null, closesAt: null, lat: 35.02, lon: 135.8 };
const bar: PlaceInput = { ...P("kyt-sanjusangendo"), id: "kyt-pontocho", name: "Pontocho", eveningOnly: true, opensAt: "17:00", closesAt: "23:00" };
// A museum closed on Fridays.
const museum: PlaceInput = { ...P("kyt-national-museum"), closedWeekdays: [5] };
// Opens at 17:00, but at 10:00 on 26 November (hours on one-off dates, 0046).
const dinner: PlaceInput = { ...P("kyt-sanjusangendo"), id: "kyt-izakaya", name: "Izakaya", opensAt: "17:00", closesAt: "23:00", datedHours: [{ date: "2026-11-26", opens: "10:00", closes: "15:00" }] };
const places = new Map<string, PlaceInput>([...kyoto, castle, aquarium, hike, bar, museum, dinner].map((p) => [p.id, p]));

// Every leg 15 minutes by train: the planner's sums, not the router's.
const travel: TravelFn = () => ({ mode: "rail", minutes: 15, fareJpy: 200, fareKind: "exact", detail: "train", lines: [] });
const trains = (min: number | null) => () => min;

// Osaka 23–24 Nov, then Kyoto 25–28 Nov (25th: the travel day).
const trip = { startDate: "2026-11-23", endDate: "2026-11-28" };
const route = [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 3 }];
const names: Record<string, string> = { "osaka-city": "Osaka", "kyoto-city": "Kyoto" };

let n = 0;
function stop(placeId: string, over: Partial<ItemRow> = {}): ItemRow {
  const p = places.get(placeId);
  return {
    placeId, name: p?.name ?? placeId, sortOrder: n++, startMin: null, durationMin: p?.durationTypicalMin ?? 60, locked: false,
    reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null, ...over,
  };
}

function input(days: SwapInput["days"], over: Partial<SwapInput> = {}): SwapInput {
  return {
    a: "2026-11-26",
    b: "2026-11-27",
    trip,
    route,
    days,
    places,
    traveller: { ...owner, excludes: [] },
    usualStartMin: 9 * 60,
    travel,
    trainMinutes: trains(30),
    bookings: [],
    cityName: (id) => names[id] ?? id,
    ...over,
  };
}

function plan(i: SwapInput): SwapPlan {
  const r = planSwap(i);
  if ("error" in r) throw new Error(r.error);
  return r;
}

const ids = (items: ItemRow[]) => items.map((x) => x.placeId);

describe("planSwap: which days", () => {
  it("refuses the same date twice, a date off the trip, and two empty days", () => {
    expect(planSwap(input([], { b: "2026-11-26" }))).toEqual({ error: "same" });
    expect(planSwap(input([], { b: "2026-12-30" }))).toEqual({ error: "not-a-day" });
    expect(planSwap(input([]))).toEqual({ error: "nothing" });
  });
});

describe("planSwap: same city", () => {
  const days = () => [
    { date: "2026-11-26", cityId: "kyoto-city", items: [stop("kyt-sanjusangendo", { startMin: 540 }), stop("kyt-kiyomizu")] },
    { date: "2026-11-27", cityId: "kyoto-city", items: [stop("kyt-ninenzaka", { startMin: 540 })] },
  ];

  it("a plain swap: each plan on the other date, re-timed, the city kept", () => {
    const r = plan(input(days()));
    const [ab, ba] = r.sides;
    expect(ab).toMatchObject({ from: "2026-11-26", to: "2026-11-27", cityId: "kyoto-city", dayTrip: null });
    expect(ids(ab.items)).toEqual(["kyt-sanjusangendo", "kyt-kiyomizu"]);
    expect(ids(ba.items)).toEqual(["kyt-ninenzaka"]);
    // Re-timed by retimeDay: a start each, in order, with the leg between.
    expect(ab.items[0].startMin).toBe(540);
    expect(ab.items[1].startMin!).toBeGreaterThan(ab.items[0].startMin! + ab.items[0].durationMin!);
    expect(ab.items[1].arriveMinutes).toBe(15);
  });

  it("nothing ties either day: they can swap freely", () => {
    const r = plan(input(days()));
    expect(r.free).toBe(true);
    expect(r.sides.flatMap((x) => x.why)).toEqual([]);
    expect(r.bookings).toEqual([]);
    expect(r.sides[0].after).toEqual([s.fits]);
  });

  it("a stop closed on the other date says so, in the planner's words", () => {
    const r = plan(input([
      { date: "2026-11-26", cityId: "kyoto-city", items: [stop("kyt-national-museum", { startMin: 600 })] },
      { date: "2026-11-27", cityId: "kyoto-city", items: [stop("kyt-ninenzaka", { startMin: 540 })] },
    ]));
    expect(r.free).toBe(false);
    expect(r.sides[0].why).toEqual([s.stopOnOther(fmt("2026-11-27"), "Kyoto National Museum", copy.plan.leftOut.closed("Friday"))]);
    expect(r.sides[1].why).toEqual([]);
  });

  it("a pin keeps its time on the new date, and is a reason", () => {
    const r = plan(input([
      { date: "2026-11-26", cityId: "kyoto-city", items: [stop("kyt-sanjusangendo", { startMin: 540 }), stop("kyt-kiyomizu", { locked: true, startMin: 14 * 60 })] },
      { date: "2026-11-27", cityId: "kyoto-city", items: [stop("kyt-ninenzaka", { startMin: 540 })] },
    ]));
    expect(r.sides[0].why).toContain(s.pinned("Kiyomizu-dera", "14:00"));
    expect(r.sides[0].items[1]).toMatchObject({ placeId: "kyt-kiyomizu", locked: true, startMin: 14 * 60 });
  });

  it("an evening stop is a reason", () => {
    const r = plan(input([
      { date: "2026-11-26", cityId: "kyoto-city", items: [stop("kyt-pontocho", { locked: true, startMin: 17 * 60 })] },
      { date: "2026-11-27", cityId: "kyoto-city", items: [stop("kyt-ninenzaka", { startMin: 540 })] },
    ]));
    expect(r.sides[0].why).toContain(s.evening("Pontocho", "17:00"));
  });

  it("a stop isn't an evening stop on a date its own hours open it by day", () => {
    const r = plan(input([
      { date: "2026-11-26", cityId: "kyoto-city", items: [stop("kyt-izakaya", { startMin: 11 * 60 })] },
      { date: "2026-11-27", cityId: "kyoto-city", items: [stop("kyt-ninenzaka", { startMin: 540 })] },
    ]));
    expect(r.sides[0].why).not.toContain(s.evening("Izakaya", "17:00"));
  });

  it("a free-text stop moves with its day and keeps its name", () => {
    const r = plan(input([
      { date: "2026-11-26", cityId: "kyoto-city", items: [stop("kyt-sanjusangendo", { startMin: 540 }), stop("custom:ramen ichiran", { customName: "Ramen Ichiran", name: "Ramen Ichiran", durationMin: 60 })] },
      { date: "2026-11-27", cityId: "kyoto-city", items: [stop("kyt-ninenzaka", { startMin: 540 })] },
    ]));
    const moved = r.sides[0].items[1];
    expect(moved).toMatchObject({ placeId: "custom:ramen ichiran", customName: "Ramen Ichiran", durationMin: 60 });
    // Unchecked: the leg to it is the re-timer's guess.
    expect(moved.arriveMode).toBe("estimate");
    expect(r.free).toBe(true);
  });

  it("an empty day trades with a planned one: the empty date gets nothing, in its own city", () => {
    const r = plan(input([{ date: "2026-11-26", cityId: "kyoto-city", items: [stop("kyt-sanjusangendo", { startMin: 540 })] }]));
    expect(ids(r.sides[0].items)).toEqual(["kyt-sanjusangendo"]);
    expect(r.sides[1]).toMatchObject({ from: "2026-11-27", to: "2026-11-26", cityId: "kyoto-city", items: [] });
  });
});

describe("planSwap: past midnight", () => {
  it("refuses a swap that would start a stop after midnight: the day couldn't be saved", () => {
    const items = [stop("kyt-sanjusangendo", { startMin: 540, durationMin: 14 * 60 + 55 }), stop("kyt-kiyomizu")];
    expect(planSwap(input([{ date: "2026-11-26", cityId: "kyoto-city", items }]))).toEqual({ error: "midnight" });
  });
});

describe("planSwap: different cities", () => {
  const days = () => [
    { date: "2026-11-24", cityId: "osaka-city", items: [stop("osk-castle", { startMin: 540 }), stop("osk-aquarium")] },
    { date: "2026-11-26", cityId: "kyoto-city", items: [stop("kyt-sanjusangendo", { startMin: 540 }), stop("kyt-kiyomizu")] },
  ];

  it("the moved plan becomes a day trip from that date's bed, with the train there and back", () => {
    const r = plan(input(days(), { a: "2026-11-26", b: "2026-11-24" }));
    const [kyotoOnOsaka, osakaOnKyoto] = r.sides;
    expect(kyotoOnOsaka).toMatchObject({ to: "2026-11-24", cityId: "kyoto-city", dayTrip: { from: "osaka-city", thereMin: 30, backMin: 30 } });
    expect(kyotoOnOsaka.after[0]).toBe(s.becomesDayTrip("Kyoto", "Osaka", dur(30), dur(30)));
    expect(osakaOnKyoto).toMatchObject({ to: "2026-11-26", cityId: "osaka-city", dayTrip: { from: "kyoto-city", thereMin: 30, backMin: 30 } });
    // The train there comes before the first stop, and out of the day.
    expect(kyotoOnOsaka.items[0].startMin).toBe(9 * 60 + 30);
    expect(kyotoOnOsaka.budgetMin).toBe(480 - 60);
  });

  it("there and back too long for a day: said plainly", () => {
    const r = plan(input(days(), { a: "2026-11-26", b: "2026-11-24", trainMinutes: trains(150) }));
    expect(DAY_TRIP_MAX_SHARE).toBe(0.5);
    expect(r.sides[0].tooFar).toBe(true);
    expect(r.sides[0].after).toContain(s.tooFar(dur(300), dur(480)));
  });

  it("no train on record: says so, and counts none", () => {
    const r = plan(input(days(), { a: "2026-11-26", b: "2026-11-24", trainMinutes: trains(null) }));
    expect(r.sides[0].dayTrip).toEqual({ from: "osaka-city", thereMin: null, backMin: null });
    expect(r.sides[0].after[0]).toBe(s.dayTripNoTrain("Kyoto", "Osaka"));
    expect(r.sides[0].budgetMin).toBe(480);
  });

  it("a day that is already a day trip says so", () => {
    const r = plan(input([
      { date: "2026-11-24", cityId: "kyoto-city", items: [stop("kyt-sanjusangendo", { startMin: 570 })] },
      { date: "2026-11-23", cityId: "osaka-city", items: [stop("osk-castle", { startMin: 540 })] },
    ], { a: "2026-11-24", b: "2026-11-23" }));
    expect(r.sides[0].why).toContain(s.dayTrip("Kyoto", "Osaka"));
    // Still a day trip on the 23rd: the bed there is Osaka too.
    expect(r.sides[0].dayTrip?.from).toBe("osaka-city");
  });

  it("daylight: a hike pushed later by the train on its new date would end in the dark", () => {
    const r = plan(input([
      { date: "2026-11-26", cityId: "kyoto-city", items: [stop("kyt-sanjusangendo", { startMin: 540 }), stop("kyt-daimonji", { durationMin: 240 })] },
      { date: "2026-11-24", cityId: "osaka-city", items: [stop("osk-castle", { startMin: 540 })] },
    ], { a: "2026-11-26", b: "2026-11-24", trainMinutes: trains(150) }));
    expect(r.sides[0].why.some((w) => w.startsWith(`On ${fmt("2026-11-24")}, Daimonji hike should be finished in daylight`))).toBe(true);
  });
});

describe("planSwap: a travel day", () => {
  it("a full day moved onto the move day doesn't fit around the move, and says by how much", () => {
    const full = ["kyt-sanjusangendo", "kyt-kiyomizu", "kyt-ninenzaka", "kyt-tofukuji", "kyt-national-museum"].map((id, i) => stop(id, i === 0 ? { startMin: 540 } : {}));
    const r = plan(input([
      { date: "2026-11-26", cityId: "kyoto-city", items: full },
      { date: "2026-11-25", cityId: "kyoto-city", items: [stop("kyt-ninenzaka", { startMin: 10 * 60 + 30, sortOrder: 0 })] },
    ], { a: "2026-11-26", b: "2026-11-25" }));
    const [ontoMove, offMove] = r.sides;
    // The move: an hour's allowance and the 30-minute train.
    expect(ontoMove.after).toContain(s.ontoTravelDay("Osaka", "Kyoto", dur(90)));
    expect(ontoMove.budgetMin).toBe(480 - 90);
    expect(ontoMove.overBy).toBeGreaterThan(0);
    expect(ontoMove.after).toContain(s.over(dur(ontoMove.overBy), dur(390)));
    // It starts once the traveller is there.
    expect(ontoMove.items[0].startMin).toBe(9 * 60 + 90);
    // The travel day's own plan says why it is where it is.
    expect(offMove.why).toContain(s.travelDay("Osaka", "Kyoto"));
    // Off the move day, it starts at the usual hour, not the arrival.
    expect(offMove.items[0].startMin).toBe(9 * 60);
  });
});

describe("planSwap: bookings", () => {
  const booking = (over: Partial<SwapBooking>): SwapBooking => ({
    id: "b1", type: "activity", title: "Kiyomizu-dera ticket", startsOn: "2026-11-26", startsAt: "2026-11-26T10:00:00Z", startTimeKnown: true, placeId: null, plannedOn: null, ...over,
  });
  const days = () => [
    { date: "2026-11-26", cityId: "kyoto-city", items: [stop("kyt-sanjusangendo", { startMin: 540 }), stop("kyt-kiyomizu")] },
    { date: "2026-11-27", cityId: "kyoto-city", items: [stop("kyt-ninenzaka", { startMin: 540 })] },
  ];

  it("a ticket for a stop on the day is a reason, and is listed to double check", () => {
    const r = plan(input(days(), { bookings: [booking({})] }));
    expect(r.free).toBe(false);
    expect(r.sides[0].why).toContain(s.booking("Kiyomizu-dera ticket", `${fmt("2026-11-26")}, 10:00`));
    expect(r.bookings).toEqual([s.bookingMoves("Kiyomizu-dera ticket", fmt("2026-11-26"), "Kiyomizu-dera", fmt("2026-11-27"))]);
  });

  it("linked by place id too, and a date alone shows no time", () => {
    const r = plan(input(days(), { bookings: [booking({ title: "Temple entry", placeId: "kyt-kiyomizu", startTimeKnown: false, startsAt: "2026-11-26T00:00:00Z" })] }));
    expect(r.sides[0].why).toContain(s.booking("Temple entry", fmt("2026-11-26")));
    expect(r.bookings).toEqual([s.bookingMoves("Temple entry", fmt("2026-11-26"), "Kiyomizu-dera", fmt("2026-11-27"))]);
  });

  it("a booking planned into a day stays on its date, and is listed", () => {
    const r = plan(input(days(), { bookings: [booking({ id: "b2", type: "restaurant", title: "Dinner at Kikunoi", startsOn: "2026-11-27", startsAt: "2026-11-27T19:00:00Z", plannedOn: "2026-11-27" })] }));
    expect(r.sides[1].why).toContain(s.booking("Dinner at Kikunoi", `${fmt("2026-11-27")}, 19:00`));
    expect(r.bookings).toEqual([s.bookingStays("Dinner at Kikunoi", fmt("2026-11-27"), fmt("2026-11-26"))]);
  });

  it("a stay planned into the days is not a tie: every night keeps its bed", () => {
    const stay = booking({ id: "b3", type: "accommodation", title: "Kyoto hotel", startsOn: "2026-11-25", plannedOn: "2026-11-26" });
    const r = plan(input(days(), { bookings: [stay] }));
    expect(r.free).toBe(true);
    expect(r.bookings).toEqual([]);
  });
});

describe("planSwap: what a travel day takes, before and after the sightseeing", () => {
  // Osaka 23–24 Nov, Kyoto 25–26 Nov (25th: the move from Osaka), Hiroshima 27–29 Nov.
  const longTrip = { startDate: "2026-11-23", endDate: "2026-11-29" };
  const longRoute = [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 2 }, { cityId: "hiroshima-city", nights: 2 }];
  // Asymmetric on purpose.
  const T: Record<string, number> = {
    "osaka-city>kyoto-city": 30, "kyoto-city>osaka-city": 40,
    "osaka-city>nara-city": 50, "nara-city>osaka-city": 55, "nara-city>kyoto-city": 45,
    "osaka-city>hiroshima-city": 60, "hiroshima-city>kyoto-city": 100,
  };
  const deer: PlaceInput = { ...castle, id: "nar-deer-park", cityId: "nara-city", name: "Nara Park" };
  const dome: PlaceInput = { ...castle, id: "hir-dome", cityId: "hiroshima-city", name: "Atomic Bomb Dome" };
  const more = new Map(places);
  more.set(deer.id, deer);
  more.set(dome.id, dome);
  const onto25 = (from: string, cityId: string, placeId: string) => plan(input([
    { date: from, cityId, items: [stop(placeId, { startMin: 540 })] },
    { date: "2026-11-25", cityId: "kyoto-city", items: [] },
  ], { a: from, b: "2026-11-25", trip: longTrip, route: longRoute, places: more, trainMinutes: (f, t) => T[`${f}>${t}`] ?? null, cityName: (id) => ({ "nara-city": "Nara", "hiroshima-city": "Hiroshima" } as Record<string, string>)[id] ?? names[id] ?? id })).sides[0];

  it("the arrival city: the move comes first", () => {
    const side = onto25("2026-11-26", "kyoto-city", "kyt-sanjusangendo");
    expect(side.items[0].startMin).toBe(540 + 60 + 30);
    expect(side.budgetMin).toBe(480 - 90);
  });

  it("the city they slept in: the day starts as usual, the move comes after", () => {
    const side = onto25("2026-11-24", "osaka-city", "osk-castle");
    expect(side.items[0].startMin).toBe(540);
    expect(side.budgetMin).toBe(480 - 90);
    expect(side.after).toContain(s.ontoTravelDay("Osaka", "Kyoto", dur(90)));
  });

  it("a city off the route: the move there, and the train on to the bed", () => {
    const side = onto25("2026-11-24", "nara-city", "nar-deer-park");
    expect(side.items[0].startMin).toBe(540 + 60 + 50);
    expect(side.budgetMin).toBe(480 - 110 - 45);
    expect(side.after).toContain(s.ontoTravelDayVia("Osaka", "Kyoto", "Nara", dur(155)));
  });

  it("another stay of the route: the train there before, and on to the bed after", () => {
    const side = onto25("2026-11-28", "hiroshima-city", "hir-dome");
    expect(side.items[0].startMin).toBe(540 + 60 + 60);
    expect(side.budgetMin).toBe(480 - 120 - 100);
  });
});

describe("planSwap: a pin the new date can't reach in time", () => {
  it("keeps the pin's own time and says the day reaches it late", () => {
    const r = plan(input([
      { date: "2026-11-26", cityId: "kyoto-city", items: [stop("kyt-sanjusangendo", { locked: true, startMin: 540 }), stop("kyt-kiyomizu")] },
      { date: "2026-11-25", cityId: "kyoto-city", items: [] },
    ], { a: "2026-11-26", b: "2026-11-25" }));
    const side = r.sides[0];
    // Onto the travel day the day only starts at 10:30, after the move.
    expect(side.items[0]).toMatchObject({ placeId: "kyt-sanjusangendo", locked: true, startMin: 540 });
    expect(side.after).toContain(s.pinLate("Sanjusangen-do", "09:00", "10:30"));
    // The stops after it follow the day as it really runs.
    expect(side.items[1].startMin!).toBeGreaterThan(630);
  });
});

describe("planSwap: a city with a late first bus and an early last one", () => {
  const village: PlaceInput = { ...P("kyt-sanjusangendo"), id: "sgo-village", cityId: "shirakawa-go", name: "Ogimachi", opensAt: null, closesAt: null, closedWeekdays: [], stationWalkMin: 5 };
  const run = (durationMin: number) => plan(input(
    [{ date: "2026-11-25", cityId: "shirakawa-go", items: [stop("sgo-village", { durationMin })] }, { date: "2026-11-26", cityId: "kanazawa", items: [stop("kyt-kiyomizu", { startMin: 540 })] }],
    { a: "2026-11-25", b: "2026-11-26", trip: { startDate: "2026-11-24", endDate: "2026-11-28" }, route: [{ cityId: "kanazawa", nights: 4 }], places: new Map([...places, ["sgo-village", village]]), usualStartMin: 420, trainMinutes: trains(85) },
  )).sides[0];

  it("starts no earlier than the first bus gets in", () => {
    expect(run(60).items[0].startMin).toBe(565);
  });

  it("warns of a plan that would end too late for the last bus", () => {
    expect(run(60).why.join(" ")).not.toContain(copy.plan.fit.missesLastRide("17:30"));
    expect(run(500).why.join(" ")).toContain(copy.plan.fit.missesLastRide("17:30"));
  });
});

describe("planSwap: onto a travel day whose flight goes once a day", () => {
  // 1 h 30 to the airport's gate; the flight leaves at `leaves`.
  const onto = (leaves: number | null, minutes = 200) => {
    const t: TrainMinutes = () => minutes;
    if (leaves != null) t.timed = (_a, _b, _dayTrip, before) => [{ fromName: "Kansai Airport", toName: "Miyako Airport", readyMin: before + 90, leaves: [leaves], everyRide: true }];
    return plan(input([
      { date: "2026-11-26", cityId: "kyoto-city", items: [stop("kyt-sanjusangendo", { startMin: 540 })] },
      { date: "2026-11-25", cityId: "kyoto-city", items: [] },
    ], { a: "2026-11-26", b: "2026-11-25", trainMinutes: t })).sides[0];
  };
  const missed = copy.plan.warnings.missedRide("Kansai Airport", "Miyako Airport", "07:40", "09:00", "05:10");
  it("says when it has gone", () => expect(onto(460).after).toContain(missed));
  it("says the date's own flight for an empty day too, as for a shut ride", () => {
    const t: TrainMinutes = () => 200;
    t.timed = (_a, _b, _dayTrip, before) => [{ fromName: "Kansai Airport", toName: "Miyako Airport", readyMin: before + 90, leaves: [460], everyRide: true }];
    const sides = plan(input([
      { date: "2026-11-25", cityId: "kyoto-city", items: [stop("kyt-sanjusangendo", { startMin: 540 })] },
      { date: "2026-11-26", cityId: "kyoto-city", items: [] },
    ], { a: "2026-11-25", b: "2026-11-26", trainMinutes: t })).sides;
    expect([sides[1].to, sides[1].items]).toEqual(["2026-11-25", []]);
    expect(sides[1].after).toEqual([missed]);
  });
  it("says so for an empty day too, when no start catches the boat after the flight", () => {
    const t: TrainMinutes = () => 200;
    t.timed = (_a, _b, _dayTrip, before) => [
      { fromName: "Kansai Airport", toName: "Miyako Airport", readyMin: before + 90, leaves: [690], everyRide: true },
      { fromName: "Quay", toName: "Island", readyMin: before + 400, leaves: [960], everyRide: true },
    ];
    // The empty 26th's side lands on the 25th, the travel day.
    const sides = plan(input([
      { date: "2026-11-25", cityId: "kyoto-city", items: [stop("kyt-sanjusangendo", { startMin: 540 })] },
      { date: "2026-11-26", cityId: "kyoto-city", items: [] },
    ], { a: "2026-11-25", b: "2026-11-26", trainMinutes: t })).sides;
    const line = copy.plan.warnings.missedRideAllDay("Quay", "Island", "16:00");
    expect([sides[1].to, sides[1].items]).toEqual(["2026-11-25", []]);
    expect(sides[1].after).toContain(line);
    expect(sides[0].after).not.toContain(line);
  });
  it("keeps the plan's own start when the arrival would push a stop past midnight, and says so", () => {
    const t: TrainMinutes = () => 13 * 60;
    const side = plan(input([
      { date: "2026-11-26", cityId: "kyoto-city", items: [stop("kyt-sanjusangendo", { startMin: 540, durationMin: 120 }), stop("kyt-kiyomizu", { startMin: 700 })] },
      { date: "2026-11-25", cityId: "kyoto-city", items: [] },
    ], { a: "2026-11-26", b: "2026-11-25", trainMinutes: t })).sides[0];
    for (const i of side.items) expect(i.startMin).toBeLessThan(1440);
    expect(side.items[0].startMin).toBe(540);
    expect(side.after).toContain(copy.plan.warnings.beforeArrival("09:00", "23:00"));
  });
  it("waits for a later one, and says nothing of it", () => {
    const side = onto(13 * 60);
    // Ready at 11:30, away at 13:00: as a journey 90 minutes longer.
    expect(side.items[0].startMin).toBe(onto(null, 290).items[0].startMin);
    expect(side.items[0].startMin).toBeGreaterThan(onto(null).items[0].startMin!);
    expect(side.after.join(" ")).not.toContain("Miyako Airport");
  });
});
