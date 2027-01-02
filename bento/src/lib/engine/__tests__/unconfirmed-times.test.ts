/** Rides whose times are published for set dates (`PUBLISHED_FOR`), planned
 *  on a date outside them: the Kiso Valley's and Narai's trains after 12
 *  March 2027, their buses after the 31st, Kusatsu Onsen's train and bus
 *  after 12 March. */
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { buildGraph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { onwardNote, rideNotes } from "@/lib/trips/ride-choice";
import { bothWays, buildGraph as graphOf, route } from "@/lib/transit/graph";
import { daylightEndMin } from "../daylight";
import { routeBetweenCities } from "../route";
import { planDay } from "../schedule";
import { busTimesUnknown, DEPARTURES, followHop, followRides, lastBusGone, PUBLISHED_FOR, PUBLISHED_MODE, timedRidesOf, unconfirmedLine, unconfirmedOf, type TimedRide } from "../timed-rides";
import { travelFromGraph } from "../travel";
import { cityTrainMinutes, earlyMove, travelAround, travelAsMove, unconfirmedRides } from "../travel-day";
import type { PlaceInput, TravelLeg, TravelMove } from "../types";
import { WALK_ENDS } from "../walk-ends";

const g = buildGraph(stations, edges);
const trains = cityTrainMinutes(g);
const travel = travelFromGraph(g);
const hm = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);
const trav = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [] };
const placesOf = (city: string) => allPlaces.filter((x) => x.city === city).map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
const narai = placesOf("narai");
const kiso = placesOf("kiso-valley");
const place = (id: string) => [...narai, ...kiso].find((p) => p.id === id)!;
const PACES = ["relaxed", "standard", "packed"] as const;
const INSIDE = "2027-03-10";
const OUTSIDE = "2027-04-20";
const day = (date: string, city: string, bed: string, origin: string | null = null, pace: (typeof PACES)[number] = "standard", places: PlaceInput[] = placesOf(city)) => {
  const move = travelAsMove(travelAround(bed, origin, city, trains, date), city, trains);
  return { move, plan: planDay({ date, cityId: city, places, travel, locked: [], bookedPlaceIds: [], onlyDay: true, ...(move ? { move } : {}), traveller: { ...trav, pace, interestTags: [] } } as never) };
};

describe("a ride inside a day, on a date its times aren't published for", () => {
  // Narai's street to the start of the walk over the Torii Pass: on foot to
  // Narai station, the local train to Yabuhara, a minute on foot.
  const toWalk = travel(place("nri-narai-juku"), place("nri-torii-walk"))!;

  it("names the train a train, never a bus", () => {
    const said = followHop(hm("14:20"), toWalk, OUTSIDE).leg.detail;
    expect(said).not.toContain("bus");
    expect(said).toContain("train times from Narai to Yabuhara");
  });

  it("times a train by its last published times, not a guessed wait", () => {
    expect(followHop(hm("14:20"), toWalk, OUTSIDE).reachMin).toBe(followHop(hm("14:20"), toWalk, INSIDE).reachMin);
    // The 15:36: at Yabuhara at 15:42, and a minute on foot.
    expect(followHop(hm("14:20"), toWalk, OUTSIDE).reachMin).toBe(hm("15:43"));
  });

  it("leaves what it says of a bus exactly as it was", () => {
    const toMagome = travel(place("ksv-tsumago"), place("ksv-magome"))!;
    const bus = toMagome.timed!.find((r) => r.taxi)!;
    expect(toMagome.timed).toHaveLength(1);
    const f = followHop(hm("10:00"), toMagome, OUTSIDE);
    expect(f.leg.detail).toContain(copy.plan.warnings.busWaitGuessed(bus.fromName, bus.toName, 30));
    expect(f.guessed).toEqual([copy.plan.warnings.busWaitGuessed(bus.fromName, bus.toName, 30)]);
    expect(f.reachMin).toBe(hm("10:00") + toMagome.minutes + 30);
  });

  it("names a boat a boat", () => {
    const boat: TimedRide = { fromName: "Quay", toName: "Island", readyMin: 0, leaves: [hm("10:00"), hm("15:00")], everyRide: true, mode: "ferry", dates: ["2026-12-01", "2027-03-31"] };
    const leg: TravelLeg = { mode: "ferry", minutes: 30, fareJpy: 0, fareKind: "exact", detail: "Boat", lines: [], timed: [boat] };
    const f = followHop(hm("9:00"), leg, OUTSIDE);
    expect(f.leg.detail).toContain("boat times from Quay to Island");
    expect(f.leg.detail).not.toContain("bus");
    expect(f.reachMin).toBe(hm("10:30"));
  });

  it("doesn't say a stop by a train hangs on unknown buses", () => {
    expect(busTimesUnknown("kiso-hirasawa", "narai", OUTSIDE)).toBe(false);
    expect(busTimesUnknown("yabuhara", "narai", OUTSIDE)).toBe(false);
    expect(busTimesUnknown("magome-bus", "nakatsugawa", OUTSIDE)).toBe(true);
    expect(busTimesUnknown("magome-bus", "nakatsugawa", INSIDE)).toBe(false);
  });
});

