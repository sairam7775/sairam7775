import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as inuyama from "../seed/inuyama";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { owner } from "@/lib/engine/__fixtures__/kyoto";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "inuyama.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));
const LINE = "Meitetsu Inuyama Line · Limited Express";
const edge = (a: string, b: string) => edges.find((e) => e.from === a && e.to === b && e.line === LINE);

describe("inuyama.ts", () => {
  it("is registered, shares no station id, and Inuyama is the city's hub", () => {
    expect(networks.map((n) => n.file)).toContain("inuyama.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(inuyama.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(hubFor("inuyama", g)).toBe("inuyama");
    expect(stations.find((s) => s.id === "meitetsu-nagoya")!.cityId).toBeNull();
  });

  it("Meitetsu Nagoya ↔ Inuyama: ¥630, 26 minutes each way, 4 stops, 28.2 km, Meitetsu", () => {
    for (const [a, b] of [["meitetsu-nagoya", "inuyama"], ["inuyama", "meitetsu-nagoya"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(a, b)!.km, edge(a, b)!.operator], `${a} → ${b}`).toEqual([630, 26, [LINE], 4, 28.2, "meitetsu"]);
    }
  });

  it("JR Nagoya walks 5 minutes to Meitetsu Nagoya, then the Limited Express", () => {
    const r = route(g, "nagoya", "inuyama")!;
    expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line)]).toEqual([630, 31, ["walk", LINE]]);
  });

  it("Kyoto and Tokyo go by the Nozomi to Nagoya and the Meitetsu", () => {
    for (const [a, b] of [["kyoto-city", "inuyama"], ["inuyama", "tokyo-city"]]) {
      const lines = fastestBetweenCities(a, b, g)!.legs.map((l) => l.line);
      expect(lines, `${a} → ${b}`).toContain(LINE);
      expect(lines, `${a} → ${b}`).toContain("Tokaido Shinkansen · Nozomi");
    }
  });

  it("says the Shinkansen costs more than shown: Meitetsu isn't part of a JR through ticket", () => {
    for (const city of ["kyoto-city", "tokyo-city", "kobe", "himeji", "hiroshima-city"]) {
      for (const [from, to] of [[city, "inuyama"], ["inuyama", city]]) {
        const legs = routeBetweenCities(from, to, g)!.legs;
        const fast = legs.find((l) => l.line.includes("Nozomi") && [l.from.id, l.to.id].includes("nagoya"))!;
        // The same words hold whichever way round, JR joined or left there.
        expect(fast.notes.join(" "), `${from} → ${to}`).toMatch(/fare shown assumes one JR ticket with a change at Nagoya\. If both trains are JR, buy one ticket.*Shinkansen ticket on its own costs more/);
        expect(legs.flatMap((l) => l.notes).join(" "), `${from} → ${to}`).toMatch(/Cars 1 and 2 are reserved.*its ticket is separate/);
      }
    }
    // Nothing about a Shinkansen on a ride that has none.
    expect(route(g, "meitetsu-nagoya", "inuyama")!.legs.flatMap((l) => l.notes).join(" ")).not.toMatch(/Shinkansen|more than shown/);
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "inuyama");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Inuyama's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "inuyama");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("inu-castle").cost, p("inu-castle").opens, p("inu-castle").closes, p("inu-castle").closedYearly]).toEqual([1000, "09:00", "17:00", ["12-29..12-31"]]);
    expect([p("inu-urakuen").cost, p("inu-urakuen").opens, p("inu-urakuen").closedWeekdays, p("inu-urakuen").closedYearly]).toEqual([1500, "09:30", [3], ["12-29..01-01"]]);
    expect([p("inu-museum").cost, p("inu-karakuri").cost, p("inu-donden").cost]).toEqual([300, 300, 100]);
    for (const id of ["inu-museum", "inu-karakuri", "inu-donden"]) expect(p(id).closedYearly, id).toEqual(["12-29..12-31"]);
  });

  it("no shortest visit starts after the last entry, 30 minutes before closing", () => {
    for (const id of ["inu-castle", "inu-urakuen", "inu-museum", "inu-karakuri", "inu-donden"]) {
      expect(p(id).taste, id).toBeGreaterThanOrEqual(30);
    }
  });

  it("Sanko Inari keeps its hours, and Donden-kan stands at the station end of the castle town", () => {
    expect([p("inu-sanko-inari").opens, p("inu-sanko-inari").closes]).toEqual(["08:30", "16:30"]);
    expect([p("inu-donden").lat, p("inu-donden").lon]).toEqual([35.3811, 136.9397]);
  });

  it("the keep's and the shrine path's steep stairs keep them from travellers who can't manage steps", () => {
    const ctx = { date: "2027-05-12", weekday: 3, bookedPlaceIds: new Set<string>(), usedPlaceIds: new Set<string>() };
    const anyone = { ...owner, excludes: [], mobility: [] };
    for (const id of ["inu-castle", "inu-sanko-inari"]) {
      const place = seedToPlaceInput(p(id), { tier: "outline", status: "verified" });
      expect(hardFilter(place, anyone, ctx), id).toBeNull();
      for (const need of ["limited_mobility", "wheelchair", "step_free"]) {
        expect(hardFilter(place, { ...anyone, mobility: [need] }, ctx), `${id}, ${need}`).toMatchObject({ term: "not_suitable" });
      }
    }
  });
});
