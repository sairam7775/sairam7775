import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kiso from "../seed/kiso-valley";
import { fastestBetweenCities, hubFor, routeBetweenCities, STOP_LAST_RIDE_MIN, STOP_LAST_RIDE_ON } from "@/lib/engine/route";
import { planDay } from "@/lib/engine/schedule";
import { DEPARTURES, DEPARTURES_ON, followHop } from "@/lib/engine/timed-rides";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes, travelAround, travelAsMove } from "@/lib/engine/travel-day";
import { leavesFrom, WALK_ENDS } from "@/lib/engine/walk-ends";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import type { PlaceInput } from "@/lib/engine/types";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const mine = allPlaces.filter((x) => x.city === "kiso-valley");
const inputs = mine.map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
const input = (id: string) => inputs.find((x) => x.id === id)!;
const trav = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [] };
const hm = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);
const PACES = ["relaxed", "standard", "packed"] as const;
const WALK = "ksv-magome-tsumago-walk";
const NEW_YEAR = ["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"];

describe("kiso-valley.ts", () => {
  it("is registered, and a visit starts at Nakatsugawa", () => {
    expect(networks.map((n) => n.file)).toContain("kiso-valley.ts");
    expect(hubFor("kiso-valley", g)).toBe("nakatsugawa");
  });

  it("costs what JR charges to its hub, by the Shinano", () => {
    for (const [other, yen] of [["nagoya", 2_540], ["matsumoto", 3_860], ["nagano-city", 5_350]] as const) for (const [a, b] of [[other, "kiso-valley"], ["kiso-valley", other]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.legs.length, r.fareJpy, r.fareKind], `${a} → ${b}`).toEqual([1, yen, "exact"]);
      expect(r.legs[0].line, `${a} → ${b}`).toContain("Shinano");
    }
  });

  it("is one ticket from the Nozomi's cities, changing at Nagoya, or two where they cost less", () => {
    const fares = (from: string, want: unknown[]) => {
      for (const [a, b] of [[from, "nakatsugawa"], ["nakatsugawa", from]]) {
        const r = route(g, a, b)!;
        expect([r.fareJpy, r.fareKind, r.twoTrainFares?.[0].totalJpy], `${a} → ${b}`).toEqual(want);
      }
    };
    for (const [from, yen] of [["tokyo", 12_530], ["shinagawa", 12_530], ["himeji", 10_650], ["okayama", 12_850], ["hiroshima", 15_950], ["hakata", 19_580]] as const) fares(from, [yen, "exact", yen]);
    // One ticket is ¥7,800, ¥8,570 and ¥10,100: ¥90 more than two.
    for (const [from, yen] of [["kyoto", 7_710], ["shin-osaka", 8_480], ["shin-kobe", 10_010]] as const) fares(from, [yen, "exact", undefined]);
  });

  it("leaves every other journey as it was, the direct Shinanos' too", () => {
    const own = new Set(kiso.stations.map((s) => s.id));
    const without = buildGraph(stations.filter((s) => !own.has(s.id)), edges.filter((e) => !own.has(e.from) && !own.has(e.to)));
    // Narai joins the valley at Nakatsugawa, so it goes with it.
    const cities = MAINLAND.filter((c) => c !== "kiso-valley" && c !== "narai");
    for (const a of cities) for (const b of cities) if (a !== b)
      expect(fastestBetweenCities(a, b, g), `${a} → ${b}`).toEqual(fastestBetweenCities(a, b, without));
  }, WHOLE_NETWORK_MS);

  it("charges the town's through fare from Magome to Nagiso", () => {
    for (const [a, b, yen] of [["magome-bus", "nagiso", 1_000], ["nagiso", "magome-bus", 1_000], ["magome-bus", "tsumago-bus", 1_000], ["tsumago-bus", "nagiso", 300], ["nakatsugawa", "magome-bus", 800], ["nagiso", "nakatsugawa", 330]] as const)
      expect(route(g, a, b)!.fareJpy, `${a} → ${b}`).toBe(yen);
  });

  it("lists rides between its own stations, in order, each in before the next leaves for the same place", () => {
    const own = new Set(kiso.stations.map((s) => s.id));
    const keys = Object.keys(DEPARTURES).filter((k) => k.split(">").every((s) => own.has(s)));
    expect(keys).toHaveLength(10);
    for (const k of keys) {
      const [from, to] = k.split(">");
      expect(edges.some((e) => e.from === from && e.to === to), k).toBe(true);
      const d = DEPARTURES[k] as { times: number[]; inAt?: number[] };
      expect([...d.times].sort((a, b) => a - b), k).toEqual(d.times);
      if (!d.inAt) continue;
      expect(d.inAt, k).toHaveLength(d.times.length);
      d.inAt.forEach((at, i) => {
        expect(at, `${k} ${i}`).toBeGreaterThan(d.times[i]);
        expect(at, `${k} ${i}`).toBeLessThanOrEqual(d.times[i + 1] ?? Infinity);
      });
    }
  });

  it("follows the New Year notice on its four days and no others", () => {
    const back = (date: string) => followHop(hm("15:27"), travelFromGraph(g)(input("ksv-tsumago"), { ...input("ksv-tsumago"), id: "nagiso", nearestStation: "nagiso", stationWalkMin: 0, lat: null, lon: null })!, date);
    for (const date of NEW_YEAR) {
      expect(back(date).gone.join(" "), date).toContain("15:26");
      expect(STOP_LAST_RIDE_ON[date]["tsumago-bus"], date).toBe(hm("15:26"));
      expect(DEPARTURES_ON[date]["tsumago-bus>magome-bus"], date).toEqual({ times: [hm("10:17"), hm("14:22")] });
    }
    for (const date of ["2026-12-30", "2027-01-04"]) expect(back(date).gone, date).toEqual([]);
    expect(STOP_LAST_RIDE_MIN["tsumago-bus"]).toBe(hm("17:41"));
  });
});

