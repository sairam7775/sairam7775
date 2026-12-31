import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as narai from "../seed/narai";
import { fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { daylightEndMin } from "@/lib/engine/daylight";
import { hardFilter } from "@/lib/engine/filter";
import { planDay } from "@/lib/engine/schedule";
import { DEPARTURES, PUBLISHED_FOR } from "@/lib/engine/timed-rides";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes, travelAround, travelAsMove } from "@/lib/engine/travel-day";
import { leavesFrom, WALK_ENDS } from "@/lib/engine/walk-ends";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import type { PlaceInput } from "@/lib/engine/types";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const mine = allPlaces.filter((x) => x.city === "narai");
const inputs = mine.map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
const input = (id: string) => inputs.find((x) => x.id === id)!;
const trav = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [] };
const PACES = ["relaxed", "standard", "packed"] as const;
const WALK = "nri-torii-walk";
const own = new Set(narai.stations.map((s) => s.id));

describe("narai.ts", () => {
  it("is registered, and a visit starts at Narai station", () => {
    expect(networks.map((n) => n.file)).toContain("narai.ts");
    expect(hubFor("narai", g)).toBe("narai");
  });

  it("costs JR's fare on the local, one train from Matsumoto and Nakatsugawa", () => {
    for (const [other, yen] of [["matsumoto", 610], ["nakatsugawa", 1_340]] as const) for (const [a, b] of [[other, "narai"], ["narai", other]]) {
      const r = route(g, a, b)!;
      expect([r.legs.length, r.fareJpy, r.fareKind], `${a} → ${b}`).toEqual([1, yen, "exact"]);
      expect(r.legs[0].line, `${a} → ${b}`).toContain("Local");
    }
    for (const [a, b, yen] of [["narai", "yabuhara", 200], ["yabuhara", "narai", 200], ["narai", "kiso-hirasawa", 150], ["kiso-hirasawa", "narai", 150]] as const)
      expect(route(g, a, b)!.fareJpy, `${a} → ${b}`).toBe(yen);
    expect(routeBetweenCities("matsumoto", "narai", g)!.fareJpy).toBe(610);
  });

  it("leaves every other journey as it was", () => {
    const without = buildGraph(stations.filter((s) => !own.has(s.id)), edges.filter((e) => !own.has(e.from) && !own.has(e.to)));
    const cities = MAINLAND.filter((c) => c !== "narai");
    for (const a of cities) for (const b of cities) if (a !== b)
      expect(fastestBetweenCities(a, b, g), `${a} → ${b}`).toEqual(fastestBetweenCities(a, b, without));
  }, WHOLE_NETWORK_MS);

  it("times every train to and from its stations, each later one in later, for JR's timetable to March 2027", () => {
    const keys = Object.keys(DEPARTURES).filter((k) => k.split(">").some((s) => own.has(s)));
    expect(keys.sort()).toEqual(["kiso-hirasawa>narai", "matsumoto>narai", "nakatsugawa>narai", "narai>kiso-hirasawa", "narai>matsumoto", "narai>nakatsugawa", "narai>yabuhara", "yabuhara>narai"]);
    for (const k of keys) {
      const [from, to] = k.split(">");
      expect(edges.some((e) => e.from === from && e.to === to), k).toBe(true);
      expect(PUBLISHED_FOR[k], k).toEqual(["2026-03-14", "2027-03-12"]);
      const d = DEPARTURES[k] as { times: number[]; inAt: number[] };
      expect([...d.times].sort((a, b) => a - b), k).toEqual(d.times);
      expect(d.inAt, k).toHaveLength(d.times.length);
      expect([...d.inAt].sort((a, b) => a - b), k).toEqual(d.inAt);
      d.inAt.forEach((at, i) => expect(at, `${k} ${i}`).toBeGreaterThan(d.times[i]));
    }
    // About twelve a day each way to and from Matsumoto, eleven and nine to and from Nakatsugawa.
    expect([DEPARTURES["narai>matsumoto"], DEPARTURES["matsumoto>narai"], DEPARTURES["nakatsugawa>narai"], DEPARTURES["narai>nakatsugawa"]].map((d) => (d as { times: number[] }).times.length)).toEqual([11, 11, 10, 9]);
  });
});