describe("the ride there and back on a day trip or a travel day, on a date its times aren't published for", () => {
  it("marks the rides outside their dates, and no others", () => {
    const r = routeBetweenCities("matsumoto", "narai", g)!;
    expect(timedRidesOf(r, 0, OUTSIDE).map((x) => x.unconfirmed)).toEqual([true]);
    expect(timedRidesOf(r, 0, INSIDE).some((x) => "unconfirmed" in x)).toBe(false);
    expect(timedRidesOf(r, 0).some((x) => "unconfirmed" in x)).toBe(false);
  });

  it("says the times aren't confirmed, and doesn't time the day from a departure as if they were", () => {
    const { plan } = day(OUTSIDE, "kiso-valley", "narai");
    expect(plan.warnings.filter((w) => w.includes("train times from Narai to Nakatsugawa"))).toHaveLength(1);
    expect(plan.warnings.some((w) => w.includes("This day is timed from it"))).toBe(false);
    // The same early start, the last published times being the best there is.
    expect(plan.warnings.some((w) => w.startsWith("Set out by about 07:10 for the 07:14 from Narai to Nakatsugawa"))).toBe(true);
    // Inside the dates, as before.
    const inside = day(INSIDE, "kiso-valley", "narai").plan.warnings;
    expect(inside.some((w) => w.includes("This day is timed from it"))).toBe(true);
    expect(inside.some((w) => w.includes("train times"))).toBe(false);
  });

  it("says it of the way there and the way back on a day trip", () => {
    const { plan } = day(OUTSIDE, "narai", "matsumoto");
    expect(plan.warnings.filter((w) => w.includes("train times from Matsumoto to Narai"))).toHaveLength(1);
    expect(plan.warnings.filter((w) => w.includes("train times from Narai to Matsumoto"))).toHaveLength(1);
  });

  it("says it of Kusatsu Onsen's train and bus, each by its own kind, there and back", () => {
    // From Tokyo: the Shinkansen to Takasaki (frequent, untimed), the local
    // up the Agatsuma Line and the bus up to the terminal, to 12 March 2027.
    const said = (date: string) => day(date, "kusatsu-onsen", "tokyo-city").plan.warnings.filter((w) => w.startsWith("Timed by the last published"));
    expect(said(OUTSIDE)).toEqual([
      ["train", "Takasaki", "Naganohara-Kusatsuguchi"], ["bus", "Naganohara-Kusatsuguchi", "Kusatsu Onsen Bus Terminal"],
      ["bus", "Kusatsu Onsen Bus Terminal", "Naganohara-Kusatsuguchi"], ["train", "Naganohara-Kusatsuguchi", "Takasaki"],
    ].map(([mode, from, to]) => copy.plan.warnings.timesUnconfirmed(mode === "bus" ? "bus" : "rail", from, to)));
    expect(said(INSIDE)).toEqual([]);
  });

  it("names a boat with published dates a boat, and adds nothing to a train or a bus", () => {
    const st = (id: string) => ({ id, name: id, cityId: "isles", lat: 26, lon: 127, lines: ["Boat"] });
    const isles = graphOf([st("quay"), st("isle")], bothWays({ from: "quay", to: "isle", line: "Boat", mode: "ferry", operator: "line", minutes: 30, fareJpy: 900 }));
    DEPARTURES["quay>isle"] = { times: [hm("10:00"), hm("15:00")] };
    PUBLISHED_FOR["quay>isle"] = ["2026-12-01", "2027-03-31"];
    try {
      const r = route(isles, "quay", "isle")!;
      expect(timedRidesOf(r, 0, OUTSIDE)).toMatchObject([{ mode: "ferry", unconfirmed: true }]);
      expect(timedRidesOf(r, 0, INSIDE)[0]).not.toHaveProperty("unconfirmed");
    } finally {
      delete DEPARTURES["quay>isle"];
      delete PUBLISHED_FOR["quay>isle"];
    }
    for (const t of [...timedRidesOf(routeBetweenCities("matsumoto", "narai", g)!, 0, OUTSIDE), ...travel(place("ksv-tsumago"), place("ksv-magome"))!.timed!]) expect(t).not.toHaveProperty("mode");
  });

  it("names each kind of ride of a day's travel by its own mode", () => {
    const named = (r: Partial<TimedRide>) => unconfirmedLine({ fromName: "A", toName: "B", ...r });
    expect([named({}), named({ taxi: true }), named({ mode: "ferry" }), named({ mode: "flight" })]).toEqual(
      ["train", "bus", "boat", "flight"].map((k) => `Timed by the last published ${k} times from A to B: Bento doesn't have this date's timetable yet, so check them before you set off`));
  });

  it("says it on the card of a ride on after the day", () => {
    // A day in Narai on a moving date, on to Matsumoto after its stops: the
    // last stop ends after the last train Bento has.
    const { move } = day(OUTSIDE, "narai", "matsumoto", "narai");
    const note = onwardNote({ fasterBy: null, items: [{ name: "Late stop", startMin: hm("22:00"), durationMin: 60 }], move: move!, usualStart: hm("9:00") })!;
    expect(note).toContain("train times from Narai to Matsumoto");
    expect(onwardNote({ fasterBy: null, items: [{ name: "Late stop", startMin: hm("22:00"), durationMin: 60 }], move: day(INSIDE, "narai", "matsumoto", "narai").move!, usualStart: hm("9:00") })).not.toContain("train times");
  });

  it("says it on a travel day, on the day and on its travel card", () => {
    const { plan, move } = day(OUTSIDE, "narai", "narai", "matsumoto");
    expect(plan.warnings.filter((w) => w.includes("train times from Matsumoto to Narai"))).toHaveLength(1);
    const card = rideNotes({ note: null, slower: false, items: [], move: move!, usualStart: hm("9:00"), plan: null });
    expect(card.lines.filter((l) => l.includes("train times from Matsumoto to Narai"))).toHaveLength(1);
    expect(rideNotes({ note: null, slower: false, items: [], move: day(INSIDE, "narai", "narai", "matsumoto").move!, usualStart: hm("9:00"), plan: null }).lines.some((l) => l.includes("train times"))).toBe(false);
  });
});

