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
  });

  // JR East's line timetables, January 2027 edition: the same trains every day of the week.
  const dep = (k: string) => DEPARTURES[k] as { times: number[]; inAt: number[] };
  const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
  it("holds every through train of the timetable, its first and last, at the lengths JR gives", () => {
    const want: Record<string, [number, string, string, number, number]> = {
      // count, first, last, quickest and slowest ride in minutes
      "narai>matsumoto": [11, "6:29", "22:51", 43, 91],
      "matsumoto>narai": [11, "6:32", "21:30", 42, 73],
      "nakatsugawa>narai": [10, "6:03", "21:30", 81, 100],
      "narai>nakatsugawa": [9, "7:14", "22:14", 81, 104],
      "narai>yabuhara": [12, "7:14", "23:10", 6, 13],
      "yabuhara>narai": [12, "6:23", "22:45", 6, 7],
      "narai>kiso-hirasawa": [12, "6:29", "22:51", 4, 4],
      "kiso-hirasawa>narai": [12, "7:11", "23:07", 3, 11],
    };
    for (const [k, [n, first, last, quick, slow]] of Object.entries(want)) {
      const d = dep(k);
      const rides = d.inAt.map((at, i) => at - d.times[i]);
      expect([d.times.length, hm(d.times[0]), hm(d.times.at(-1)!), Math.min(...rides), Math.max(...rides)], k).toEqual([n, first, last, quick, slow]);
    }
  });

  it("joins each train up at Narai: what comes in leaves again the same minute, the other way on", () => {
    const set = (k: string) => new Set(dep(k).times);
    const outNorth = set("narai>kiso-hirasawa");
    const outSouth = set("narai>yabuhara");
    // Every train from the south goes on north, and every one from the north on south.
    for (const k of ["yabuhara>narai", "nakatsugawa>narai"]) for (const at of dep(k).inAt) expect(outNorth.has(at), `${k} in at ${hm(at)}`).toBe(true);
    for (const k of ["kiso-hirasawa>narai", "matsumoto>narai"]) for (const at of dep(k).inAt) expect(outSouth.has(at), `${k} in at ${hm(at)}`).toBe(true);
    // The two short hops are the same trains both ways round, and Matsumoto's are those of them that run on there
    // (the 21:30 north stops at Shiojiri; the 23:10 south starts there).
    expect(dep("yabuhara>narai").inAt).toEqual(dep("narai>kiso-hirasawa").times);
    expect(dep("kiso-hirasawa>narai").inAt).toEqual(dep("narai>yabuhara").times);
    expect([...outNorth].filter((t) => !dep("narai>matsumoto").times.includes(t)).map(hm)).toEqual(["21:30"]);
    expect([...outSouth].filter((t) => !dep("matsumoto>narai").inAt.includes(t)).map(hm)).toEqual(["23:10"]);
    // Each Matsumoto train is in at Narai, or reaches Kiso-Hirasawa, on the same minute as the short hop says.
    const hirasawa = new Map(dep("narai>kiso-hirasawa").times.map((t, i) => [t, dep("narai>kiso-hirasawa").inAt[i]]));
    dep("narai>matsumoto").times.forEach((t, i) => expect(hirasawa.has(t) && dep("narai>matsumoto").inAt[i] > hirasawa.get(t)!, `${hm(t)}`).toBe(true));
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
    // At Shizume Shrine, 25 minutes from the station (Shiojiri's map of the course).
    expect(WALK_ENDS.get(WALK)).toEqual({ station: "narai", walkMin: 25, lat: 35.9619, lon: 137.8077 });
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

  it("takes the walk in spring", () => {
    let walks = 0;
    for (const date of ["2027-04-20", "2027-05-12"]) for (const bed of ["narai", "matsumoto"]) for (const pace of PACES) if (ids(day(date, bed, pace)).includes(WALK)) walks++;
    expect(walks).toBeGreaterThan(2);
  });

  it("goes on from the walk's end in Narai, never back from Yabuhara", () => {
    const travel = travelFromGraph(g);
    // To the street: on foot from Shizume Shrine, no train.
    expect(travel(input(WALK), input("nri-narai-juku"))?.mode).toBe("walk");
    // To Kiso-Hirasawa: 25 minutes to Narai station, the 4-minute train, 10 minutes on foot.
    const on = travel(input(WALK), input("nri-kiso-shikkikan"))!;
    expect([on.minutes, on.detail.startsWith("Walk 25 min to Narai,"), on.lines.join(" ").includes("Narai → Kiso-Hirasawa")]).toEqual([39, true, true]);
    // A day that starts with the walk keeps the rest in Narai and Kiso-Hirasawa.
    const d = planDay({
      date: "2027-04-20", cityId: "narai", places: inputs, travel, locked: [{ placeId: WALK, startMin: 9 * 60 }], bookedPlaceIds: [], onlyDay: true,
      traveller: { ...trav, mobility: [], pace: "packed", interestTags: [] },
    } as never);
    const got = ids(d);
    expect(got[0], got.join(", ")).toBe(WALK);
    expect(got.length, got.join(", ")).toBeGreaterThan(1);
    expect(d.items[1].arriveBy?.mode, got.join(", ")).toBe("walk");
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

  // The two city museums close at 16:00 in winter with last entry at 15:30:
  // that is stored as their closing, so no visit starts after it.
  it("stores the museums' shortest hours, to the winter's last entry, not their summer ones", () => {
    const hours = (id: string) => { const p = mine.find((x) => x.id === id)!; return [p.opens, p.closes, p.hoursVary]; };
    expect(hours("nri-nakamura")).toEqual(["09:00", "15:30", true]);
    expect(hours("nri-kamidonya")).toEqual(["10:00", "16:00", true]);
    expect(hours("nri-kiso-shikkikan")).toEqual(["09:00", "15:30", true]);
    for (const date of ["2027-01-20", "2027-04-20"]) for (const bed of ["narai", "matsumoto", "nagoya"]) for (const pace of PACES)
      for (const i of day(date, bed, pace).items) if (i.placeId === "nri-nakamura" || i.placeId === "nri-kiso-shikkikan")
        expect(i.startMin!, `${date} ${bed} ${pace} ${i.placeId}`).toBeLessThan(15 * 60 + 30);
  });

  // The walk's closure is this winter's only: the pass snows over every
  // winter, and the Kiso village notice of 22 December 2026 has no end date.
  // This fails from 1 November 2027, before the next snow, until that
  // winter's notices (kisotourism.com, naraijuku.com) are read again.
  it("has the walk's next winter looked at before it comes", () => {
    const today = new Date().toISOString().slice(0, 10);
    const last = mine.find((x) => x.id === WALK)!.closedDates!.at(-1)!;
    expect(today < `${last.slice(0, 4)}-11-01`, `nri-torii-walk's closure ends on ${last}: read Kiso village's snow notice and naraijuku.com for the coming winter, then set its closedDates in places/seed/narai.ts`).toBe(true);
  });

  it("keeps the walk from somebody who can't walk far", () => {
    for (const pace of PACES) expect(ids(day("2027-04-20", "narai", pace, ["limited_mobility"]))).not.toContain(WALK);
  });
});
