import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as north from "../seed/okinawa-north";
import { CITY_HUBS, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { hardFilter } from "@/lib/engine/filter";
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

  it("each Yanbaru Express ride is one leg at the fare triangle's fare and the timetable's minutes, both ways", () => {
    // [from, to, fare, minutes there, minutes back]: the airport line from 1
    // November 2025 (fare triangle 251101; timetables time-d / time-u).
    const rides: [string, string, number, number, number][] = [
      ["kenchomae", "kinen-koen-mae", 1900, 125, 135],
      ["naha-airport", "kinen-koen-mae", 2000, 135, 150],
      ["kinen-koen-mae", "nakijin-castle-entrance", 300, 17, 17],
    ];
    for (const [a, b, fare, there, back] of rides) {
      for (const [x, y, min] of [[a, b, there], [b, a, back]] as const) {
        const r = route(g, x, y)!;
        expect([r.legs.length, r.legs[0].operator, r.fareJpy, r.fareKind, r.minutes], `${x} → ${y}`).toEqual([1, "yanbaru-express", fare, "exact", min]);
        expect(r.legs[0].stops, `${x} → ${y} stops`).toBeGreaterThan(1);
      }
    }
  });

  it("Naha to Motobu is the bus from Kenchomae, and back", () => {
    for (const [a, b, min] of [["naha", "motobu", 125], ["motobu", "naha", 135]] as const) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.legs.map((l) => l.mode), r.minutes, r.fareJpy], `${a} → ${b}`).toEqual([["bus"], min, 1900]);
    }
  });

  it("warns that the last bus back to Naha leaves at 17:15", () => {
    const back = edges.find((x) => x.from === "kinen-koen-mae" && x.to === "kenchomae")!;
    expect(back.note).toMatch(/17:15/);
  });

  it("changes no journey between other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "motobu");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = routeBetweenCities(a, b, g);
      const then = routeBetweenCities(a, b, old);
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
    const bise = p("mtb-bise-fukugi");
    expect([bise.cost, bise.opens, bise.station]).toEqual([0, undefined, "kinen-koen-mae"]);
  });

  it("none is closed on an ordinary day or over New Year", () => {
    for (const id of ["mtb-churaumi-aquarium", "mtb-nakijin-castle", "mtb-bise-fukugi"]) {
      for (const d of ["2027-01-01", "2027-01-06", "2027-03-17"]) expect(closedOn(id, d), `${id} ${d}`).toBe(false);
    }
  });
});
