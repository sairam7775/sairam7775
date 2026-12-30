import { describe, expect, it, vi } from "vitest";
import { buildGraph } from "@/lib/transit/graph";
import { stations, edges } from "@/lib/transit/seed";
import { placeSeeds } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { allocateDates, assessRoute, hubFor, routeBetweenCities, type CityFacts } from "@/lib/engine/route";
import { travelDayParts, travelDays } from "../travel-days";
import { planTrip } from "@/lib/engine/trip";
import { eveningFrom, planDay } from "@/lib/engine/schedule";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes, MOVE_ALLOWANCE_MIN, travelDayMoves } from "@/lib/engine/travel-day";
import { dayStats } from "@/lib/engine/day-stats";
import { usualDayStart } from "@/lib/engine/schedule";
import { DAY_BUDGET_MINUTES } from "@/lib/types";
import { parseClock, parseWindow } from "@/lib/engine/filter";
import { closedYearlyOn } from "@/lib/engine/closures";
import { closedMustSees } from "../ready-made/closed";
import type { PlaceInput, TravelMove } from "@/lib/engine/types";
import type { TravelPace } from "@/lib/types";
import { copy } from "@/copy";
import { readyMadeTrips } from "../ready-made";
import { READY_MADE_CITIES } from "../ready-made/types";
import { readyMadeStops, readyMadeToPlan } from "../ready-made/to-plan";

// Each test plans trips over the whole network, which grows with every city.
// About a second each here, but one took more than Vitest's 5-second default
// on CI's runners in December 2026 (PR #194's first run).
vi.setConfig({ testTimeout: 30_000 });

/** Every ready-made trip, checked against the seeds as the live database
 *  will hold them once the owner has signed them off (every place treated
 *  as verified, every city as planned). The live tiers are a publishing
 *  step, not something a test can see: READY_MADE_CITIES says so. */
const graph = buildGraph(stations, edges);
const travel = travelFromGraph(graph);
const allPlaces = placeSeeds.flatMap((s) => s.places);
const placeById = new Map(allPlaces.map((p) => [p.id, p]));
const placesByCity: Record<string, PlaceInput[]> = {};
for (const p of allPlaces) (placesByCity[p.city] ??= []).push(seedToPlaceInput(p));
const facts = new Map<string, CityFacts>(
  READY_MADE_CITIES.map((id) => [id, { id, name: id, tier: "deep", verifiedPlaces: placesByCity[id]?.length ?? 0, transitNote: null, hubStation: hubFor(id, graph) }]),
);
const trainMinutes = cityTrainMinutes(graph, facts);
const inputById = new Map(Object.values(placesByCity).flat().map((p) => [p.id, p]));

// Each day of the week (Monday 10 to Sunday 16 May 2027), then one start
// in each season, then two over the year-end break (30 Dec and 1 Jan), when
// many museums, castles and gardens close (`closedYearly`). The trips run on
// from there, so every day of a long trip meets several weekdays too. What a
// season changes is the scoring (season tags) only: a place has one set of
// hours all year (the shortest, when they vary), and public holidays aren't
// in the data, so neither is tested here.
const WEEK = ["2027-05-10", "2027-05-11", "2027-05-12", "2027-05-13", "2027-05-14", "2027-05-15", "2027-05-16"];
const SEASONS = { winter: "2027-01-20", spring: "2027-04-01", summer: "2027-07-17", autumn: "2026-11-24" };
const YEAR_END = ["2026-12-30", "2027-01-01"];
const STARTS = [...WEEK, ...Object.values(SEASONS), ...YEAR_END];

// Every start from 11 Dec to 5 Jan. The yearly closures in the seeds run
// from 25 Dec at the earliest to 4 Jan at the latest, so this covers every
// start whose days can meet one, the 14-day trip included. Checked for
// refusal, and each start that isn't refused planned at one pace and crowd
// setting.
const addDay = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const WINDOW = Array.from({ length: 26 }, (_, i) => addDay("2026-12-11", i));

