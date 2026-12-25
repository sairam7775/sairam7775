import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as sendai from "../seed/sendai";
import { fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { allPlaces } from "@/lib/places/seed";
import { owner } from "@/lib/engine/__fixtures__/kyoto";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
// Matsushima, Hiraizumi, Aomori and Kakunodate join at Sendai, so they go too.
const before = networks.filter((n) => !["sendai.ts", "matsushima.ts", "hiraizumi.ts", "aomori.ts", "kakunodate.ts", "hakodate.ts", "sapporo.ts", "otaru.ts", "noboribetsu.ts", "lake-toya.ts", "asahikawa-furano.ts", "okinawa-flights.ts"].includes(n.file));
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("sendai.ts", () => {
  it("is registered, shares no station id, and is all in Sendai", () => {
    expect(networks.map((n) => n.file)).toContain("sendai.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(sendai.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(sendai.stations.every((s) => s.cityId === "sendai")).toBe(true);
    expect(hubFor("sendai", g)).toBe("sendai");
  });

  it("Tokyo ↔ Sendai: the Hayabusa, ¥11,630, 92 minutes", () => {
    for (const [a, b] of [["tokyo-city", "sendai"], ["sendai", "tokyo-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect(r.legs.some((l) => l.line === "Tohoku Shinkansen · Hayabusa"), `${a} → ${b}`).toBe(true);
    }
    const r = route(g, "tokyo", "sendai")!;
    expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line)]).toEqual([11630, 92, ["Tohoku Shinkansen · Hayabusa"]]);
  });

  it("the Loople runs one way: out to Zuihoden in 13 minutes, back round the rest of the loop", () => {
    const out = route(g, "loople-sendai-ekimae", "zuihoden-mae")!;
    expect([out.fareJpy, out.minutes]).toEqual([300, 13]);
    const back = route(g, "zuihoden-mae", "loople-sendai-ekimae")!;
    expect([back.fareJpy, back.minutes]).toEqual([300, 67 - 13]);
  });

  it("the Japan Rail Pass covers the Hayabusa; the JR Tokyo Wide Pass doesn't reach Sendai", () => {
    const trip = ["2027-03-01"];
    const rides: DatedRide[] = ridesOf(route(g, "tokyo", "sendai")!).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    const wanted = RAIL_PASSES.filter((p) => p.id === "tokyo-wide-3" || p.id === "jr-pass-7");
    const covered = Object.fromEntries(checkPasses(rides, trip, "2026-12-13", wanted).map((r) => [r.pass.id, r.coveredJpy]));
    // A pass that covers none of it isn't listed at all.
    expect(covered).toEqual({ "jr-pass-7": 11630 });
  });

  it("changes no journey between two other cities", () => {
    const cities = MAINLAND.filter((id) => !["sendai", "matsushima", "hiraizumi", "aomori-city", "kakunodate", "hakodate", "sapporo", "otaru", "noboribetsu", "lake-toya", "asahikawa", "biei", "furano"].includes(id));
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Sendai's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "sendai");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("sen-zuihoden").cost, p("sen-zuihoden").closes, p("sen-zuihoden").hoursVary, p("sen-zuihoden").closedYearly]).toEqual([570, "16:20", true, ["12-31"]]);
    expect([p("sen-city-museum").closedWeekdays, p("sen-city-museum").closedYearly]).toEqual([[1], ["12-28..01-04"]]);
    expect([p("sen-asaichi").closedWeekdays, p("sen-asaichi").closes]).toEqual([[0], "18:00"]);
    expect([p("sen-miyagi-museum").cost, p("sen-miyagi-museum").closedWeekdays]).toEqual([350, [1]]);
    expect(p("sen-zuihoden").tip).toContain("On 1 January only Zuihoden itself opens");
  });

  it("keeps the stepped mausoleum and shrine from travellers who can't manage steps", () => {
    for (const id of ["sen-zuihoden", "sen-osaki-hachimangu"]) {
      expect(p(id).skipIf, id).toEqual(["limited_mobility", "wheelchair", "step_free"]);
    }
    expect(p("sen-osaki-hachimangu").tip).toContain("Steps lead from the bus stop");
  });

  it("scores Osaki Hachimangu's crowd at its worst, the New Year", () => {
    expect(p("sen-osaki-hachimangu").crowd).toBeGreaterThanOrEqual(0.7);
  });

  it("the filter rejects each stepped place for each mobility need, and lets an unrestricted traveller through", () => {
    // A Wednesday in May, when all of them are open; verified, so the draft status can't hide the check.
    const ctx = { date: "2027-05-12", weekday: 3, bookedPlaceIds: new Set<string>(), usedPlaceIds: new Set<string>() };
    const anyone = { ...owner, excludes: [], mobility: [] };
    for (const id of ["sen-zuihoden", "sen-osaki-hachimangu"]) {
      const place = seedToPlaceInput(p(id), { tier: "outline", status: "verified" });
      expect(hardFilter(place, anyone, ctx), id).toBeNull();
      for (const need of ["limited_mobility", "wheelchair", "step_free"]) {
        expect(hardFilter(place, { ...anyone, mobility: [need] }, ctx), `${id}, ${need}`).toMatchObject({ term: "not_suitable" });
      }
    }
  });
});
