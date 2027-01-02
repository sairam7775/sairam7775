import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as hakodate from "../seed/hakodate";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { bandFare } from "../fares";
import { allPlaces } from "@/lib/places/seed";
import { closedYearlyOn } from "@/lib/engine/closures";
import { travelFromGraph } from "@/lib/engine/travel";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => !["hakodate.ts", "sapporo.ts", "otaru.ts", "noboribetsu.ts", "lake-toya.ts", "asahikawa-furano.ts", "okinawa-flights.ts"].includes(n.file));
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));
const HAYABUSA_TOKYO = "Hokkaido Shinkansen · Hayabusa (Tokyo–Shin-Hakodate-Hokuto)";
const HAYABUSA_SENDAI = "Hokkaido Shinkansen · Hayabusa (Sendai–Shin-Hakodate-Hokuto)";
const HAYABUSA_AOMORI = "Hokkaido Shinkansen · Hayabusa (Shin-Aomori–Shin-Hakodate-Hokuto)";
const LINER = "JR Hakodate Line · Hakodate Liner";
const TRAM_2 = "Hakodate City Tram · Route 2 (Yunokawa–Yachigashira)";
const TRAM_5 = "Hakodate City Tram · Route 5 (Yunokawa–Dock-mae)";
const edge = (a: string, b: string, line: string) => edges.find((e) => e.from === a && e.to === b && e.line === line);