describe("Narai's places", () => {
  const trains = cityTrainMinutes(g);
  const day = (date: string, bed: string, pace: (typeof PACES)[number], mobility: string[] = [], places: PlaceInput[] = inputs) => planDay({
    date, cityId: "narai", places, travel: travelFromGraph(g, { mobility }), locked: [], bookedPlaceIds: [], onlyDay: true,
    ...(bed === "narai" ? {} : { move: travelAsMove(travelAround(bed, null, "narai", trains, date), "narai", trains)! }),
    traveller: { ...trav, mobility, pace, interestTags: [] },
  } as never);
  const ids = (d: ReturnType<typeof day>) => d.items.map((i) => i.placeId);
  const closedOn = (id: string, date: string) => hardFilter(input(id),
    { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1],
    { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set() } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("has 9, each at one of Bento's stations, and the walk over the pass ends in Narai", () => {
    expect(mine).toHaveLength(9);
    for (const p of mine) expect(g.stations.has(p.station!), p.id).toBe(true);
    expect(WALK_ENDS.get(WALK)?.station).toBe("narai");
    expect(input(WALK).nearestStation).toBe("yabuhara");
    expect(leavesFrom(input(WALK)).nearestStation).toBe("narai");
  });

  it("keeps the shut ones out: the bridge and the snowy pass until April, Kamidonya all winter, the city's two museums on their days", () => {
    const shut: [string, string][] = [
      ["nri-kiso-ohashi", "2027-03-31"], [WALK, "2027-01-20"], [WALK, "2027-03-31"], ["nri-kamidonya", "2027-02-10"], ["nri-kamidonya", "2026-12-31"],
      ["nri-nakamura", "2027-01-18"], ["nri-nakamura", "2027-02-12"], ["nri-nakamura", "2027-01-02"], ["nri-kiso-shikkikan", "2027-05-06"], ["nri-kiso-shikkikan", "2027-04-19"], ["nri-kiso-shikkikan", "2027-12-30"],
    ];
    for (const [id, date] of shut) expect(closedOn(id, date), `${id} ${date}`).toBe(true);
    const open: [string, string][] = [
      ["nri-kiso-ohashi", "2027-04-01"], [WALK, "2027-04-01"], ["nri-kamidonya", "2027-03-03"], ["nri-nakamura", "2027-05-17"], ["nri-nakamura", "2027-01-19"], ["nri-kiso-shikkikan", "2027-04-20"],
      ["nri-narai-juku", "2027-01-01"], ["nri-shizume", "2027-01-01"],
    ];
    for (const [id, date] of open) expect(closedOn(id, date), `${id} ${date}`).toBe(false);
  });

  it("plans a winter day around the street, never the closed bridge, pass or Kamidonya", () => {
    for (const bed of ["narai", "matsumoto"]) for (const pace of PACES) {
      const got = ids(day("2027-01-20", bed, pace));
      expect(got, `${bed} ${pace}`).toContain("nri-narai-juku");
      for (const id of ["nri-kiso-ohashi", WALK, "nri-kamidonya"]) expect(got, `${bed} ${pace}`).not.toContain(id);
    }
  });

  it("takes the walk in spring and ends it in Narai: nothing after it goes back to Yabuhara", () => {
    let walks = 0;
    for (const date of ["2027-04-20", "2027-05-12"]) for (const bed of ["narai", "matsumoto"]) for (const pace of PACES) {
      const d = day(date, bed, pace);
      const at = ids(d).indexOf(WALK);
      if (at < 0) continue;
      walks++;
      const next = d.items[at + 1];
      if (next?.placeId) expect(input(next.placeId).nearestStation, `${date} ${bed} ${pace}: ${ids(d).join(", ")}`).not.toBe("yabuhara");
    }
    expect(walks).toBeGreaterThan(2);
  });

  it("finishes the walk before dark", () => {
    let walks = 0;
    for (const date of ["2027-04-01", "2027-04-20", "2027-10-25", "2027-11-30"]) for (const bed of ["narai", "matsumoto", "nagoya"]) for (const pace of PACES)
      for (const i of day(date, bed, pace).items) if (i.placeId === WALK) {
        walks++;
        expect(i.startMin! + i.durationMin!, `${date} ${bed} ${pace}`).toBeLessThanOrEqual(daylightEndMin(input(WALK), date)!);
      }
    expect(walks).toBeGreaterThan(3);
  });

  it("keeps the walk from somebody who can't walk far", () => {
    for (const pace of PACES) expect(ids(day("2027-04-20", "narai", pace, ["limited_mobility"]))).not.toContain(WALK);
  });
});
