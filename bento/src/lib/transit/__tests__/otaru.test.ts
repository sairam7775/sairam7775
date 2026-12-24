import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as otaru from "../seed/otaru";
import { CITY_HUBS, fastestBetweenCities, hubFor } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { closedYearlyOn } from "@/lib/engine/closures";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { planDay } from "@/lib/engine/schedule";
import { travelFromGraph } from "@/lib/engine/travel";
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

  it("Tenguyama is the bus from Otaru Station's bay 4 to the ropeway, with notes for each way", () => {
    // Chuo Bus route 9: 20 minutes up, 17 down, 12 stops between.
    const r = route(g, "otaru", "tenguyama-sanroku")!;
    expect([r.legs.map((l) => [l.line, l.minutes]), r.fareJpy]).toEqual([[["walk", 3], [BUS, 20]], 240]);
    const back = route(g, "tenguyama-sanroku", "otaru")!;
    expect(back.legs.map((l) => [l.line, l.minutes])).toEqual([[BUS, 17], ["walk", 3]]);
    const note = (a: string, b: string) => edges.find((x) => x.from === a && x.to === b)!.note ?? "";
    expect(note("otaru-ekimae-bus", "tenguyama-sanroku")).toMatch(/bay 4/);
    expect(note("tenguyama-sanroku", "otaru-ekimae-bus")).not.toMatch(/bay 4/);
    expect(note("tenguyama-sanroku", "otaru-ekimae-bus")).toMatch(/last bus/);
    expect(note("sapporo", "minami-otaru")).toMatch(/for Otaru/);
    expect(note("minami-otaru", "sapporo")).not.toMatch(/for Otaru/);
    // Rapid Airport 35 and 64 stop ten times each way, Hoshioki included.
    expect(edges.filter((x) => x.line === AIRPORT && [x.from, x.to].sort().join() === "minami-otaru,sapporo").map((x) => x.stops)).toEqual([10, 10]);
  });

  it("the ropeway is part of the Tenguyama visit, not a ride with a fare of its own", () => {
    // ¥2,000 return in both seasons (¥1,200 one way only in summer). As a
    // ride it would read "free" or split the ticket; as the place's price a
    // day counts it once, wherever the visit falls.
    expect(edges.some((x) => x.line === ROPEWAY)).toBe(false);
    const t = allPlaces.find((x) => x.id === "otr-tenguyama")!;
    expect([t.station, t.cost]).toEqual(["tenguyama-sanroku", 2000]);
    // The rides up and down (5 minutes each, every 12) are in the visit.
    expect(t.taste).toBeGreaterThanOrEqual(30 + 10);
  });

  it("a day pays the ropeway once, with Tenguyama first or as the only stop", () => {
    const tengu = seedToPlaceInput(allPlaces.find((x) => x.id === "otr-tenguyama")!);
    const canal = seedToPlaceInput(allPlaces.find((x) => x.id === "otr-canal")!);
    const travel = travelFromGraph(g);
    const traveller = { pace: "standard" as const, interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null };
    const only = planDay({ date: "2027-01-12", cityId: "otaru", places: [tengu], traveller, travel, locked: [{ placeId: tengu.id }] });
    expect([only.items.map((i) => i.placeId), only.costJpy]).toEqual([[tengu.id], 2000]);
    const first = planDay({ date: "2027-01-12", cityId: "otaru", places: [tengu, canal], traveller, travel, locked: [{ placeId: tengu.id, startMin: 9 * 60 }, { placeId: canal.id }] });
    // The ropeway, then the bus down (¥240) to the canal, which is free.
    expect([first.items.map((i) => i.placeId), first.costJpy]).toEqual([[tengu.id, canal.id], 2000 + 240]);
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "otaru");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Otaru's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
  const traveller = { pace: "standard", budgetRemainingJpy: null, excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1];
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
    expect(p("otr-nitori-museum").closedDates).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-11-04"]);
    // New Year: the Music Box 10:00–16:00 on 1 January; Kitaichi 11:00 to 17:00 then.
    expect([p("otr-music-box").opens, p("otr-music-box").closes, p("otr-music-box").hoursVary ?? false, p("otr-music-box").walk]).toEqual(["09:00", "18:00", false, 7]);
    expect(p("otr-music-box").datedHours).toEqual([{ date: "2026-12-31", opens: "09:00", closes: "17:00" }, { date: "2027-01-01", opens: "10:00", closes: "16:00" }]);
    expect([p("otr-kitaichi-glass").opens, p("otr-kitaichi-glass").closes, p("otr-kitaichi-glass").hoursVary ?? false]).toEqual(["10:00", "18:00", false]);
    expect(p("otr-kitaichi-glass").datedHours).toEqual([
      { date: "2026-12-31", opens: "09:00", closes: "17:00" }, { date: "2027-01-01", opens: "11:00", closes: "17:00" },
      { date: "2027-01-02", opens: "10:00", closes: "17:00" }, { date: "2027-01-03", opens: "10:00", closes: "17:00" }]);
    // The year's shortest day: the last car down at 16:00 on 1 January.
    // The operator's own times, the last car down: 20:00 in winter; 17:00 on
    // 31 December and 2 and 3 January, 16:00 on 1 January. The visit's time
    // includes the ride down, so a visit ending by then is down in time.
    expect([p("otr-tenguyama").opens, p("otr-tenguyama").closes, p("otr-tenguyama").hoursVary, p("otr-tenguyama").window]).toEqual(["09:00", "20:00", true, ["after 16:00"]]);
    expect(p("otr-tenguyama").datedHours).toEqual([
      { date: "2026-12-31", opens: "09:00", closes: "17:00" }, { date: "2027-01-01", opens: "09:00", closes: "16:00" },
      { date: "2027-01-02", opens: "09:00", closes: "17:00" }, { date: "2027-01-03", opens: "09:00", closes: "17:00" }]);
    expect(p("otr-tenguyama").tip).toMatch(/last bus/);
    expect(p("otr-canal").window).toEqual(["after 16:00"]);
  });

  it("the planner leaves a place out on its closing days", () => {
    // The ropeway stops between its winter and summer seasons; over New Year
    // it runs, and the stored 15:50 closing keeps a visit inside its hours.
    expect([closedOn("otr-tenguyama", "2027-03-29"), closedOn("otr-tenguyama", "2027-04-21"), closedOn("otr-tenguyama", "2027-04-22")]).toEqual([true, true, false]);
    expect(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"].map((d) => closedOn("otr-tenguyama", d))).toEqual([false, false, false, false, false, false]);
    // The art museum closes on Wednesdays, and 30 December – 1 January.
    expect([closedOn("otr-nitori-museum", "2027-01-13"), closedOn("otr-nitori-museum", "2026-12-30"), closedOn("otr-nitori-museum", "2027-01-02")]).toEqual([true, true, false]);
    expect(closedYearlyOn(p("otr-canal-museum"), "2027-01-02")).not.toBeNull();
  });

  it("plans Tenguyama's evening on an ordinary winter day, and not on New Year's Day", () => {
    const tengu = seedToPlaceInput(p("otr-tenguyama"), { tier: "deep", status: "verified" });
    const travel = travelFromGraph(g);
    const day = (date: string) => planDay({ date, cityId: "otaru", places: [tengu], traveller: { pace: "standard", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null }, travel, dayStartMin: 17 * 60 });
    expect(day("2027-01-12").items.map((i) => i.placeId)).toEqual(["otr-tenguyama"]);
    expect(day("2027-01-01").items).toEqual([]);
  });

  it("no place's shortest visit can start after its last entry", () => {
    for (const [id, lastEntryBefore] of [["otr-canal-museum", 30], ["otr-nitori-museum", 30], ["otr-tenguyama", 10 + 10]] as const) {
      expect(p(id).taste, id).toBeGreaterThanOrEqual(lastEntryBefore);
      expect(minutes(p(id).closes!) - p(id).taste, id).toBeGreaterThanOrEqual(minutes(p(id).opens!));
    }
  });
});
