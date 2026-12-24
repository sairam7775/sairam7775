import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kinosaki from "../seed/kinosaki";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { allPlaces } from "@/lib/places/seed";
import { closedYearlyOn } from "@/lib/engine/closures";
import { owner } from "@/lib/engine/__fixtures__/kyoto";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "kinosaki.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));
const KINOSAKI = "JR San'in Line · Kinosaki";

describe("kinosaki.ts", () => {
  it("is registered, shares no station id, and Kinosaki Onsen is the town's hub", () => {
    expect(networks.map((n) => n.file)).toContain("kinosaki.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(kinosaki.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(hubFor("kinosaki-onsen", g)).toBe("kinosaki-onsen");
    expect(stations.find((s) => s.id === "kyoto")!.lines).toContain(KINOSAKI);
  });

  it("Kyoto ↔ Kinosaki Onsen: the Kinosaki, ¥5,370 reserved, 10 stops, 158.0 km; 144 minutes out, 151 back", () => {
    for (const [a, b, minutes] of [["kyoto", "kinosaki-onsen", 144], ["kinosaki-onsen", "kyoto", 151]] as const) {
      const r = route(g, a, b)!;
      const e = edges.find((x) => x.from === a && x.to === b && x.line === KINOSAKI)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, e.km], `${a} → ${b}`).toEqual([5370, minutes, [KINOSAKI], 10, 158]);
    }
  });

  it("Osaka goes to Kinosaki by Kyoto", () => {
    expect(routeBetweenCities("osaka-city", "kinosaki-onsen", g)!.legs.map((l) => l.line)).toContain(KINOSAKI);
  });

  it("the Japan Rail Pass covers the Kinosaki", () => {
    const trip = ["2027-03-01"];
    const rides: DatedRide[] = ridesOf(route(g, "kyoto", "kinosaki-onsen")!).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    const wanted = RAIL_PASSES.filter((p) => p.id === "jr-pass-7");
    const covered = Object.fromEntries(checkPasses(rides, trip, "2026-12-14", wanted).map((r) => [r.pass.id, r.coveredJpy]));
    expect(covered).toEqual({ "jr-pass-7": 5370 });
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "kinosaki-onsen");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Kinosaki's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const baths = ["kns-ichino-yu", "kns-goshono-yu", "kns-kono-yu", "kns-mandara-yu", "kns-yanagi-yu", "kns-jizo-yu"];

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "kinosaki-onsen");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("each public bath: ¥800, open to 23:00, its own weekly closing day", () => {
    const day: Record<string, number> = { "kns-ichino-yu": 3, "kns-goshono-yu": 4, "kns-kono-yu": 2, "kns-mandara-yu": 3, "kns-yanagi-yu": 4, "kns-jizo-yu": 1 };
    for (const id of baths) {
      expect([p(id).cost, p(id).closes, p(id).closedWeekdays], id).toEqual([800, "23:00", [day[id]]]);
      expect(p(id).tip, id).toContain("tattoos");
    }
  });

  it("stores each bath's shortest New Year hours and closed days", () => {
    expect([p("kns-ichino-yu").opens, p("kns-ichino-yu").hoursVary]).toEqual(["15:00", true]);
    expect([p("kns-kono-yu").opens, p("kns-kono-yu").hoursVary]).toEqual(["15:00", true]);
    expect(p("kns-goshono-yu").opens).toBe("07:00");
    expect(closedYearlyOn(p("kns-mandara-yu"), "2026-12-30")).not.toBeNull();
    expect(closedYearlyOn(p("kns-yanagi-yu"), "2026-12-31")).not.toBeNull();
    expect(closedYearlyOn(p("kns-jizo-yu"), "2027-01-04")).not.toBeNull();
  });

  it("the ropeway: ¥1,200 return, its shortest New Year hours", () => {
    expect([p("kns-ropeway").cost, p("kns-ropeway").opens, p("kns-ropeway").closes, p("kns-ropeway").hoursVary]).toEqual([1200, "09:20", "16:10", true]);
  });

  it("the ropeway's 97 steps and stepped platforms keep it from travellers who can't manage steps", () => {
    expect(p("kns-ropeway").tip).toContain("97 steps");
    const ctx = { date: "2027-05-12", weekday: 3, bookedPlaceIds: new Set<string>(), usedPlaceIds: new Set<string>() };
    const anyone = { ...owner, excludes: [], mobility: [] };
    const place = seedToPlaceInput(p("kns-ropeway"), { tier: "outline", status: "verified" });
    expect(hardFilter(place, anyone, ctx)).toBeNull();
    for (const need of ["limited_mobility", "wheelchair", "step_free"]) {
      expect(hardFilter(place, { ...anyone, mobility: [need] }, ctx), need).toMatchObject({ term: "not_suitable" });
    }
  });
});