describe("hakodate.ts", () => {
  it("is registered, shares no station id, and Hakodate station is the city's hub", () => {
    expect(networks.map((n) => n.file)).toContain("hakodate.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(hakodate.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(hakodate.stations.every((s) => s.cityId === "hakodate")).toBe(true);
    expect(CITY_HUBS.hakodate).toBe("hakodate");
    expect(hubFor("hakodate", g)).toBe("hakodate");
  });

  it("the Hayabusa from Tokyo, Sendai and Shin-Aomori: each its own line, fare, minutes and stops", () => {
    for (const [a, line, fare, minutes, stops, km] of [
      ["tokyo", HAYABUSA_TOKYO, 24200, 237, 5, 862.5],
      ["sendai", HAYABUSA_SENDAI, 18500, 147, 3, 510.7],
      ["shin-aomori", HAYABUSA_AOMORI, 8050, 57, 1, 148.8],
    ] as const) {
      for (const [x, y] of [[a, "shin-hakodate-hokuto"], ["shin-hakodate-hokuto", a]]) {
        const r = route(g, x, y, { avoidModes: new Set(["flight"]) })!;
        expect([r.fareJpy, r.fareKind, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(x, y, line)!.km], `${x} → ${y}`)
          .toEqual([fare, "exact", minutes, [line], stops, km]);
      }
    }
  });

  it("the Hakodate Liner: ¥470, 22 minutes, 17.9 km, the local's five stops", () => {
    for (const [a, b] of [["shin-hakodate-hokuto", "hakodate"], ["hakodate", "shin-hakodate-hokuto"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(a, b, LINER)!.km], `${a} → ${b}`).toEqual([470, 22, [LINER], 5, 17.9]);
    }
  });

  it("the tram is priced by distance from the city's table, never as hops added together", () => {
    expect([bandFare("hakodate-tram", 1.3), bandFare("hakodate-tram", 2.7), bandFare("hakodate-tram", 6.5), bandFare("hakodate-tram", 9.2)]).toEqual([250, 270, 290, 300]);
    for (const [a, b, fare, minutes, stops] of [
      ["hakodate-ekimae", "jujigai", 250, 6, 3],
      ["hakodate-ekimae", "goryokaku-koen-mae", 270, 17, 8],
      ["hakodate-ekimae", "yunokawa", 290, 30, 16],
      ["jujigai", "yunokawa", 300, 36, 19],
      ["goryokaku-koen-mae", "jujigai", 290, 23, 11],
      ["hakodate-ekimae", "yachigashira", 270, 15, 6],
    ] as const) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.fareKind, r.minutes, r.legs.length, r.legs[0].stops], `${a} → ${b}`).toEqual([fare, "estimate", minutes, 1, stops]);
      expect([TRAM_2, TRAM_5], `${a} → ${b}`).toContain(r.legs[0].line);
    }
  });

  it("shows the change from Route 5 to Route 2 at Jujigai, and keeps one fare by the whole distance", () => {
    const r = route(g, "suehiro-cho", "yachigashira")!;
    expect(r.legs.map((l) => l.line)).toEqual([TRAM_5, TRAM_2]);
    expect([r.transfers, r.fareJpy, new Set(r.legs.flatMap((l) => l.rides).map((x) => x.fareRun)).size]).toEqual([1, 250, 1]);
  });

  it("Mount Hakodate: tram to Jujigai, the walk and the ropeway, ¥1,200 up", () => {
    const r = route(g, "jujigai", "hakodateyama-sancho")!;
    expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line)]).toEqual([1200, 20, ["walk", "Mount Hakodate Ropeway"]]);
  });

  it("Tokyo → Hakodate flies by default, faster than the Hayabusa; the train is still there without flying", () => {
    const fly = routeBetweenCities("tokyo-city", "hakodate", g)!;
    expect(fly.legs.map((l) => l.mode)).toContain("flight");
    expect(fly.legs.map((l) => l.line)).toEqual(expect.arrayContaining(["Flight · Haneda–Hakodate", "Hakodate Airport shuttle bus"]));
    expect(fly.fareKind).toBe("estimate");
    const ground = route(g, CITY_HUBS["tokyo-city"], "hakodate", { avoidModes: new Set(["flight"]) })!;
    expect(ground.legs.map((l) => l.line)).toEqual(expect.arrayContaining([HAYABUSA_TOKYO, LINER]));
    expect(fly.minutes).toBeLessThan(ground.minutes);
    const back = routeBetweenCities("hakodate", "tokyo-city", g)!;
    expect(back.legs.map((l) => l.line)).toContain("Flight · Hakodate–Haneda");
  });

  it("Sendai and Aomori → Hakodate stay on the Shinkansen", () => {
    expect(routeBetweenCities("sendai", "hakodate", g)!.legs.map((l) => l.line)).toEqual([HAYABUSA_SENDAI, LINER]);
    expect(routeBetweenCities("aomori-city", "hakodate", g)!.legs.map((l) => l.line)).toContain(HAYABUSA_AOMORI);
  });

  it("the Hayabusa and the Liner take JR's through fare, both ways, each keeping its own fare", () => {
    // Ekitan, read 18 December 2026: Tokyo ¥24,530, Sendai ¥18,720,
    // Shin-Aomori ¥8,490, the same both ways.
    for (const [from, line, own, total] of [
      ["tokyo", HAYABUSA_TOKYO, 24200, 24530],
      ["sendai", HAYABUSA_SENDAI, 18500, 18720],
      ["shin-aomori", HAYABUSA_AOMORI, 8050, 8490],
    ] as const) {
      for (const [a, b] of [[from, "hakodate"], ["hakodate", from]]) {
        const r = route(g, a, b, { avoidModes: new Set(["flight"]) })!;
        const rides = r.legs.flatMap((l) => l.rides);
        expect(rides.map((x) => [x.line, x.fareJpy]), `${a} → ${b}`).toEqual(a === from ? [[line, own], [LINER, 470]] : [[LINER, 470], [line, own]]);
        expect([r.fareJpy, r.fareKind, r.twoTrainFares?.[0].totalJpy], `${a} → ${b}`).toEqual([total, "exact", total]);
      }
    }
  });

  it("the Japan Rail Pass covers the Hayabusa and the Liner, and never the flight", () => {
    const trip = ["2027-03-01"];
    const wanted = RAIL_PASSES.filter((p) => p.id === "jr-pass-7");
    const train: DatedRide[] = ridesOf(route(g, "tokyo", "hakodate", { avoidModes: new Set(["flight"]) })!).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    expect(Object.fromEntries(checkPasses(train, trip, "2026-12-14", wanted).map((r) => [r.pass.id, r.coveredJpy]))).toEqual({ "jr-pass-7": 24530 });
    const flight: DatedRide[] = ridesOf(route(g, "haneda-t1-t2", "hakodate-airport")!).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    // Nothing a pass covers: no pass is offered for a flight alone.
    expect(checkPasses(flight, trip, "2026-12-14", wanted)).toEqual([]);
  });

  it("the flight carries the decision's typical fare and its note", () => {
    for (const [a, b, minutes] of [["haneda-t1-t2", "hakodate-airport", 85], ["hakodate-airport", "haneda-t1-t2", 95]] as const) {
      const f = edges.find((e) => e.from === a && e.to === b && e.mode === "flight")!;
      expect([f.operator, f.fareJpy, f.minutes], `${a} → ${b}`).toEqual(["air", 15000, minutes]);
      expect(f.note).toContain("typical fare");
    }
  });

  it("changes no journey between two other cities", () => {
    // Hakodate's own effect: Sapporo's (Kyushu by air) is in sapporo.test.ts.
    const mine = networks.filter((n) => !["sapporo.ts", "otaru.ts", "noboribetsu.ts", "lake-toya.ts", "asahikawa-furano.ts", "okinawa-flights.ts"].includes(n.file));
    const withHakodate = buildGraph(mine.flatMap((n) => n.stations), mine.flatMap((n) => n.edges));
    const cities = Object.keys(CITY_HUBS).filter((id) => !["hakodate", "sapporo", "otaru", "noboribetsu", "lake-toya", "asahikawa", "biei", "furano"].includes(id));
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, withHakodate);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Hakodate's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

  it("has at least 12, each at a seeded station but the convent, which only a bus serves", () => {
    const mine = allPlaces.filter((x) => x.city === "hakodate");
    expect(mine.length).toBeGreaterThanOrEqual(12);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) if (x.id !== "hkd-trappistine") expect(ids.has(x.station!), x.id).toBe(true);
    expect(p("hkd-trappistine").station).toBeNull();
  });

  it("keeps the facts read from hakobura and the places' own pages", () => {
    expect([p("hkd-goryokaku-tower").cost, p("hkd-goryokaku-tower").opens, p("hkd-goryokaku-tower").closes]).toEqual([1200, "09:00", "18:00"]);
    expect([p("hkd-bugyosho").cost, p("hkd-bugyosho").closes, p("hkd-bugyosho").closedYearly]).toEqual([500, "15:00", ["12-31..01-01"]]);
    expect([p("hkd-old-public-hall").cost, p("hkd-old-public-hall").closes, p("hkd-old-public-hall").closedYearly, p("hkd-old-public-hall").closedDates]).toEqual([300, "17:00", ["12-31..01-03"], ["2027-01-26"]]);
    expect(p("hkd-british-consulate").closedYearly).toEqual(["12-31..01-03"]);
    expect(p("hkd-goryokaku-tower").tip).toMatch(/¥1,500 from 1 April 2027/);
    expect([p("hkd-orthodox-church").cost, p("hkd-orthodox-church").opens, p("hkd-orthodox-church").closes]).toEqual([200, "13:00", "16:00"]);
    expect(closedYearlyOn(p("hkd-orthodox-church"), "2027-02-10")).not.toBeNull();
    expect(closedYearlyOn(p("hkd-orthodox-church"), "2028-02-29")).not.toBeNull();
    expect(closedYearlyOn(p("hkd-orthodox-church"), "2027-03-01")).toBeNull();
    expect([p("hkd-red-brick-warehouses").opens, p("hkd-red-brick-warehouses").closes]).toEqual(["10:00", "17:00"]);
    expect([p("hkd-tropical-botanical-garden").cost, p("hkd-tropical-botanical-garden").closes]).toEqual([300, "16:30"]);
    expect([p("hkd-trappistine").opens, p("hkd-trappistine").closes, p("hkd-trappistine").closedYearly]).toEqual(["09:00", "16:00", ["12-29..01-02"]]);
    expect([p("hkd-morning-market").opens, p("hkd-morning-market").closes]).toEqual(["06:00", "14:00"]);
    expect([p("hkd-mount-hakodate").opens, p("hkd-mount-hakodate").closes]).toEqual(["10:00", "18:00"]);
  });

  it("never walks straight to or from the summit: it is 334 m up, and the way there is the ropeway", () => {
    // By position the Motomachi slopes are 13 to 17 minutes' walk from the
    // viewpoint; on foot it is a mountain trail. With no way up but the
    // ropeway in the graph, every hop to or from the summit rides it, or
    // has no route (the convent, which has no station) and so the planner's
    // flat estimate and its warning, never an invented walk.
    const inputs = allPlaces.filter((x) => x.city === "hakodate").map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
    const summit = inputs.find((x) => x.id === "hkd-mount-hakodate")!;
    for (const mobility of [[], ["wheelchair"]]) {
      const hop = travelFromGraph(g, { mobility });
      for (const other of inputs) if (other !== summit) for (const [a, b] of [[summit, other], [other, summit]]) {
        const leg = hop(a, b);
        if (other.nearestStation == null) expect(leg, `${a.id} → ${b.id}`).toBeNull();
        else expect(leg?.lines.join(" "), `${a.id} → ${b.id}`).toContain("Mount Hakodate Ropeway");
      }
    }
  });

  it("walks from the Motomachi slopes straight to the ropeway's foot, an estimate, with no tram there and back", () => {
    // The places are 365 to 653 m from the foot station by position: a walk
    // of 6 to 11 minutes, then the ropeway (10) and a minute to the
    // viewpoint. Through Jujigai they took a tram or walked down and back up.
    const inputs = allPlaces.filter((x) => x.city === "hakodate").map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
    const get = (id: string) => inputs.find((x) => x.id === id)!;
    const summit = get("hkd-mount-hakodate");
    const hop = travelFromGraph(g);
    for (const [id, minutes, walk] of [["hkd-hachimanzaka", 22, 11], ["hkd-old-public-hall", 20, 9], ["hkd-orthodox-church", 17, 6], ["hkd-british-consulate", 22, 11]] as const) {
      const up = hop(get(id), summit)!;
      const down = hop(summit, get(id))!;
      for (const [leg, name] of [[up, `${id} → summit`], [down, `summit → ${id}`]] as const) {
        expect(leg, name).toMatchObject({ mode: "rail", minutes, fareJpy: 1200, fareKind: "exact" });
        expect(leg.lines, name).toHaveLength(1);
        expect(leg.lines[0], name).toContain("Mount Hakodate Ropeway");
        expect(leg.detail, name).not.toContain("Tram");
      }
      expect(up.detail, id).toMatch(new RegExp(`^Walk about ${walk} min to Mount Hakodate Ropeway \\(foot\\), `));
      expect(down.detail, id).toMatch(new RegExp(`, walk about ${walk} min$`));
    }
    // A hard mobility need keeps its five minutes: the way by the stations, as before.
    const wheel = travelFromGraph(g, { mobility: ["wheelchair"] });
    expect(wheel(get("hkd-orthodox-church"), summit)).toMatchObject({ minutes: 31 });
    expect(wheel(get("hkd-orthodox-church"), summit)!.detail).not.toContain("about");
    // Cape Tachimachi, beyond the mountain, is 32 minutes' straight walk from
    // the foot, past the 20-minute cap: tram, walk and ropeway, as before.
    for (const [a, b] of [[get("hkd-tachimachi-cape"), summit], [summit, get("hkd-tachimachi-cape")]])
      expect(hop(a, b), `${a.id} → ${b.id}`).toMatchObject({ minutes: 50, fareJpy: 1450 });
    // Nor does a steep place, which never walks straight in place of a ride.
    const steep = { ...get("hkd-orthodox-church"), id: "steep-church", physicalDemand: 0.6 };
    expect(hop(steep, summit)).toMatchObject({ minutes: 31 });
  });

  it("no place's shortest visit can start after its last entry", () => {
    for (const [id, lastEntryBefore] of [["hkd-bugyosho", 15], ["hkd-old-public-hall", 30], ["hkd-british-consulate", 30], ["hkd-goryokaku-tower", 10]] as const) {
      expect(p(id).taste, id).toBeGreaterThanOrEqual(lastEntryBefore);
      expect(minutes(p(id).closes!) - p(id).taste, id).toBeGreaterThanOrEqual(minutes(p(id).opens!));
    }
  });
});
