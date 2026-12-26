import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as yaeyama from "../seed/yaeyama";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { planDay } from "@/lib/engine/schedule";
import { travelFromGraph } from "@/lib/engine/travel";
import { planTrip } from "@/lib/engine/trip";
import { cityTrainMinutes, travelAround, travelAsMove } from "@/lib/engine/travel-day";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
// The flights to Okinawa land here, so they go too.
const before = networks.filter((n) => !["yaeyama.ts", "okinawa-flights.ts"].includes(n.file));
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("yaeyama.ts", () => {
  it("is registered, and the stays start downtown and in Taketomi's village", () => {
    expect(networks.map((n) => n.file)).toContain("yaeyama.ts");
    expect(yaeyama.stations.every((s) => ["ishigaki", "taketomi", "iriomote"].includes(s.cityId!))).toBe(true);
    expect([CITY_HUBS.ishigaki, hubFor("ishigaki", g), CITY_HUBS.taketomi, hubFor("taketomi", g)]).toEqual(["ishigaki-port", "ishigaki-port", "taketomi-village", "taketomi-village"]);
    expect([CITY_HUBS.iriomote, hubFor("iriomote", g)]).toEqual(["ohara-port", "ohara-port"]);
  });

  it("each ride is one leg at the operator's fare and time, both ways", () => {
    // [from, to, fare, minutes there, minutes back]: Karry's direct bus; Azuma
    // line 9's fare triangle and timetables; both ferry companies' ¥970.
    const rides: [string, string, number, number, number][] = [
      ["ishigaki-airport", "ishigaki-port", 550, 30, 30],
      ["ishigaki-port", "yaima-village-bus", 430, 29, 30],
      ["ishigaki-port", "kabira-park-bus", 770, 42, 44],
      ["yaima-village-bus", "kabira-park-bus", 550, 13, 14],
      ["ishigaki-port", "taketomi-port", 970, 20, 20],
      // Read 25 December 2026: both ferry companies'
      // ¥2,520; Iriomote Island Transport.
      ["ishigaki-port", "ohara-port", 2520, 45, 45],
      ["ohara-port", "yubu-buffalo-bus", 450, 26, 31],
    ];
    for (const [a, b, fare, there, back] of rides) {
      for (const [x, y, min] of [[a, b, there], [b, a, back]] as const) {
        const r = route(g, x, y)!;
        expect([r.legs.length, r.fareJpy, r.fareKind, r.minutes], `${x} → ${y}`).toEqual([1, fare, "exact", min]);
        if (r.legs[0].line.startsWith("Azuma")) expect(r.legs[0].stops, `${x} → ${y} stops`).toBeGreaterThan(1);
      }
    }
  });

  it("Ishigaki to Taketomi is the ferry and the 20-minute walk to the village, both ways", () => {
    for (const [a, b] of [["ishigaki", "taketomi"], ["taketomi", "ishigaki"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.legs.map((l) => l.mode), r.minutes, r.fareJpy], `${a} → ${b}`).toEqual([a === "ishigaki" ? ["ferry", "walk"] : ["walk", "ferry"], 40, 970]);
    }
  });

  it("Iriomote is one ferry from Ishigaki", () => {
    for (const [a, b] of [["ishigaki", "iriomote"], ["iriomote", "ishigaki"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.legs.map((l) => l.mode), r.minutes, r.fareJpy], `${a} → ${b}`).toEqual([["ferry"], 45, 2520]);
    }
  });

  it("changes no journey between other cities", () => {
    const cities = MAINLAND;
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Ishigaki's and Taketomi's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const traveller = { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1];
  const closedOn = (id: string, date: string) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }), traveller, {
    date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set(),
  } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("has every one at a seeded station of its own city, but for Tamatorizaki by car", () => {
    for (const [city, n] of [["ishigaki", 5], ["taketomi", 4], ["iriomote", 2]] as const) {
      const mine = allPlaces.filter((x) => x.city === city);
      expect(mine.length, city).toBe(n);
      const ids = new Set(yaeyama.stations.filter((s) => s.cityId === city).map((s) => s.id));
      expect(mine.filter((x) => !ids.has(x.station!)).map((x) => x.id), city).toEqual(city === "ishigaki" ? ["ish-tamatorizaki"] : []);
    }
  });

  it("keeps the facts read from the official pages", () => {
    expect([p("ish-yaima-village").cost, p("ish-yaima-village").opens, p("ish-yaima-village").closes]).toEqual([1200, "09:00", "17:30"]);
    expect([p("ish-yaeyama-museum").cost, p("ish-yaeyama-museum").closedWeekdays, p("ish-yaeyama-museum").closedYearly]).toEqual([200, [1], ["12-29..01-03", "06-23..06-23"]]);
    expect([p("ish-public-market").opens, p("ish-public-market").closes]).toEqual(["09:00", "20:00"]);
    // Last check-in 15:20: even the shortest visit must start by then.
    const cart = p("tkt-water-buffalo-cart");
    expect([cart.cost, cart.opens, cart.closes, cart.taste]).toEqual([3300, "09:00", "15:50", 30]);
    expect(cart.tip).toMatch(/no cash/i);
    expect(cart.tip).toMatch(/¥3,900[^.]*New Year[^.]*March[^.]*Golden Week[^.]*July–August/);
    expect(p("ish-public-market").tip).toMatch(/food market shut 1–3 January[^.]*only on the 1st[^.]*18:00/);
    expect(p("tkt-village").tip).toMatch(/¥300[^.]*15 minutes before/);
    expect(p("tkt-kaiji-beach").tip).toMatch(/leave it on the beach/);
    expect(p("ish-kabira-bay").tip).toMatch(/swimming/i);
  });

  it("the planner leaves a place out on its closing days", () => {
    // The market: the second and fourth Sundays.
    expect([closedOn("ish-public-market", "2027-01-10"), closedOn("ish-public-market", "2027-01-24"), closedOn("ish-public-market", "2027-01-17")]).toEqual([true, true, false]);
    // A holiday, and the day after a Monday holiday (Coming of Age Day).
    expect([closedOn("ish-yaeyama-museum", "2027-02-11"), closedOn("ish-yaeyama-museum", "2027-01-12"), closedOn("ish-yaeyama-museum", "2027-01-13")]).toEqual([true, true, false]);
    expect([closedOn("ish-public-market", "2028-01-09"), closedOn("ish-public-market", "2028-01-16")]).toEqual([true, false]);
    // The buffalo cart's announced day off.
    expect([closedOn("tkt-water-buffalo-cart", "2027-01-09"), closedOn("tkt-water-buffalo-cart", "2027-01-10")]).toEqual([true, false]);
    // The market's food floor closes 1–3 January and reopens on the 4th.
    expect([closedOn("ish-public-market", "2027-01-01"), closedOn("ish-public-market", "2027-01-03"), closedOn("ish-public-market", "2027-01-04")]).toEqual([true, true, false]);
    expect([closedOn("ish-yaeyama-museum", "2027-06-23"), closedOn("ish-yaeyama-museum", "2027-01-04"), closedOn("ish-yaeyama-museum", "2027-01-05")]).toEqual([true, true, false]);
  });
});