describe("a one-way walk reached by a ride whose times aren't confirmed", () => {
  /** When the walk would start if its ride ran on the last published
   *  times: the day's clock as planned, or that, whichever is later. */
  const onPublished = (items: ReturnType<typeof day>["plan"]["items"], i: number) => {
    const prev = items[i - 1];
    const leg = items[i].arriveBy!;
    const leave = prev.startMin! + prev.durationMin!;
    return Math.max(items[i].startMin!, leave + leg.minutes + followRides(leave, leg.timed).waitMin);
  };

  it("isn't planned to end after dark on the last published times: a day trip from Matsumoto on 20 April 2027", () => {
    const { plan } = day(OUTSIDE, "narai", "matsumoto", null, "packed");
    const i = plan.items.findIndex((x) => x.placeId === "nri-torii-walk");
    const daylight = daylightEndMin(place("nri-torii-walk"), OUTSIDE)!;
    if (i < 0) {
      // Left out, saying why: by daylight, as any trail the day reaches too late.
      expect(plan.considered.find((c) => c.placeId === "nri-torii-walk")?.detail).toBe(copy.plan.leftOut.afterDark(`${String(Math.floor(daylight / 60)).padStart(2, "0")}:${String(daylight % 60).padStart(2, "0")}`));
    } else {
      expect(onPublished(plan.items, i) + plan.items[i].durationMin!).toBeLessThanOrEqual(daylight);
    }
  });

  it("never is, in the Kiso Valley or Narai, from April to November 2027", () => {
    let walks = 0;
    for (let d = new Date("2027-04-01T00:00:00Z"); d <= new Date("2027-11-30T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 6)) {
      const date = d.toISOString().slice(0, 10);
      for (const [city, places] of [["narai", narai], ["kiso-valley", kiso]] as const) for (const bed of [city, "matsumoto", "nagoya", city === "narai" ? "kiso-valley" : "narai"]) for (const pace of PACES) {
        const { plan } = day(date, city, bed, null, pace, places);
        plan.items.forEach((it, i) => {
          if (!WALK_ENDS.has(it.placeId)) return;
          walks++;
          // A walk first in the day is reached from the hub, as the day starts.
          if (i === 0) return;
          expect(onPublished(plan.items, i) + it.durationMin!, `${date} ${city} ${bed} ${pace}`).toBeLessThanOrEqual(daylightEndMin(place(it.placeId), date)!);
        });
      }
    }
    expect(walks).toBeGreaterThan(50);
  });
});

describe("what a ride's own kind decides", () => {
  it("knows each published ride's mode, as its edge has it", () => {
    for (const k of Object.keys(PUBLISHED_FOR)) {
      const [from, to] = k.split(">");
      const modes = new Set(edges.filter((e) => e.from === from && e.to === to).map((e) => e.mode));
      expect([...modes], k).toEqual([PUBLISHED_MODE[k]]);
    }
  });

  it("on a day's travel, a bus with published dates is timed by its last published times past them, and says so as a bus", () => {
    const st = (id: string) => ({ id, name: id === "up" ? "Upper" : "Lower", cityId: id, lat: 36, lon: 138, lines: ["Bus"] });
    const hills = graphOf([st("up"), st("down")], bothWays({ from: "down", to: "up", line: "Bus", mode: "bus", operator: "town", minutes: 40, fareJpy: 500 }));
    DEPARTURES["down>up"] = { times: [hm("8:00"), hm("13:00")] };
    PUBLISHED_FOR["down>up"] = ["2026-12-01", "2027-03-31"];
    PUBLISHED_MODE["down>up"] = "bus";
    try {
      const [r] = timedRidesOf(route(hills, "down", "up")!, 0, OUTSIDE);
      expect(r).toMatchObject({ taxi: true, unconfirmed: true, leaves: [hm("8:00"), hm("13:00")] });
      expect(unconfirmedLine(r)).toContain("last published bus times from Lower to Upper");
      expect(followRides(hm("9:00"), [r]).waitMin).toBe(hm("13:00") - hm("9:00"));
    } finally {
      delete DEPARTURES["down>up"];
      delete PUBLISHED_FOR["down>up"];
      delete PUBLISHED_MODE["down>up"];
    }
  });
});

describe("the way back from the day's last stop by a train past its dates", () => {
  it("is timed by the last published times, for the last train back", () => {
    expect(lastBusGone("kiso-hirasawa", "narai", hm("23:30"), OUTSIDE)).toBe(lastBusGone("kiso-hirasawa", "narai", hm("23:30"), INSIDE));
    expect(lastBusGone("kiso-hirasawa", "narai", hm("23:30"), OUTSIDE)).toBe(hm("23:07"));
    // A bus's stays unknown.
    expect(lastBusGone("magome-bus", "nakatsugawa", hm("19:00"), OUTSIDE)).toBeNull();
  });

  it("leaves a bus on it to the bus's own words", () => {
    const dates: [string, string] = ["2026-12-01", "2027-03-31"];
    const bus: TimedRide = { fromName: "Stop", toName: "Station", readyMin: 0, leaves: [hm("10:00")], everyRide: true, taxi: true, dates };
    const train: TimedRide = { fromName: "Station", toName: "Hub", readyMin: 20, leaves: [hm("11:00")], everyRide: true, dates };
    const leg: TravelLeg = { mode: "bus", minutes: 40, fareJpy: 0, fareKind: "exact", detail: "", lines: [], timed: [bus, train] };
    expect(unconfirmedOf(leg, OUTSIDE)).toEqual([unconfirmedLine(train)]);
    expect(unconfirmedOf(leg, INSIDE)).toEqual([]);
  });

  it("says its times aren't confirmed", () => {
    // A day in Narai on a moving date, on to the Kiso Valley after it, the
    // lacquerware museum last.
    const move = travelAsMove(travelAround("kiso-valley", "narai", "narai", trains, OUTSIDE), "narai", trains)!;
    const plan = (date: string, m: TravelMove) => planDay({
      date, cityId: "narai", places: narai, travel, bookedPlaceIds: [], onlyDay: true, move: m,
      locked: [{ placeId: "nri-narai-juku", startMin: hm("10:00") }, { placeId: "nri-kiso-shikkikan", startMin: hm("13:00") }], maxItems: 2,
      traveller: { ...trav, pace: "standard", interestTags: [] },
    } as never);
    const out = plan(OUTSIDE, move);
    expect(out.items.at(-1)?.placeId).toBe("nri-kiso-shikkikan");
    expect(out.warnings.filter((w) => w.includes("train times from Kiso-Hirasawa to Narai"))).toHaveLength(1);
    expect(plan(INSIDE, travelAsMove(travelAround("kiso-valley", "narai", "narai", trains, INSIDE), "narai", trains)!).warnings.some((w) => w.includes("train times"))).toBe(false);
  });
});

describe("what is said, once, and only of a journey that is made", () => {
  const LINE = (from: string, to: string) => unconfirmedLine({ fromName: from, toName: to });
  const shut = (w: string) => w.includes("doesn't run");

  it("says nothing of unconfirmed times on a day nobody can reach: Kamikochi out of season from Narai", () => {
    for (const date of ["2027-04-10", "2027-12-01"]) {
      const { plan, move } = day(date, "kamikochi", "narai");
      expect(plan.warnings.some(shut), date).toBe(true);
      expect(plan.warnings.filter((w) => w.startsWith("Timed by")), date).toEqual([]);
      expect(rideNotes({ note: null, slower: false, items: [], move: move!, usualStart: hm("9:00"), plan: null }).lines.filter((w) => w.startsWith("Timed by")), date).toEqual([]);
    }
  });

  it("says nothing of a move on that is shut, but still of the ride there", () => {
    const there: TimedRide = { fromName: "Matsumoto", toName: "Narai", readyMin: 0, leaves: [hm("10:00")], everyRide: true, unconfirmed: true };
    const on: TimedRide = { fromName: "Narai", toName: "Nakatsugawa", readyMin: 0, leaves: [hm("17:00")], everyRide: true, unconfirmed: true };
    const move: TravelMove = { fromCityId: "matsumoto", trainMin: 58, minutes: 300, beforeMin: 118, timed: [there], timedAfter: [on] };
    expect(unconfirmedRides(move)).toEqual([LINE("Matsumoto", "Narai"), LINE("Narai", "Nakatsugawa")]);
    const shutOn = { ...move, closedAfter: { mode: "bus", fromName: "A", toName: "B", range: "16 Nov – 16 Apr" } };
    expect(unconfirmedRides(shutOn)).toEqual([LINE("Matsumoto", "Narai")]);
    expect(unconfirmedRides(shutOn, "after")).toEqual([]);
  });

  it("says each line once", () => {
    const r: TimedRide = { fromName: "Narai", toName: "Matsumoto", readyMin: 0, leaves: [hm("10:00")], everyRide: true, unconfirmed: true };
    const move: TravelMove = { fromCityId: "x", trainMin: 50, minutes: 100, beforeMin: 50, timed: [r], timedAfter: [{ ...r }] };
    expect(unconfirmedRides(move)).toEqual([LINE("Narai", "Matsumoto")]);
  });

  it("says it on the card when the ride there is missed", () => {
    // The only departure is before anyone can be there, however early they set out.
    const gone: TimedRide = { fromName: "Narai", toName: "Matsumoto", readyMin: hm("3:00"), leaves: [hm("6:00")], everyRide: true, unconfirmed: true };
    const move: TravelMove = { fromCityId: "narai", trainMin: 50, minutes: 230, timed: [gone] };
    const { lines } = rideNotes({ note: null, slower: false, items: [], move, usualStart: hm("9:00"), plan: null });
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("The 06:00 from Narai to Matsumoto is the last of the day");
    expect(lines[1]).toBe(LINE("Narai", "Matsumoto"));
  });

  it("joins it to an onward note that ends a sentence, and to one that doesn't, as sentences", () => {
    // After midnight: a day in Narai on a moving date, on to Tokyo, the last stop ending at 20:00.
    const toTokyo = travelAsMove(travelAround("tokyo-city", "narai", "narai", trains, OUTSIDE), "narai", trains)!;
    expect(onwardNote({ fasterBy: null, items: [{ name: "X", startMin: hm("19:00"), durationMin: 60 }], move: toTokyo, usualStart: hm("9:00") })).toBe(
      `${copy.trip.travelDay.choice.onwardAfterMidnight("X", "20:00", false)} ${LINE("Narai", "Matsumoto")}.`);
    // An early start for the ride on, with nothing planned.
    const after: TimedRide = { fromName: "Narai", toName: "Matsumoto", readyMin: hm("1:00"), leaves: [hm("8:30")], everyRide: true, unconfirmed: true };
    const early: TravelMove = { fromCityId: "narai", trainMin: 50, minutes: 110, beforeMin: 0, timedAfter: [after] };
    const said = earlyMove(hm("9:00"), early)!;
    expect(said).toMatch(/^Set out by about 07:\d\d for the 08:30 from Narai to Matsumoto/);
    expect(onwardNote({ fasterBy: null, items: [], move: early, usualStart: hm("9:00") })).toBe(`${said}. ${LINE("Narai", "Matsumoto")}`);
  });
});
