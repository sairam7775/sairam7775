import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as otaru from "../seed/otaru";
import { CITY_HUBS, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { closedYearlyOn } from "@/lib/engine/closures";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "otaru.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

const AIRPORT = "JR Rapid Airport";
const BUS = "Chuo Bus · Tenguyama Ropeway Line (9)";
const ROPEWAY = "Otaru Tenguyama Ropeway";

describe("otaru.ts", () => {
  it("is registered, its stations are Otaru's, and its hub is JR Otaru", () => {
    expect(networks.map((n) => n.file)).toContain("otaru.ts");
    expect(otaru.stations.every((s) => s.cityId === "otaru")).toBe(true);
    expect(CITY_HUBS.otaru).toBe("otaru");
    expect(hubFor("otaru", g)).toBe("otaru");
  });

  it("Sapporo to Otaru is one ride on the airport train, ¥800, both ways", () => {
    // Ekitan, read 18 December 2026: the 10:00 Rapid Airport 35 from
    // Sapporo is at Minami-Otaru at 10:37 and Otaru at 10:41; the 10:17
    // Rapid Airport 64 from Otaru leaves Minami-Otaru at 10:20 and is at
    // Sapporo at 10:58. ¥800 for 33.8 km.
    for (const [a, b] of [["sapporo", "otaru"], ["otaru", "sapporo"]]) {
      const r = route(g, a, b)!;
      expect([r.legs.map((l) => l.line), r.transfers, r.fareJpy, r.fareKind, r.minutes], `${a} → ${b}`).toEqual([[AIRPORT], 0, 800, "exact", 38 + 4]);
    }
  });

  it("each stretch of the line takes JR's published fare", () => {
    // Ekitan: Sapporo – Minami-Otaru ¥800 (32.2 km), Minami-Otaru – Otaru
    // ¥210 (1.6 km), New Chitose – Minami-Otaru ¥1,820, New Chitose –
    // Otaru ¥2,040 (80.4 km), the airport's own trains, one ticket.
    for (const [a, b, fare] of [
      ["sapporo", "minami-otaru", 800], ["minami-otaru", "otaru", 210],
      ["new-chitose-airport", "minami-otaru", 1820], ["new-chitose-airport", "otaru", 2040],
    ] as const) {
      for (const [x, y] of [[a, b], [b, a]]) {
        const r = route(g, x, y)!;
        expect([r.legs.map((l) => l.line), r.transfers, r.fareJpy, r.fareKind], `${x} → ${y}`).toEqual([[AIRPORT], 0, fare, "exact"]);
      }
    }
  });

  it("Tenguyama is the bus from Otaru Station's bay 4 and the ropeway", () => {
    const r = route(g, "otaru", "tenguyama-sancho")!;
    expect(r.legs.map((l) => [l.line, l.minutes])).toEqual([["walk", 3], [BUS, 17], [ROPEWAY, 5]]);
    expect(r.fareJpy).toBe(240 + 1000);
    const back = route(g, "tenguyama-sancho", "otaru")!;
    expect(back.legs.map((l) => l.line)).toEqual([ROPEWAY, BUS, "walk"]);
    // A round trip costs the ¥2,000 return, the only winter ticket.
    expect(r.fareJpy! + back.fareJpy! - 2 * 240).toBe(2000);
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "otaru");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = routeBetweenCities(a, b, g);
      const then = routeBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Otaru's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
  const traveller = { pace: "balanced", budgetRemainingJpy: null, excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1];
  const closedOn = (id: string, date: string) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }), traveller, {
    date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set(),
  } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("has at least 8, each at a seeded Otaru station", () => {
    const mine = allPlaces.filter((x) => x.city === "otaru");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(otaru.stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("otr-canal-museum").cost, p("otr-canal-museum").opens, p("otr-canal-museum").closes, p("otr-canal-museum").closedYearly]).toEqual([300, "09:30", "17:00", ["12-29..01-03"]]);
    expect([p("otr-nitori-museum").cost, p("otr-nitori-museum").opens, p("otr-nitori-museum").closes, p("otr-nitori-museum").closedWeekdays]).toEqual([1200, "10:00", "17:00", [3]]);
    expect(p("otr-nitori-museum").closedDates).toEqual(["2026-12-30", "2026-12-31", "2027-01-01"]);
    expect([p("otr-music-box").opens, p("otr-music-box").closes, p("otr-music-box").walk]).toEqual(["09:00", "18:00", 7]);
    expect([p("otr-tenguyama").opens, p("otr-tenguyama").closes, p("otr-tenguyama").hoursVary]).toEqual(["09:00", "19:50", true]);
    expect(p("otr-canal").window).toEqual(["after 16:00"]);
  });

  it("the planner leaves a place out on its closing days", () => {
    // The ropeway stops between its winter and summer seasons.
    expect([closedOn("otr-tenguyama", "2027-03-29"), closedOn("otr-tenguyama", "2027-04-21"), closedOn("otr-tenguyama", "2027-04-22")]).toEqual([true, true, false]);
    // The art museum closes on Wednesdays, and 30 December – 1 January.
    expect([closedOn("otr-nitori-museum", "2027-01-13"), closedOn("otr-nitori-museum", "2026-12-30"), closedOn("otr-nitori-museum", "2027-01-02")]).toEqual([true, true, false]);
    expect(closedYearlyOn(p("otr-canal-museum"), "2027-01-02")).not.toBeNull();
  });

  it("no place's shortest visit can start after its last entry", () => {
    for (const [id, lastEntryBefore] of [["otr-canal-museum", 30], ["otr-nitori-museum", 30], ["otr-tenguyama", 10]] as const) {
      expect(p(id).taste, id).toBeGreaterThanOrEqual(lastEntryBefore);
      expect(minutes(p(id).closes!) - p(id).taste, id).toBeGreaterThanOrEqual(minutes(p(id).opens!));
    }
  });
});