describe("Iriomote", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const inputs = (city: string) => allPlaces.filter((x) => x.city === city).map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
  const travel = travelFromGraph(g);
  const base = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, interestTags: [], excludes: [], mobility: [] };
  const paces = ["relaxed", "standard", "packed"] as const;

  it("keeps the facts read from their own pages", () => {
    const facts = (id: string) => { const x = p(id); return [x.station, x.opens, x.closes, x.cost, x.taste]; };
    // The last cart out is 15:45, so the shortest visit is 45 minutes.
    expect(facts("iri-yubu-island")).toEqual(["yubu-buffalo-bus", "09:15", "16:30", 2000, 45]);
    // The last sailing is 15:00, for 50 to 60 minutes.
    expect(facts("iri-nakama-cruise")).toEqual(["ohara-port", "10:00", "16:00", 3500, 60]);
    expect(p("iri-yubu-island").tip).toMatch(/14:04/);
    expect(p("iri-nakama-cruise").tip).toMatch(/cancel/);
  });

  it("opens Yubu late on the high-tide mornings its page lists", () => {
    const at = (date: string) => p("iri-yubu-island").datedHours!.find((d) => d.date === date)?.opens;
    expect([at("2027-02-23"), at("2027-06-10"), at("2027-07-09"), at("2027-10-03"), at("2027-06-11")]).toEqual(["09:30", "12:15", "12:15", "10:00", undefined]);
    // Rows whose date and weekday disagree: both days are kept.
    expect([at("2027-05-25"), at("2027-05-26"), at("2027-08-17"), at("2027-08-23")]).toEqual(["09:30", "09:30", "11:00", "11:00"]);
  });

  it("a day trip to Iriomote fits the buses and boats", () => {
    // Four buses a day each way: into Yubu at 10:26, and the 14:04 is the
    // last back that meets a boat. The cruise never shares the day.
    const minutes = (a: string, b: string) => fastestBetweenCities(a, b, g)?.minutes ?? null;
    let yubu = 0;
    for (const date of ["2027-01-20", "2027-05-12", "2027-06-10", "2027-08-11"]) for (const pace of paces) {
      const move = travelAsMove({ bed: "ishigaki", origin: null, beforeMin: 45, afterMin: 45, dayTrip: true, thereMin: 45, backMin: 45, guessed: false, timed: [], timedAfter: [] }, "iriomote", minutes)!;
      expect([move.notBeforeMin, move.leaveByMin]).toEqual([600, 1020]);
      const d = planDay({ date, cityId: "iriomote", places: inputs("iriomote"), travel, traveller: { ...base, pace } as never, move });
      expect(d.items.length, `${date} ${pace}`).toBe(1);
      for (const i of d.items) if (i.placeId === "iri-yubu-island") {
        yubu++;
        expect(i.startMin, `${date} ${pace}`).toBeGreaterThanOrEqual(10 * 60 + 26);
        expect(i.endMin, `${date} ${pace}`).toBeLessThanOrEqual(14 * 60 + 3);
      }
    }
    expect(yubu).toBeGreaterThan(8);
  });
});

