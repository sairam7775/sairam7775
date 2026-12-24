import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as north from "../seed/okinawa-north";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { hardFilter } from "@/lib/engine/filter";
import { savedDayProblems } from "@/lib/engine/fit";
import { planDay } from "@/lib/engine/schedule";
import { cityTrainMinutes, travelDayMoves } from "@/lib/engine/travel-day";
import { travelFromGraph } from "@/lib/engine/travel";
import { copy } from "@/copy";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "okinawa-north.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("okinawa-north.ts", () => {
  it("is registered, and Motobu's stays start at Kinen-koen-mae", () => {
    expect(networks.map((n) => n.file)).toContain("okinawa-north.ts");
    expect(north.stations.every((s) => s.cityId === "motobu")).toBe(true);
    expect([CITY_HUBS.motobu, hubFor("motobu", g)]).toEqual(["kinen-koen-mae", "kinen-koen-mae"]);
  });

  it("each Yanbaru Express ride is one leg at the fare triangle's fare, both ways", () => {
    // [from, to, fare, minutes there, back, stops there, back]: the slowest
    // bus each way (time-d / time-u, from 1 November 2025; fares 251101). The
    // buses back skip stop 6, Omoromachi Ekimae.
    const rides: [string, string, number, number, number, number, number][] = [
      ["kenchomae", "kinen-koen-mae", 1900, 130, 137, 23, 22],
      ["naha-airport", "kinen-koen-mae", 2000, 140, 156, 24, 23],
      ["kenchomae", "nakijin-castle-entrance", 2000, 147, 154, 27, 26],
      ["naha-airport", "nakijin-castle-entrance", 2100, 157, 172, 28, 27],
      ["kinen-koen-mae", "nakijin-castle-entrance", 300, 17, 17, 4, 4],
    ];
    for (const [a, b, fare, there, back, stopsThere, stopsBack] of rides) {
      for (const [x, y, min, stops] of [[a, b, there, stopsThere], [b, a, back, stopsBack]] as const) {
        const r = route(g, x, y)!;
        expect([r.legs.length, r.legs[0].operator, r.fareJpy, r.fareKind, r.minutes, r.legs[0].stops], `${x} → ${y}`).toEqual([1, "yanbaru-express", fare, "exact", min, stops]);
      }
    }
  });

  it("Naha to Motobu is the bus from Kenchomae, and back", () => {
    for (const [a, b, min] of [["naha", "motobu", 130], ["motobu", "naha", 137]] as const) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.legs.map((l) => l.mode), r.minutes, r.fareJpy], `${a} → ${b}`).toEqual([["bus"], min, 1900]);
    }
  });

  it("says where to board only on the way out, and names the last bus as Yanbaru Express's own", () => {
    const note = (from: string, to: string) => north.edges.find((x) => x.from === from && x.to === to)!.note!;
    expect(note("kenchomae", "kinen-koen-mae")).toMatch(/Board at Kencho-kitaguchi/);
    expect(note("naha-airport", "kinen-koen-mae")).toMatch(/stop 1/);
    for (const to of ["kenchomae", "naha-airport"]) {
      expect(note("kinen-koen-mae", to)).toMatch(/last Yanbaru Express bus[^.]*17:15/);
      expect(note("nakijin-castle-entrance", to)).toMatch(/last Yanbaru Express bus[^.]*16:58/);
      for (const from of ["kinen-koen-mae", "nakijin-castle-entrance"]) expect(note(from, to)).not.toMatch(/Kencho-kitaguchi|stop 1\b/);
    }
  });

  it("changes no journey between other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "motobu");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Motobu's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const traveller = { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1];
  const closedOn = (id: string, date: string) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }), traveller, {
    date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set(),
  } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("has three, each at a Motobu stop", () => {
    const mine = allPlaces.filter((x) => x.city === "motobu");
    expect(mine.map((x) => x.id).sort()).toEqual(["mtb-bise-fukugi", "mtb-churaumi-aquarium", "mtb-nakijin-castle"]);
    const ids = new Set(north.stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the official pages", () => {
    const aq = p("mtb-churaumi-aquarium");
    expect([aq.cost, aq.opens, aq.closes, aq.hoursVary, aq.station, aq.walk]).toEqual([2180, "08:30", "18:30", true, "kinen-koen-mae", 10]);
    expect(aq.tip).toMatch(/17:30/);
    expect(aq.tip).toMatch(/17:15/);
    const castle = p("mtb-nakijin-castle");
    expect([castle.cost, castle.opens, castle.closes, castle.hoursVary, castle.station]).toEqual([1000, "08:00", "18:00", true, "nakijin-castle-entrance"]);
    expect(castle.tip).toMatch(/17:30/);
    expect(castle.tip).toMatch(/last Yanbaru Express bus[^.]*16:58/);
    const bise = p("mtb-bise-fukugi");
    expect([bise.cost, bise.opens, bise.station]).toEqual([0, undefined, "kinen-koen-mae"]);
  });

  it("none is closed on an ordinary day or over New Year", () => {
    for (const id of ["mtb-churaumi-aquarium", "mtb-nakijin-castle", "mtb-bise-fukugi"]) {
      for (const d of ["2027-01-01", "2027-01-06", "2027-03-17"]) expect(closedOn(id, d), `${id} ${d}`).toBe(false);
    }
  });
});

