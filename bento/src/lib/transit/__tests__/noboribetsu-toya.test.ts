import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as noboribetsu from "../seed/noboribetsu";
import * as toya from "../seed/lake-toya";
import { CITY_HUBS, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => !["noboribetsu.ts", "lake-toya.ts"].includes(n.file));
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("noboribetsu.ts and lake-toya.ts", () => {
  it("are registered, their stations are their cities', and each hub is the onsen town's bus terminal", () => {
    const files = networks.map((n) => n.file);
    expect(files).toContain("noboribetsu.ts");
    expect(files).toContain("lake-toya.ts");
    expect(noboribetsu.stations.every((s) => s.cityId === "noboribetsu")).toBe(true);
    expect(toya.stations.every((s) => s.cityId === "lake-toya")).toBe(true);
    expect([CITY_HUBS.noboribetsu, hubFor("noboribetsu", g)]).toEqual(["noboribetsu-onsen-bus", "noboribetsu-onsen-bus"]);
    expect([CITY_HUBS["lake-toya"], hubFor("lake-toya", g)]).toEqual(["toyako-onsen-bus", "toyako-onsen-bus"]);
  });

  it("every Hokuto pair is one ride at its published reserved-seat fare, each way at its own time", () => {
    // Ekitan route pages for 22 Dec 2026 (src-nbt/routes): the larger time
    // of the named daytime Hokuto runs in each direction.
    for (const [a, b, fare, there, back] of [
      ["sapporo", "noboribetsu", 4890, 75, 79],
      ["sapporo", "toya", 6690, 113, 115],
      ["minami-chitose", "noboribetsu", 3270, 43, 46],
      ["minami-chitose", "toya", 5440, 86, 83],
      ["hakodate", "noboribetsu", 7790, 156, 159],
      ["hakodate", "toya", 6250, 113, 114],
      ["shin-hakodate-hokuto", "noboribetsu", 7130, 133, 143],
      ["shin-hakodate-hokuto", "toya", 5440, 94, 98],
      ["noboribetsu", "toya", 3060, 44, 43],
    ] as const) {
      for (const [x, y, min] of [[a, b, there], [b, a, back]] as const) {
        const r = route(g, x, y)!;
        expect([r.legs.length, r.legs[0].mode, r.transfers, r.fareJpy, r.fareKind, r.legs[0].minutes], `${x} → ${y}`).toEqual([1, "rail", 0, fare, "exact", min]);
        expect(r.legs[0].line, `${x} → ${y}`).toMatch(/^JR Limited Express Hokuto/);
      }
    }
  });

  it("the airport train and the Shinkansen take the published one-ticket fares through to both towns", () => {
    // Ekitan, read 22 Dec 2026: New Chitose – Noboribetsu ¥3,500 (the two
    // fares added up already), New Chitose – Toya ¥5,460; Hayabusa + Hokuto
    // via Shin-Hakodate-Hokuto: Tokyo – Toya ¥27,570, Sendai – Toya
    // ¥22,530, Sendai – Noboribetsu ¥23,230, Shin-Aomori – Toya ¥12,960,
    // Shin-Aomori – Noboribetsu ¥13,880.
    for (const [a, b, fare] of [
      ["new-chitose-airport", "noboribetsu", 3500], ["new-chitose-airport", "toya", 5460],
      ["tokyo", "toya", 27570], ["sendai", "toya", 22530], ["sendai", "noboribetsu", 23230],
      ["shin-aomori", "toya", 12960], ["shin-aomori", "noboribetsu", 13880],
      // Jorudan, as the Codex review read it (22 Dec 2026): Hayabusa 5 and
      // Hokuto 11, one base fare and both reserved seats.
      ["tokyo", "noboribetsu", 28600],
    ] as const) {
      for (const [x, y] of [[a, b], [b, a]]) expect(route(g, x, y, { avoidModes: new Set(["flight"] as const) })!.fareJpy, `${x} → ${y}`).toBe(fare);
    }
  });

  it("the Donan buses: station to onsen town, and on to the ropeway foot at Showa-shinzan", () => {
    // The larger time of the operator's timetable rows each way.
    for (const [a, b, fare, there, back] of [
      ["noboribetsu", "noboribetsu-onsen-bus", 450, 27, 27],
      ["noboribetsu", "date-jidaimura-bus", 450, 6, 15],
      ["noboribetsu-onsen-bus", "date-jidaimura-bus", 450, 7, 8],
      ["toya", "toyako-onsen-bus", 400, 29, 22],
      ["toyako-onsen-bus", "showa-shinzan-bus", 400, 15, 16],
    ] as const) {
      for (const [x, y, min] of [[a, b, there], [b, a, back]] as const) {
        const r = route(g, x, y)!;
        expect([r.legs.map((l) => l.mode), r.fareJpy, r.minutes], `${x} → ${y}`).toEqual([["bus"], fare, min]);
      }
    }
  });

  it("changes no journey between the existing stations it touches, leg by leg", () => {
    const ids = ["sapporo", "minami-chitose", "new-chitose-airport", "shin-hakodate-hokuto", "hakodate", "tokyo", "sendai", "shin-aomori", "otaru", "hakata"];
    const legs = (r: ReturnType<typeof route>) => r?.legs.map((l) => [l.from.id, l.to.id, l.line, l.minutes]);
    for (const a of ids) for (const b of ids) {
      if (a === b) continue;
      const now = route(g, a, b);
      const then = route(old, a, b);
      expect([now?.minutes, now?.transfers, now?.fareJpy, legs(now)], `${a} → ${b}`).toEqual([then?.minutes, then?.transfers, then?.fareJpy, legs(then)]);
    }
  }, WHOLE_NETWORK_MS);

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => !["noboribetsu", "lake-toya"].includes(id));
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = routeBetweenCities(a, b, g);
      const then = routeBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.transfers, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.transfers, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Noboribetsu's and Lake Toya's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
  const traveller = { pace: "standard", budgetRemainingJpy: null, excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1];
  const closedOn = (id: string, date: string) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }), traveller, {
    date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set(),
  } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("has at least four each, each at a seeded station of its own city", () => {
    for (const [city, net] of [["noboribetsu", noboribetsu], ["lake-toya", toya]] as const) {
      const mine = allPlaces.filter((x) => x.city === city);
      expect(mine.length, city).toBeGreaterThanOrEqual(4);
      const ids = new Set(net.stations.map((s) => s.id));
      for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
    }
  });

  it("keeps the facts read from the operators' pages", () => {
    expect([p("nbt-bear-park").cost, p("nbt-bear-park").opens, p("nbt-bear-park").closes, p("nbt-bear-park").hoursVary]).toEqual([3200, "09:30", "16:30", true]);
    expect([p("nbt-date-jidaimura").cost, p("nbt-date-jidaimura").opens, p("nbt-date-jidaimura").closes, p("nbt-date-jidaimura").hoursVary]).toEqual([3300, "09:00", "16:00", true]);
    expect([p("toy-usuzan-ropeway").cost, p("toy-usuzan-ropeway").opens, p("toy-usuzan-ropeway").closes]).toEqual([2000, "09:00", "15:40"]);
    expect([p("toy-cruise").cost, p("toy-cruise").opens, p("toy-cruise").closes, p("toy-cruise").hoursVary]).toEqual([1800, "09:00", "16:00", true]);
    expect([p("toy-volcano-museum").cost, p("toy-volcano-museum").opens, p("toy-volcano-museum").closes, p("toy-volcano-museum").closedWeekdays]).toEqual([800, "10:00", "16:00", [1]]);
    expect(p("toy-usuzan-ropeway").tip).toMatch(/15:30[^.]*last bus/);
    expect(p("toy-usuzan-ropeway").tip).toMatch(/winter/);
    expect(p("toy-cruise").tip).toMatch(/45 minutes[^.]*winter|winter[^.]*45 minutes/);
    expect(p("toy-cruise").tip).toMatch(/80 minutes/);
  });

  it("the planner leaves a place out on its published closing days", () => {
    expect([closedOn("nbt-bear-park", "2027-04-05"), closedOn("nbt-bear-park", "2027-04-23"), closedOn("nbt-bear-park", "2027-04-24")]).toEqual([true, true, false]);
    expect([closedOn("nbt-date-jidaimura", "2027-03-08"), closedOn("nbt-date-jidaimura", "2027-03-12")]).toEqual([true, false]);
    expect([closedOn("toy-usuzan-ropeway", "2027-01-12"), closedOn("toy-usuzan-ropeway", "2027-03-07"), closedOn("toy-usuzan-ropeway", "2027-03-08")]).toEqual([true, true, false]);
    expect([closedOn("toy-volcano-museum", "2027-01-11"), closedOn("toy-volcano-museum", "2027-01-02"), closedOn("toy-volcano-museum", "2027-01-05")]).toEqual([true, true, false]);
  });

  it("no place's shortest visit can start after its last entry or last ride", () => {
    // The Usuzan visit ends at the ropeway's foot; a traveller on the bus
    // must be there for the last one back (15:45 in winter), so the visit
    // closes in time to walk to it.
    expect(minutes(p("toy-usuzan-ropeway").closes!) + p("toy-usuzan-ropeway").walk!, "toy-usuzan-ropeway").toBeLessThanOrEqual(15 * 60 + 45);
    for (const [id, gap] of [["nbt-bear-park", 40], ["nbt-date-jidaimura", 60], ["toy-usuzan-ropeway", 15], ["toy-cruise", 45]] as const) {
      expect(p(id).taste, id).toBeGreaterThanOrEqual(gap);
      expect(minutes(p(id).closes!) - p(id).taste, id).toBeGreaterThanOrEqual(minutes(p(id).opens!));
    }
  });
});