describe("Tamatorizaki, by car or taxi", () => {
  const plan = (places: ReturnType<typeof seedToPlaceInput>[], pace: "relaxed" | "standard" | "packed", locked: { placeId: string; startMin: number | null }[] = []) => planDay({
    date: "2027-01-20", cityId: "ishigaki", places, travel: travelFromGraph(g), locked,
    traveller: { pace, energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, interestTags: [], excludes: [], mobility: [] },
  });
  const all = allPlaces.filter((x) => x.city === "ishigaki").map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));

  it("has no stop Bento can count on, and says why", () => {
    const p = allPlaces.find((x) => x.id === "ish-tamatorizaki")!;
    expect([p.station, p.cost]).toEqual([null, 0]);
    expect(p.tip).toMatch(/car or taxi/);
    expect(p.tip).toMatch(/11:20[^.]*14:09/);
  });

  it("is left in time for the last boat on a day trip, 45 minutes back to the port", () => {
    const trains = cityTrainMinutes(g);
    // The last each way Bento plans on (DEPARTURES).
    let seen = 0;
    for (const [bed, boat] of [["iriomote", 16 * 60 + 10], ["taketomi", 17 * 60 + 30]] as const) {
      const move = travelAsMove(travelAround(bed, null, "ishigaki", trains), "ishigaki", trains)!;
      const day = (pace: "relaxed" | "standard" | "packed", interestTags: ("nature" | "history")[], locked: { placeId: string; startMin: number | null }[] = []) => planDay({
        date: "2027-05-12", cityId: "ishigaki", places: all, travel: travelFromGraph(g), move, locked, onlyDay: true,
        traveller: { pace, energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, interestTags, excludes: [], mobility: [] },
      });
      for (const pace of ["relaxed", "standard", "packed"] as const) for (const tags of [[], ["nature"], ["history"]] as ("nature" | "history")[][]) {
        for (const i of day(pace, tags).items) if (i.placeId === "ish-tamatorizaki") { seen++; expect(i.startMin! + i.durationMin! + 45, `${bed} ${pace} ${tags}`).toBeLessThanOrEqual(boat); }
      }
      // One pinned too late says so.
      const late = day("standard", [], [{ placeId: "ish-tamatorizaki", startMin: boat - 50 }]);
      expect(late.warnings.join(" "), bed).toMatch(/last/);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("takes no stay away from Kabira Bay, and is planned when asked for", () => {
    const trains = cityTrainMinutes(g);
    const base = { energy: 0.5, discovery: 0.5, excludes: [], mobility: [] };
    const without = all.filter((x) => x.id !== "ish-tamatorizaki");
    for (const from of ["naha", "tokyo-city", "taketomi"]) for (const nights of [1, 2]) for (const crowdTolerance of [0.2, 0.7]) for (const pace of ["relaxed", "standard", "packed"] as const) for (const tags of [[], ["nature"], ["history"]] as ("nature" | "history")[][]) {
      const days = ["2027-01-19", "2027-01-20"].slice(0, nights).map((date, k) => ({ date, cityId: "ishigaki", bed: "ishigaki", ...(k ? {} : { movingFrom: from }) }));
      const ids = (places: typeof all) => planTrip({ days, traveller: { ...base, pace, crowdTolerance, interestTags: tags }, budgetByCity: {}, placesByCity: { ishigaki: places }, travel: travelFromGraph(g), trainMinutes: trains }).days.flatMap((d) => d.items.map((i) => i.placeId));
      if (ids(without).includes("ish-kabira-bay")) expect(ids(all), `${from} ${nights} ${pace} ${tags}`).toContain("ish-kabira-bay");
    }
    for (const pace of ["relaxed", "standard", "packed"] as const) expect(plan(all, pace, [{ placeId: "ish-tamatorizaki", startMin: null }]).items.map((i) => i.placeId), pace).toContain("ish-tamatorizaki");
  });
});