describe("a day trip to Motobu from Naha", () => {
  const places = allPlaces.filter((x) => x.city === "motobu").map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
  const route2 = [{ cityId: "naha", nights: 3 }, { cityId: "motobu", nights: 0 }];
  const move = travelDayMoves("2027-05-10", "2027-05-13", route2, cityTrainMinutes(g))("2027-05-11", "motobu")!;
  const travel = travelFromGraph(g);
  // The same bus: 16:58 at the castle's entrance stop, 17:15 at the hub.
  const busAt = (id: string) => (id === "mtb-nakijin-castle" ? 16 * 60 + 58 : 17 * 60 + 15);
  const walk = (id: string) => places.find((x) => x.id === id)!.stationWalkMin!;
  const day = (pace: "relaxed" | "standard" | "packed", crowdTolerance: number, extra: object = {}) => planDay({ date: "2027-05-11", cityId: "motobu", places, travel, move,
    traveller: { pace, interestTags: [], energy: 0.5, crowdTolerance, discovery: 0.5, excludes: [], mobility: [], budgetBand: null }, ...extra });

  it("knows the last bus back", () => {
    expect(move.leaveByMin).toBe(17 * 60 + 15);
  });

  it("chooses no stop that misses the last bus, whichever stop it leaves from", () => {
    for (const pace of ["relaxed", "standard", "packed"] as const) for (const crowd of [0.15, 0.5, 0.8]) for (const dayStartMin of [undefined, 13 * 60]) {
      const d = day(pace, crowd, dayStartMin == null ? {} : { dayStartMin, startNamed: true });
      expect(d.items.length, `${pace} ${crowd} ${dayStartMin}`).toBeGreaterThan(0);
      for (const i of d.items) expect(i.endMin + walk(i.placeId), `${pace} ${crowd} ${dayStartMin} ${i.placeId}`).toBeLessThanOrEqual(busAt(i.placeId));
    }
  });

  it("warns when a pinned castle visit misses it, though the hub's bus is later, planned or saved", () => {
    const p = places.find((x) => x.id === "mtb-nakijin-castle")!;
    // Ends 16:50; with the 15-minute walk, 17:05: after the castle stop's
    // 16:58, before the hub's 17:15.
    const d = day("packed", 0.5, { locked: [{ placeId: p.id, startMin: 16 * 60 + 20, durationMin: 30 }] });
    expect(d.warnings).toContain(copy.plan.warnings.missesLastRide(p.name, "16:58"));
    const saved = savedDayProblems({ date: "2027-05-11", places: new Map([[p.id, p]]), traveller: { pace: "packed", interestTags: [], energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, excludes: [], mobility: [], budgetBand: null }, leaveByMin: move.leaveByMin,
      items: [{ placeId: p.id, startMin: 16 * 60 + 20, durationMin: 30 }] });
    expect(saved[0]).toContain(copy.plan.fit.missesLastRide("16:58"));
  });
});