describe("the Kiso Valley's places", () => {
  const trains = cityTrainMinutes(g);
  const day = (date: string, bed: string, pace: (typeof PACES)[number], mobility: string[] = [], places: PlaceInput[] = inputs, locked: unknown[] = []) => planDay({
    date, cityId: "kiso-valley", places, travel: travelFromGraph(g, { mobility }), locked, bookedPlaceIds: [], onlyDay: true,
    ...(bed === "kiso-valley" ? {} : { move: travelAsMove(travelAround(bed, null, "kiso-valley", trains, date), "kiso-valley", trains)! }),
    traveller: { ...trav, mobility, pace, interestTags: [] },
  } as never);
  const ids = (d: ReturnType<typeof day>) => d.items.map((i) => i.placeId);

  it("has 3, and the walk ends at a stop Bento knows", () => {
    expect(mine).toHaveLength(3);
    for (const [id, end] of WALK_ENDS) {
      expect(allPlaces.some((p) => p.id === id), id).toBe(true);
      expect(g.stations.has(end.station), id).toBe(true);
    }
    expect(input(WALK).nearestStation).toBe("magome-bus");
    expect(leavesFrom(input(WALK)).nearestStation).toBe("tsumago-bus");
  });

  it("gives a day trip from Nagoya Magome, the walk and Tsumago, in that order; a relaxed one at least Magome", () => {
    for (const date of ["2027-01-20", "2027-02-18", "2027-03-10", "2027-04-20"]) for (const pace of PACES) {
      const got = ids(day(date, "nagoya", pace));
      if (pace === "relaxed") expect(got[0], `${date} ${pace}`).toBe("ksv-magome");
      else expect(got, `${date} ${pace}`).toEqual(["ksv-magome", WALK, "ksv-tsumago"]);
    }
  });

  it("starts the walk only while its longest time still makes Tsumago's last bus; a late day trip sees both towns by bus", () => {
    const full = input(WALK).durationFullMin! + WALK_ENDS.get(WALK)!.walkMin;
    let walks = 0;
    for (const date of ["2027-01-20", "2027-03-31", "2027-01-02"]) for (const bed of ["nagoya", "tokyo-city", "kyoto-city", "matsumoto", "kiso-valley"]) for (const pace of PACES) {
      const w = day(date, bed, pace).items.find((i) => i.placeId === WALK);
      if (!w) continue;
      walks++;
      expect(w.startMin! + full, `${date} ${bed} ${pace}`).toBeLessThanOrEqual(STOP_LAST_RIDE_ON[date]?.["tsumago-bus"] ?? STOP_LAST_RIDE_MIN["tsumago-bus"]);
    }
    expect(walks).toBeGreaterThan(10);
    expect(ids(day("2027-03-31", "tokyo-city", "packed"))).toEqual(["ksv-magome", "ksv-tsumago"]);
  });

  it("leaves the walk from Tsumago: nothing after it goes back to Magome, and no bus runs from there", () => {
    for (const date of ["2027-01-20", "2027-02-18", "2027-03-10"]) for (const bed of ["nagoya", "kiso-valley"]) for (const pace of PACES) {
      const d = day(date, bed, pace);
      const at = ids(d).indexOf(WALK);
      if (at < 0) continue;
      const next = d.items[at + 1];
      const label = `${date} ${bed} ${pace}: ${ids(d).join(", ")}`;
      expect(ids(d).slice(at + 1).filter((i) => i === "ksv-magome"), label).toEqual([]);
      if (next) expect(next.arriveBy?.mode, label).toBe("walk");
    }
  });

  it("has the traveller out of each town by its last bus, New Year's too", () => {
    for (const date of ["2027-01-20", "2026-12-31", "2027-01-02", "2027-03-10"]) for (const bed of ["nagoya", "matsumoto", "kiso-valley"]) for (const pace of PACES) {
      const end = day(date, bed, pace).items.at(-1);
      if (!end?.placeId) continue;
      const from = leavesFrom(input(end.placeId));
      const last = STOP_LAST_RIDE_ON[date]?.[from.nearestStation!] ?? STOP_LAST_RIDE_MIN[from.nearestStation!];
      expect(end.startMin! + end.durationMin! + from.stationWalkMin!, `${date} ${bed} ${pace} ${end.placeId}`).toBeLessThanOrEqual(last);
    }
  });

  it("finishes the walk before dark", () => {
    for (const date of ["2026-12-20", "2027-01-20"]) for (const bed of ["nagoya", "kiso-valley"]) for (const pace of PACES)
      for (const i of day(date, bed, pace).items) if (i.placeId === WALK) expect(i.startMin! + i.durationMin!, `${date} ${bed} ${pace}`).toBeLessThan(hm("16:45"));
  });

  it("keeps the walk from somebody who can't walk far, and Magome's steep street from a wheelchair", () => {
    for (const pace of PACES) {
      expect(ids(day("2027-02-18", "nagoya", pace, ["limited_mobility"]))).not.toContain(WALK);
      const chair = ids(day("2027-02-18", "nagoya", pace, ["wheelchair"]));
      for (const id of [WALK, "ksv-magome"]) expect(chair, id).not.toContain(id);
    }
  });
});