// A start that would put a must-see on a day it is closed is refused before
// anything is planned (`closedMustSees`: the picker, and suggest_route for a
// trip with dates; the owner's call, 21 Nov 2026). Over the year-end window
// these are every refused start, with the must-sees that refuse it: Osaka
// Castle (28 Dec – 1 Jan), Himeji Castle and Koko-en (29–30 Dec) and the
// Peace Memorial Museum (30–31 Dec).
// Every other start must plan with every must-see open.
const REFUSED: Record<string, Record<string, string[]>> = {
  "osaka-day": Object.fromEntries(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"].map((d) => [d, ["Osaka Castle"]])),
  "osaka-kyoto-nara-5": Object.fromEntries(["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"].map((d) => [d, ["Osaka Castle"]])),
  "classic-7": Object.fromEntries(["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"].map((d) => [d, ["Osaka Castle"]])),
  "osaka-kobe-3": Object.fromEntries(["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30"].map((d) => [d, ["Osaka Castle"]])),
  "osaka-koyasan-kyoto-7": Object.fromEntries(["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"].map((d) => [d, ["Osaka Castle"]])),
  "kansai-hiroshima-7": {
    "2026-12-22": ["Osaka Castle"],
    "2026-12-23": ["Osaka Castle"],
    "2026-12-24": ["Osaka Castle"],
    "2026-12-25": ["Osaka Castle"],
    "2026-12-26": ["Osaka Castle"],
    "2026-12-27": ["Himeji Castle", "Koko-en Garden", "Peace Memorial Museum"],
    "2026-12-28": ["Himeji Castle", "Koko-en Garden", "Peace Memorial Museum"],
  },
  // Kumamoto Castle (29 Dec) and the Atomic Bomb Museum (29–31 Dec).
  "kyushu-7": {
    "2026-12-24": ["Kumamoto Castle"],
    "2026-12-25": ["Atomic Bomb Museum and Hypocenter Park"],
    "2026-12-26": ["Atomic Bomb Museum and Hypocenter Park"],
    "2026-12-27": ["Atomic Bomb Museum and Hypocenter Park"],
  },
  "tokyo-to-miyajima-10": {
    "2026-12-19": ["Osaka Castle"],
    "2026-12-20": ["Osaka Castle"],
    "2026-12-21": ["Osaka Castle"],
    "2026-12-22": ["Osaka Castle"],
    "2026-12-23": ["Osaka Castle"],
    "2026-12-24": ["Peace Memorial Museum"],
    "2026-12-25": ["Peace Memorial Museum"],
  },
  "all-nine-14": {
    "2026-12-16": ["Osaka Castle"],
    "2026-12-17": ["Osaka Castle"],
    "2026-12-18": ["Himeji Castle", "Koko-en Garden", "Osaka Castle"],
    "2026-12-19": ["Himeji Castle", "Koko-en Garden", "Osaka Castle"],
    "2026-12-20": ["Osaka Castle"],
    "2026-12-21": ["Peace Memorial Museum"],
    "2026-12-22": ["Peace Memorial Museum"],
  },
};
const PACES: TravelPace[] = ["relaxed", "standard", "packed"];
const CROWDS = [0.2, 0.6]; // an early riser (07:00) and a 09:00 start

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("ready-made trips", () => {
  it("has the proposed list: one trip per agreed idea, unique ids", () => {
    const ids = readyMadeTrips.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const byLength = (n: number) => readyMadeTrips.filter((t) => t.days === n).length;
    expect([1, 2, 3, 5, 7, 10, 14].map(byLength)).toEqual([8, 2, 8, 2, 6, 2, 1]);
  });

  it("ends the trips through Hiroshima back in Osaka, for a flight home from Kansai Airport", () => {
    // 23 Nov 2026 (the owner's call): these three ended in Hiroshima, far
    // from where they arrive. The direction note means the long trips to
    // end in Osaka for Kansai.
    for (const id of ["kansai-hiroshima-7", "tokyo-to-miyajima-10", "all-nine-14"]) {
      const trip = readyMadeTrips.find((t) => t.id === id)!;
      const stays = trip.route.filter((c) => c.nights > 0);
      expect(stays.at(-1)?.cityId, id).toBe("osaka-city");
      expect(readyMadeToPlan(trip, WEEK[0]).days.at(-1)?.cityId, id).toBe("osaka-city");
      expect(copy.readyMade.trips[trip.id].summary, id).toMatch(/Kansai Airport/);
    }
  });

  it("has a title, a summary and a reason for every city, with no times, fares or durations", () => {
    expect(Object.keys(copy.readyMade.trips).sort()).toEqual(readyMadeTrips.map((t) => t.id).sort());
    for (const t of readyMadeTrips) {
      const text = copy.readyMade.trips[t.id];
      const reasons: Record<string, string> = text.reasons;
      expect(Object.keys(reasons).sort(), t.id).toEqual([...new Set(t.route.map((c) => c.cityId))].sort());
      for (const line of [text.title, text.summary, ...Object.values(reasons)]) {
        expect(line.trim(), t.id).not.toBe("");
        // A number in the words would be a time, a fare, a duration or a count
        // the engine owns.
        expect(line, t.id).not.toMatch(/\d|¥|\byen\b|\bminutes?\b|\bhours?\b|\bmins?\b/i);
      }
    }
  });

  for (const trip of readyMadeTrips) {
    describe(trip.id, () => {
      it("uses only known cities in the allowed set and places that exist in that day's city", () => {
        for (const c of trip.route) expect(READY_MADE_CITIES as readonly string[], c.cityId).toContain(c.cityId);
        const plan = readyMadeToPlan(trip, WEEK[0]);
        trip.mustSee.forEach((ids, i) => {
          for (const id of ids) {
            expect(placeById.has(id), `day ${i + 1}: ${id}`).toBe(true);
            expect(placeById.get(id)!.city, `day ${i + 1}: ${id}`).toBe(plan.days[i].cityId);
          }
        });
      });

      it("has its nights add up to its length, one list per day, at most three each, no place twice", () => {
        expect(sum(trip.route.map((c) => c.nights))).toBe(trip.days - 1);
        expect(trip.mustSee).toHaveLength(trip.days);
        for (const ids of trip.mustSee) {
          expect(ids.length).toBeGreaterThanOrEqual(1);
          expect(ids.length).toBeLessThanOrEqual(3);
        }
        const all = trip.mustSee.flat();
        expect(new Set(all).size).toBe(all.length);
      });

      if (trip.days > 1) {
        it("keeps the arrival and departure days light: one must-see at most", () => {
          expect(trip.mustSee[0].length, "day 1").toBeLessThanOrEqual(1);
          expect(trip.mustSee[trip.days - 1].length, `day ${trip.days}`).toBeLessThanOrEqual(1);
        });
      }

      it("gives every zero-night city one day, and every stay at least one of its own", () => {
        const zero = trip.route.filter((c) => c.nights === 0).map((c) => c.cityId).sort();
        expect(trip.dayTrips.map((d) => d.cityId).sort()).toEqual(zero);
        const dayNumbers = trip.dayTrips.map((d) => d.day);
        expect(new Set(dayNumbers).size).toBe(dayNumbers.length);
        for (const n of dayNumbers) expect(n >= 1 && n <= trip.days, `day ${n}`).toBe(true);
        const plan = readyMadeToPlan(trip, WEEK[0]);
        expect(plan.days).toHaveLength(trip.days);
        expect(plan.endDate).toBe(plan.days[plan.days.length - 1].date);
        for (const c of trip.route.filter((x) => x.nights > 0)) expect(plan.days.some((d) => d.cityId === c.cityId), c.cityId).toBe(true);
      });

      it("is not overpacked and has a known train between every pair of cities", () => {
        const a = assessRoute(trip.route, facts, graph, trip.days - 1, readyMadeStops(trip));
        expect(a.verdict, a.arithmetic).not.toBe("overpacked");
        expect(a.nightsMismatch).toBeNull();
        expect(a.legs.filter((l) => l.minutes == null).map((l) => `${l.fromCityId} → ${l.toCityId}`)).toEqual([]);
      });

      it("shows on each travel day's card the train the planner allows for, from where the traveller slept to the day's city", () => {
        // all-nine-14, 23 Nov 2026: day 6's card went Tokyo → Yokohama →
        // Kyoto (Yokohama was the day before) while the plan allowed for
        // Tokyo → Kyoto.
        const plan = readyMadeToPlan(trip, WEEK[0]);
        const a = assessRoute(plan.route, facts, graph, trip.days - 1, readyMadeStops(trip));
        const cards = travelDays(allocateDates(plan.startDate, plan.route, plan.endDate), a.legs);
        for (const d of plan.days) {
          const legs = cards.get(d.date) ?? [];
          if (!d.movingFrom) {
            expect(legs, d.date).toEqual([]);
            continue;
          }
          const { there } = travelDayParts(legs, d.cityId);
          expect(there.map((l) => `${l.fromCityId}>${l.toCityId}`), d.date).toEqual([`${d.movingFrom}>${d.cityId}`]);
          expect(there[0].minutes, d.date).toBe(trainMinutes(d.movingFrom, d.cityId));
        }
      });

      it("is refused on exactly the starts that put a must-see on a closed day", () => {
        const found: Record<string, string[]> = {};
        for (const start of [...new Set([...STARTS, ...WINDOW])]) {
          const closed = closedMustSees(trip, start, placeById);
          if (closed.length) found[start] = closed.map((c) => c.name);
        }
        expect(found).toEqual(REFUSED[trip.id] ?? {});
      });

      it("never puts two must-see places that conflict on one day (pins skip the planner's check)", () => {
        trip.mustSee.forEach((ids, i) => {
          for (const a of ids)
            for (const b of ids) {
              if (a === b) continue;
              expect(placeById.get(a)!.conflicts ?? [], `day ${i + 1}: ${a} / ${b}`).not.toContain(b);
            }
        });
      });

      it("plans every day and keeps every must-see, open and in its hours, for a start on each weekday and with each season's scoring", () => {
        const bad: string[] = [];
        for (const start of [...new Set([...STARTS, ...WINDOW])]) {
          // Refused before planning: no traveller gets this start.
          if (closedMustSees(trip, start, placeById).length) continue;
          // The year-end window at one setting; the rest at every one.
          const everySetting = STARTS.includes(start);
          for (const pace of everySetting ? PACES : ["standard" as const])
            for (const crowdTolerance of everySetting ? CROWDS : [0.6]) {
              const input = readyMadeToPlan(trip, start);
              const plan = planTrip({
                days: input.days,
                traveller: { pace, interestTags: [], energy: 0.5, crowdTolerance, discovery: 0.5, excludes: [], mobility: [] },
                budgetByCity: {},
                placesByCity,
                travel,
                trainMinutes,
              });
              plan.days.forEach((day, i) => {
                const at = `${start} ${pace} crowd ${crowdTolerance} day ${i + 1} (${day.date})`;
                const must = trip.mustSee[i];
                // A relaxed day with trains in it (a travel day, or a day
                // trip there and back since the planner counts its trains,
                // as the day box and Bento Man do) may hold only its
                // must-sees: the trains take the time a stop of the
                // planner's own would have had (engine.md). The relaxed
                // Yokohama day is Chinatown's four hours and the trains.
                const relaxedTrains = pace === "relaxed" && (input.days[i].movingFrom != null || (input.days[i].bed != null && input.days[i].cityId !== input.days[i].bed));
                if (day.items.length < (relaxedTrains ? must.length : Math.max(2, must.length))) bad.push(`${at}: only ${day.items.length} stops`);
                const weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay();
                for (const id of must) {
                  const item = day.items.find((x) => x.placeId === id);
                  const seed = placeById.get(id)!;
                  if (!item) { bad.push(`${at}: ${id} missing`); continue; }
                  if (seed.closedWeekdays?.includes(weekday)) bad.push(`${at}: ${id} is closed that day`);
                  const yearly = closedYearlyOn(seed, day.date);
                  if (yearly) bad.push(`${at}: ${id} is closed that date every year`);
                  if (seed.booking === "required") bad.push(`${at}: ${id} needs a ticket`);
                  const closes = parseClock(seed.closes);
                  if (closes != null && item.endMin > closes) bad.push(`${at}: ${id} runs past closing`);
                }
                // The right time of day (time-of-day.test.ts): an evening-only
                // place (flagged, or opening at 17:00 or later) never by day,
                // nor a must-see whose best windows are all evening; one the
                // planner chose waits an hour at most for its evening; and
                // "unavoidable" only on a travel day, or a day trip, that
                // can't start before every quiet window has passed.
                day.items.forEach((x, k) => {
                  const wins = (placeById.get(x.placeId)!.window ?? []).map(parseWindow);
                  const only = eveningFrom(inputById.get(x.placeId)!);
                  const pinWindow = x.locked && wins.length && wins.every((w) => w.after != null && w.after >= 17 * 60) ? Math.min(...wins.map((w) => w.after!)) : null;
                  const floor = only ?? pinWindow;
                  if (floor != null && x.startMin < floor) bad.push(`${at}: ${x.placeId} by day`);
                  if (only != null && !x.locked && k > 0) {
                    const arrive = day.items[k - 1].endMin + (x.arriveBy?.minutes ?? 0);
                    const meals = day.meals.filter((m) => m.startMin >= arrive && m.startMin < x.startMin).reduce((n, m) => n + m.endMin - m.startMin, 0);
                    const wait = x.startMin - arrive - meals;
                    if (wait > 60) bad.push(`${at}: ${x.placeId} waits ${wait} min for its evening`);
                  }
                  if (x.reason.includes(copy.plan.reasons.busiestHour)) {
                    // A day trip too, when even a 07:00 start gets there
                    // after it (Chureito Pagoda "before 9:00", from Tokyo).
                    const { bed, cityId, movingFrom } = input.days[i];
                    const tripThere = movingFrom == null && bed != null && bed !== cityId ? trainMinutes(bed, cityId) : null;
                    const from = tripThere == null ? day.startMin : 7 * 60 + tripThere;
                    const reachable = wins.some((w) => (w.before != null && from <= w.before) || w.after != null);
                    if ((movingFrom == null && tripThere == null) || reachable) bad.push(`${at}: ${x.placeId} called unavoidable`);
                  }
                });
                // The whole day, pins included, holds no conflicting pair.
                for (const x of day.items)
                  for (const y of day.items)
                    if ((placeById.get(x.placeId)!.conflicts ?? []).includes(y.placeId)) bad.push(`${at}: ${x.placeId} with ${y.placeId}`);
                for (const w of day.warnings) if (/pinned/i.test(w)) bad.push(`${at}: ${w}`);
                // Every warning speaks only of this day's stops: one naming a
                // place of the city names one the day holds. (A name inside
                // the name of a stop the day holds doesn't count.)
                const inDay = day.items.map((x) => x.name);
                for (const w of day.warnings)
                  for (const p of placesByCity[day.cityId] ?? []) {
                    if (inDay.includes(p.name) || !w.includes(p.name)) continue;
                    if (inDay.some((n) => n.includes(p.name) && w.includes(n))) continue;
                    bad.push(`${at}: "${w}" names ${p.name}, not in the day`);
                  }
                // A full day has at least one stop the planner chose, and no
                // chosen stop had to make way for a must-see; a relaxed day
                // with trains in it may hold only its must-sees (above).
                const full = (trip.days === 1 || (i > 0 && i < trip.days - 1)) && !relaxedTrains;
                if (full && !day.items.some((x) => !x.locked)) bad.push(`${at}: nothing chosen around the must-sees`);
                const madeWay = new Set(must.map((id) => copy.plan.leftOut.makesPinLate(placeById.get(id)!.name)));
                for (const r of day.considered) if (r.stage === "validate" && madeWay.has(r.detail)) bad.push(`${at}: ${r.placeId} ${r.detail}`);
              });
            }
        }
        expect(bad).toEqual([]);
        // Every start, pace and crowd setting: Tokyo's trips plan over the
        // whole Kanto network, which takes a few seconds on a busy runner.
      }, 30_000);
    });
  }
});

it("goes from Hakone to Kyoto by the Shinkansen from Odawara, never back through Tokyo", () => {
  const r = routeBetweenCities("hakone", "kyoto-city", graph)!;
  expect(r.legs.map((l) => l.line)).toEqual(["Hakone Tozan Train", "Hakone Tozan Line · Local", "Tokaido Shinkansen · Hikari"]);
  // Gora → Odawara is one Tozan ticket at the through fare (fares.ts).
  expect(r.fareJpy).toBe(770 + 11_770);
});

it("takes the ride there and back out of a Hakone, Nikko, Mount Fuji or Shirakawa-go day", () => {
  // Codex review, Dec 2026: as one-day trips they started in Hakone at 09:00.
  for (const [id, city] of [["tokyo-hakone-3", "hakone"], ["tokyo-nikko-3", "nikko"], ["tokyo-fuji-3", "kawaguchiko"], ["kanazawa-shirakawago-3", "shirakawa-go"]]) {
    const input = readyMadeToPlan(readyMadeTrips.find((t) => t.id === id)!, "2027-05-12");
    const day = planTrip({ days: input.days, traveller: { pace: "standard", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [] }, budgetByCity: {}, placesByCity, travel, trainMinutes }).days[1];
    const base = input.route[0].cityId;
    const there = trainMinutes(base, city)!;
    expect(there, id).toBeGreaterThan(80);
    expect(day.budgetMin, id).toBe(DAY_BUDGET_MINUTES.standard - there - trainMinutes(city, base)!);
    expect(day.startMin, id).toBeGreaterThanOrEqual(usualDayStart(0.6) + there);
  }
});

it("takes the ride from where the train lands out of a day trip, both ways", () => {
  // Codex review, Dec 2026: Oishi Park the minute the train reached the lake.
  const input = readyMadeToPlan(readyMadeTrips.find((t) => t.id === "tokyo-fuji-3")!, "2027-05-12");
  const traveller = { pace: "standard" as const, interestTags: [], energy: 0.5, crowdTolerance: 0.2, discovery: 0.5, excludes: [], mobility: [] };
  const plan = (days: typeof input.days) => planTrip({ days, traveller, budgetByCity: {}, placesByCity, travel, trainMinutes }).days[1];
  const day = plan(input.days);
  const hub = { ...inputById.get("kwg-oishi-park")!, id: "hub", nearestStation: hubFor("kawaguchiko", graph), stationWalkMin: 0, lat: null, lon: null };
  const ride = travel(hub, inputById.get(day.items[0].placeId)!)!.minutes;
  const arrive = usualDayStart(0.2) + trainMinutes("tokyo-city", "kawaguchiko")!;
  expect(ride).toBeGreaterThan(0);
  expect(day.items[0].startMin).toBeGreaterThanOrEqual(arrive + ride);

  // Re-planned from its own first start, it doesn't slip later.
  const again = (dayStartMin: number, startNamed = false) => planDay({ date: day.date, cityId: "kawaguchiko", places: placesByCity.kawaguchiko, traveller: { ...traveller, budgetBand: null }, travel, locked: [{ placeId: "kwg-oishi-park" }], maxItems: 1, dayStartMin, startNamed,
    move: { fromCityId: "tokyo-city", trainMin: 160, minutes: 320, beforeMin: 160, dayTrip: true } }).items[0].startMin;
  const first = again(usualDayStart(0.2) + 160);
  expect(first).toBeGreaterThan(usualDayStart(0.2) + 160);
  expect(again(first)).toBe(first);
  // A start the traveller names is theirs.
  expect(again(600, true)).toBe(600);
});

it("has a Koyasan guest back in town by 17:00, the trip's must-see included", () => {
  // Dec 2026: the planner's own stops pushed Okunoin, a pin, to a 17:10 return.
  const at = hubFor("koyasan", graph)!;
  for (const start of STARTS) for (const pace of PACES) for (const crowdTolerance of CROWDS) {
    const input = readyMadeToPlan(readyMadeTrips.find((t) => t.id === "osaka-koyasan-kyoto-7")!, start);
    const day = planTrip({ days: input.days, traveller: { pace, interestTags: [], energy: 0.5, crowdTolerance, discovery: 0.5, excludes: [], mobility: [] }, budgetByCity: {}, placesByCity, travel, trainMinutes }).days.find((d) => d.cityId === "koyasan")!;
    expect(day.items.map((i) => i.placeId), start).toContain("koy-okunoin");
    for (const i of day.items) {
      const p = inputById.get(i.placeId)!;
      const back = travel(p, { ...p, id: "hub", category: "station", physicalDemand: null, nearestStation: at, stationWalkMin: 0, lat: null, lon: null })!.minutes;
      expect(i.endMin + back, `${start} ${pace} ${crowdTolerance} ${i.placeId}`).toBeLessThanOrEqual(17 * 60);
    }
  }
});

it("moves no start but a day trip's: not an ordinary day's, not a travel day's", () => {
  const start = (move?: TravelMove) => planDay({ date: "2027-05-13", cityId: "kawaguchiko", places: placesByCity.kawaguchiko, travel, locked: [{ placeId: "kwg-oishi-park" }], maxItems: 1, dayStartMin: 480, move,
    traveller: { pace: "standard", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null } }).items[0].startMin;
  expect(start()).toBe(480);
  expect(start({ fromCityId: "tokyo-city", trainMin: 160, minutes: 220 })).toBe(480);
});

it("adds a stop to a day trip only if the rides to and from the hub leave time for it", () => {
  const over: string[] = [];
  for (const city of ["nara-city", "hiroshima-city", "kawaguchiko"]) for (const pace of PACES) for (const crowdTolerance of CROWDS) for (const each of [30, 100, 130]) for (const interest of ["nature", "shrines", "art"] as const) {
    const d = planDay({ date: "2027-05-13", cityId: city, places: placesByCity[city], travel, move: { fromCityId: "tokyo-city", trainMin: each, minutes: 2 * each, beforeMin: each, dayTrip: true },
      traveller: { pace, interestTags: [interest], energy: 0.5, crowdTolerance, discovery: 0.5, excludes: [], mobility: [], budgetBand: null } });
    if (d.items.length < 2) continue; // the one stop a day always has
    const [a, b] = [d.items[0], d.items.at(-1)!].map((it) => inputById.get(it.placeId)!);
    const hub = { ...a, id: "hub", physicalDemand: null, category: "station", nearestStation: hubFor(city, graph), stationWalkMin: 0, lat: null, lon: null };
    const spent = d.items.reduce((n, it) => n + it.durationMin + (it.arriveBy?.minutes ?? 0), 0) + (travel(hub, a)?.minutes ?? 0) + (travel(b, hub)?.minutes ?? 0);
    if (spent > d.budgetMin) over.push(`${city} ${pace} ${crowdTolerance} ${each} ${interest}: ${spent} of ${d.budgetMin}`);
  }
  expect(over).toEqual([]);
}, 30_000);

it("gets to Hakone's sights by the mountain train before a travel day there starts", () => {
  // Read-through, Dec 2026: Owakudani at 10:53, the minute the train from
  // Tokyo reached Hakone-Yumoto, an hour's ride below it.
  expect(trainMinutes("tokyo-city", "hakone")).toBeGreaterThanOrEqual(53 + 40);
});

describe("readyMadeToPlan", () => {
  const trip = readyMadeTrips.find((t) => t.id === "kyoto-nara-3")!;

  it("lays the route on the calendar with the day trip moved to its city and the must-sees pinned", () => {
    const p = readyMadeToPlan(trip, "2026-11-24");
    expect(p.endDate).toBe("2026-11-26");
    expect(p.route.map((c) => [c.cityId, c.nights])).toEqual([["kyoto-city", 2], ["nara-city", 0]]);
    expect(p.route.every((c) => c.reason.length > 0)).toBe(true);
    expect(p.days.map((d) => [d.date, d.cityId])).toEqual([
      ["2026-11-24", "kyoto-city"],
      ["2026-11-25", "nara-city"],
      ["2026-11-26", "kyoto-city"],
    ]);
    expect(p.dayTrips).toEqual([{ date: "2026-11-25", cityId: "nara-city" }]);
    expect(p.days[1].locked).toEqual(trip.mustSee[1].map((placeId) => ({ placeId })));
  });

  it("marks each travel day with the stay the traveller moves from, and no other day", () => {
    const five = readyMadeToPlan(readyMadeTrips.find((t) => t.id === "osaka-kyoto-nara-5")!, "2026-11-24");
    expect(five.days.map((d) => d.movingFrom)).toEqual([undefined, undefined, "osaka-city", undefined, undefined]);
    expect(readyMadeToPlan(trip, "2026-11-24").days.every((d) => d.movingFrom === undefined)).toBe(true);
    // Himeji on the way to Hiroshima: the day there starts after the ride from Kyoto.
    const seven = readyMadeToPlan(readyMadeTrips.find((t) => t.id === "kansai-hiroshima-7")!, "2026-11-24");
    expect(seven.days.map((d) => [d.cityId, d.movingFrom])).toEqual([
      ["kyoto-city", undefined],
      ["kyoto-city", undefined],
      ["himeji", "kyoto-city"],
      ["hiroshima-city", undefined],
      ["osaka-city", "hiroshima-city"],
      ["nara-city", undefined],
      ["osaka-city", undefined],
    ]);
  });

  it("gives each day the stay it sleeps in, so a day trip is timed from it", () => {
    const seven = readyMadeToPlan(readyMadeTrips.find((t) => t.id === "kansai-hiroshima-7")!, "2026-11-24");
    expect(seven.days.map((d) => d.bed)).toEqual(["kyoto-city", "kyoto-city", "hiroshima-city", "hiroshima-city", "osaka-city", "osaka-city", "osaka-city"]);
    // A one-day trip has no night anywhere.
    expect(readyMadeToPlan(readyMadeTrips.find((t) => t.id === "nara-day")!, "2026-11-24").days[0].bed).toBeUndefined();
  });

  // One travel rule for a date (`travelDayMoves`): the ready-made planner
  // takes a day trip's trains there and back, and a day on the way's ride
  // on, out of the day, as the day box and Bento Man do. Before, it planned
  // the Nara day trip as a whole day from 09:00.
  it("plans a day trip inside a longer trip within the day its trains leave, starting after the train there", () => {
    const input = readyMadeToPlan(trip, "2026-11-24");
    const plan = planTrip({ days: input.days, traveller: { pace: "standard", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [] }, budgetByCity: {}, placesByCity, travel, trainMinutes });
    const there = trainMinutes("kyoto-city", "nara-city")!;
    const back = trainMinutes("nara-city", "kyoto-city")!;
    const nara = plan.days[1];
    expect(nara.cityId).toBe("nara-city");
    expect(nara.budgetMin).toBe(DAY_BUDGET_MINUTES.standard - there - back);
    expect(nara.startMin).toBeGreaterThanOrEqual(usualDayStart(0.6) + there);
    expect(nara.activeMin).toBeLessThanOrEqual(nara.budgetMin);
    // Himeji on the way to Hiroshima: the move there and the ride on.
    const seven = readyMadeToPlan(readyMadeTrips.find((t) => t.id === "kansai-hiroshima-7")!, "2026-11-24");
    const himeji = planTrip({ days: seven.days, traveller: { pace: "standard", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [] }, budgetByCity: {}, placesByCity, travel, trainMinutes }).days[2];
    expect(himeji.budgetMin).toBe(DAY_BUDGET_MINUTES.standard - MOVE_ALLOWANCE_MIN - trainMinutes("kyoto-city", "himeji")! - trainMinutes("himeji", "hiroshima-city")!);
  });

  it("leaves no day of a freshly planned trip over its budget in the day box because of trains", () => {
    const bad: string[] = [];
    for (const t of readyMadeTrips)
      for (const pace of PACES) {
        const input = readyMadeToPlan(t, "2027-05-10");
        const plan = planTrip({ days: input.days, traveller: { pace, interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [] }, budgetByCity: {}, placesByCity, travel, trainMinutes });
        // The box's measure, from the route, as `tripMoves` gives it.
        const moves = travelDayMoves(input.startDate, input.endDate, input.route, trainMinutes);
        for (const d of plan.days) {
          const box = dayStats(d.items.map((i) => ({ startMin: i.startMin, durationMin: i.durationMin, arriveMinutes: i.arriveBy?.minutes ?? null })), pace, moves(d.date, d.cityId)?.minutes ?? 0);
          const at = `${t.id} ${pace} ${d.date} ${d.cityId}`;
          if (box.budgetMin !== d.budgetMin) bad.push(`${at}: box ${box.budgetMin} min, planned ${d.budgetMin}`);
          if (box.overBy > Math.max(0, d.activeMin - d.budgetMin)) bad.push(`${at}: over by ${box.overBy}`);
        }
      }
    expect(bad).toEqual([]);
  }, 30_000);

  it("refuses a start that is not a real date", () => {
    expect(() => readyMadeToPlan(trip, "2026-02-30")).toThrow();
    expect(() => readyMadeToPlan(trip, "next week")).toThrow();
  });
});
