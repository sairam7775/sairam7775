import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kamikochi from "../seed/kamikochi";
import { cheaperRoute } from "@/lib/engine/cheaper";
import { fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { planDay } from "@/lib/engine/schedule";
import { closedRideOf, DEPARTURES, followRides, NOT_RUNNING } from "@/lib/engine/timed-rides";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes, travelAround, travelAsMove } from "@/lib/engine/travel-day";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const mine = allPlaces.filter((x) => x.city === "kamikochi");
const inputs = mine.map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
const trav = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [] };
const clock = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);
const PACES = ["relaxed", "standard", "packed"] as const;
const UP = "shin-shimashima>kamikochi-terminal";
const DOWN = "kamikochi-terminal>shin-shimashima";

describe("kamikochi.ts", () => {
  it("is registered, and a visit starts at the bus terminal", () => {
    expect(networks.map((n) => n.file)).toContain("kamikochi.ts");
    expect(hubFor("kamikochi", g)).toBe("kamikochi-terminal");
  });

  it("costs what Alpico charges from Matsumoto, each way, by train and bus", () => {
    for (const [a, b] of [["matsumoto", "kamikochi"], ["kamikochi", "matsumoto"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect(r.legs.map((l) => l.mode), a).toHaveLength(2);
      expect([r.fareJpy, r.fareKind], a).toEqual([710 + 3_100, "exact"]);
    }
  });

  it("is a dead end: no journey between other cities uses it, or changes", () => {
    const own = new Set(kamikochi.stations.map((s) => s.id));
    const without = buildGraph(stations.filter((s) => !own.has(s.id)), edges.filter((e) => !own.has(e.from) && !own.has(e.to)));
    const cities = MAINLAND.filter((c) => c !== "kamikochi");
    for (const a of cities) for (const b of cities) if (a !== b)
      expect(fastestBetweenCities(a, b, g), `${a} → ${b}`).toEqual(fastestBetweenCities(a, b, without));
  }, WHOLE_NETWORK_MS);

  it("has no way round the bus: every way in or out is shut in winter", () => {
    for (const other of ["matsumoto", "nagano", "tokyo", "nagoya", "takayama"]) for (const [a, b] of [[other, "kamikochi-terminal"], ["kamikochi-terminal", other]])
      for (const r of [route(g, a, b)!, cheaperRoute(g, route(g, a, b))]) if (r) {
        expect(closedRideOf(r, "2027-01-20"), `${a} → ${b}`).not.toBeNull();
        expect(closedRideOf(r, "2027-06-10"), `${a} → ${b}`).toBeNull();
      }
    // No walk between its sights rides that bus.
    for (const a of inputs) for (const b of inputs) if (a.id !== b.id)
      expect(travelFromGraph(g)(a, b)!.rides, `${a.id} → ${b.id}`).toEqual([]);
  });

  it("names the bus by the stations the closed season knows", () => {
    for (const k of [UP, DOWN]) {
      expect(NOT_RUNNING[k]).toBe("11-16..04-16");
      const [from, to] = k.split(">");
      expect(edges.some((e) => e.from === from && e.to === to && e.mode === "bus"), k).toBe(true);
    }
  });

  it("gets there and back only when a train and a bus do", () => {
    const trains = cityTrainMinutes(g);
    const between = (from: string, to: string) => travelAsMove(travelAround(from, null, to, trains, "2027-06-10"), to, trains)!;
    const out = between("matsumoto", "kamikochi");
    const back = between("kamikochi", "matsumoto");
    for (const [m, rows] of [
      [out, [["6:31", "8:15"], ["6:32", "9:05"], ["9:24", "11:10"], ["9:25", "11:55"], ["14:47", "16:35"]]],
      [back, [["7:50", "9:51"], ["12:06", "14:35"], ["14:40", "16:33"], ["17:15", "19:10"], ["17:55", "19:54"]]],
    ] as const) for (const [leave, inAt] of rows) {
      const { waitMin, missed } = followRides(clock(leave), m.timed);
      expect(missed, leave).toBeNull();
      expect(clock(leave) + (m.beforeMin ?? m.minutes) + waitMin, leave).toBe(clock(inAt));
    }
    expect(followRides(clock("14:48"), out.timed).missed).toMatchObject({ leavesMin: clock("14:47") });
    expect(followRides(clock("17:56"), back.timed).missed).toMatchObject({ leavesMin: clock("17:55") });
  });

  it("lists as many arrivals as departures, in order", () => {
    for (const k of ["matsumoto>shin-shimashima", UP, DOWN, "shin-shimashima>matsumoto"]) {
      const d = DEPARTURES[k] as { times: number[]; inAt: number[] };
      expect(d.inAt).toHaveLength(d.times.length);
      d.times.forEach((t, i) => { expect(d.inAt[i], k).toBeGreaterThan(t); if (i) expect(t, k).toBeGreaterThan(d.times[i - 1]); });
    }
  });

  it("says the times are last season's, and to book both ways", () => {
    for (const k of [UP, DOWN]) {
      const [from, to] = k.split(">");
      const note = edges.find((e) => e.from === from && e.to === to)!.note!;
      expect(note).toContain("2026");
      expect(note).toMatch(/[Bb]ook/);
      // On the ride itself: routes don't know a traveller's mobility.
      expect(note).toContain("no lift");
    }
  });
});

describe("Kamikochi's places", () => {
  const trains = cityTrainMinutes(g);
  const day = (date: string, bed: string, pace: (typeof PACES)[number], mobility: string[] = []) => planDay({
    date, cityId: "kamikochi", places: inputs, travel: travelFromGraph(g, { mobility }), locked: [], bookedPlaceIds: [], onlyDay: true,
    ...(bed === "kamikochi" ? {} : { move: travelAsMove(travelAround(bed, null, "kamikochi", trains, date), "kamikochi", trains)! }),
    traveller: { ...trav, mobility, pace, interestTags: [] },
  });

  it("has 4, all on foot from the terminal, shut from 16 November to 16 April", () => {
    expect(mine).toHaveLength(4);
    for (const x of mine) {
      expect(x.station, x.id).toBe("kamikochi-terminal");
      expect(x.closedYearly, x.id).toEqual(["11-16..04-16"]);
    }
  });

  it("puts Kappa Bridge in every day there, and has the traveller back for the last bus", () => {
    for (const date of ["2027-06-10", "2027-10-20"]) for (const bed of ["kamikochi", "matsumoto", "nagano-city"]) for (const pace of PACES) {
      const d = day(date, bed, pace);
      const label = `${date} ${bed} ${pace}`;
      expect(d.items.map((i) => i.placeId), label).toContain("kmi-kappa-bridge");
      const end = d.items.at(-1)!;
      expect(end.startMin! + end.durationMin!, label).toBeLessThanOrEqual(clock("17:55"));
      if (bed === "matsumoto") expect(d.items[0].startMin!, label).toBeGreaterThanOrEqual(clock("11:10"));
    }
  });

  it("gives a whole day there one of the long walks, never the marsh and the walk past it", () => {
    for (const date of ["2027-06-10", "2027-11-10"]) for (const bed of ["kamikochi", "matsumoto"]) for (const pace of PACES) {
      const ids = day(date, bed, pace).items.map((i) => i.placeId);
      const label = `${date} ${bed} ${pace}`;
      if (bed === "kamikochi" || pace !== "relaxed") expect(ids.some((i) => i === "kmi-myojin-pond" || i === "kmi-taisho-pond"), label).toBe(true);
      expect(ids.includes("kmi-myojin-pond") && ids.includes("kmi-dakesawa"), label).toBe(false);
    }
  });

  it("finishes a long walk before dark", () => {
    for (const bed of ["kamikochi", "matsumoto"]) for (const pace of PACES)
      for (const i of day("2027-11-10", bed, pace).items) if (i.placeId === "kmi-myojin-pond" || i.placeId === "kmi-taisho-pond")
        expect(i.startMin! + i.durationMin!, `${bed} ${pace}`).toBeLessThan(clock("16:43"));
  });

  it("plans nothing there in winter, and says the bus doesn't run", () => {
    const d = day("2027-01-20", "matsumoto", "standard");
    expect(d.items.filter((i) => i.placeId)).toEqual([]);
    expect(d.warnings.join(" ")).toContain("16 Nov");
  });

  it("keeps the long walks out of a day for somebody who can't walk far", () => {
    const ids = day("2027-06-10", "matsumoto", "standard", ["limited_mobility"]).items.map((i) => i.placeId);
    expect(ids).toEqual(["kmi-kappa-bridge", "kmi-dakesawa"]);
  });

  it("sends nobody up who needs a lift or a wheelchair space: the bus has neither", () => {
    for (const need of ["wheelchair", "step_free"]) for (const bed of ["kamikochi", "matsumoto"]) {
      const d = day("2027-06-10", bed, "standard", [need]);
      expect(d.items.filter((i) => i.placeId), `${need} ${bed}`).toEqual([]);
    }
  });

  it("opens the map where each walk starts, not at its far end", () => {
    // Google Maps opens both of the park's trail names at Kappa Bridge (27 December 2026).
    expect(mine.find((x) => x.id === "kmi-myojin-pond")!.nameJa).toBe("河童橋・明神自然探勝道");
    expect(mine.find((x) => x.id === "kmi-taisho-pond")!.nameJa).toBe("自然研究路");
  });
});
