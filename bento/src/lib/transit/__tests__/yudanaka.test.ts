import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as yudanaka from "../seed/yudanaka";
import { fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { planDay } from "@/lib/engine/schedule";
import { planTrip } from "@/lib/engine/trip";
import { DEPARTURES, followHop, followRides, reachBy } from "@/lib/engine/timed-rides";
import { savedDayProblems } from "@/lib/engine/fit";
import { retimeDay } from "@/lib/engine/retime";
import { planSwap } from "@/lib/trips/swap-days";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes, travelAround, travelAsMove } from "@/lib/engine/travel-day";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const mine = allPlaces.filter((x) => x.city === "yudanaka");
const p = (id: string) => mine.find((x) => x.id === id)!;
const inputs = mine.map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
const trav = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [] };
const rides = (r: { legs: { mode: string; line: string }[] }) => r.legs.filter((l) => l.mode !== "walk").map((l) => l.line);
const MONKEYS = "yud-snow-monkeys";
const clock = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);
const PACES = ["relaxed", "standard", "packed"] as const;

describe("yudanaka.ts", () => {
  it("is registered, and a stay starts at Yudanaka station", () => {
    expect(networks.map((n) => n.file)).toContain("yudanaka.ts");
    expect(hubFor("yudanaka", g)).toBe("yudanaka");
    // The private railway's own station, under JR's: Nagano's hub stays JR's.
    expect(g.stations.get("nagaden-nagano")!.cityId).toBe("nagano-city");
    expect(hubFor("nagano-city", g)).toBe("nagano");
  });

  it("matches the railway's and the bus company's own fares and times, each way", () => {
    // [from, to, yen, minutes there, back]
    for (const [a, b, yen, there, back] of [
      ["nagaden-nagano", "yudanaka", 1760, 45, 46], ["nagaden-nagano", "obuse", 970, 23, 24], ["obuse", "yudanaka", 860, 22, 22],
      ["yudanaka", "snow-monkey-park", 390, 10, 14], ["yudanaka", "shibu-onsen", 250, 4, 10], ["shibu-onsen", "snow-monkey-park", 250, 6, 4],
    ] as const) for (const [x, y, min] of [[a, b, there], [b, a, back]] as const) {
      const r = route(g, x, y)!;
      expect([r.fareJpy, r.fareKind, r.minutes, rides(r).length], `${x} → ${y}`).toEqual([yen, "exact", min, 1]);
    }
  });

  it("goes from Tokyo by the Shinkansen and the private train, with the walk between the stations", () => {
    for (const [a, b] of [["tokyo-city", "yudanaka"], ["yudanaka", "tokyo-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect(r.fareJpy, a).toBe(8_450 + 1_760);
      expect(rides(r), a).toHaveLength(2);
    }
    const nagano = routeBetweenCities("nagano-city", "yudanaka", g)!;
    // 15 minutes to change, ticket included, by the railway's own page.
    expect([nagano.fareJpy, nagano.minutes, rides(nagano).length]).toEqual([1_760, 60, 1]);
  });

  it("changes no journey between other cities", () => {
    const own = new Set(yudanaka.stations.map((s) => s.id));
    const without = buildGraph(stations.filter((s) => !own.has(s.id)), edges.filter((e) => !own.has(e.from) && !own.has(e.to)));
    const cities = MAINLAND.filter((c) => c !== "yudanaka");
    for (const a of cities) for (const b of cities) if (a !== b)
      expect(fastestBetweenCities(a, b, g), `${a} → ${b}`).toEqual(fastestBetweenCities(a, b, without));
  }, WHOLE_NETWORK_MS);
});

describe("Yudanaka's places", () => {
  const trains = cityTrainMinutes(g);
  const day = (date: string, bed: string, pace: (typeof PACES)[number], from = inputs, mobility: string[] = []) => planDay({
    date, cityId: "yudanaka", places: from, travel: travelFromGraph(g), locked: [], bookedPlaceIds: [],
    onlyDay: true, ...(bed === "yudanaka" ? {} : { move: travelAsMove(travelAround(bed, null, "yudanaka", trains), "yudanaka", trains)! }),
    traveller: { ...trav, mobility, pace, interestTags: [] },
  });
  /** One place alone, from its own stop at a set time. */
  const at = (id: string, date: string, start: number) => planDay({
    date, cityId: "yudanaka", places: inputs.filter((x) => x.id === id), travel: travelFromGraph(g), locked: [], bookedPlaceIds: [],
    dayStartMin: start, traveller: { ...trav, pace: "packed", interestTags: [] },
  });
  const ids = (d: { items: { placeId?: string | null }[] }) => d.items.map((i) => i.placeId);

  it("has 8, each at a seeded station in the city", () => {
    expect(mine).toHaveLength(8);
    for (const x of mine) expect(g.stations.get(x.station!)?.cityId, x.id).toBe("yudanaka");
  });

  it("puts the monkeys in every stay and every day trip from Nagano or Tokyo, before the park shuts", () => {
    for (const date of ["2027-01-20", "2027-07-14"]) for (const bed of ["yudanaka", "nagano-city", "tokyo-city"]) for (const pace of PACES) {
      // Trains of about five hours leave a relaxed day from Tokyo only Shibu.
      if (bed === "tokyo-city" && pace === "relaxed") {
        expect(ids(day(date, bed, pace))).toEqual(["yud-shibu-street"]);
        continue;
      }
      const monkeys = day(date, bed, pace).items.find((i) => i.placeId === MONKEYS);
      expect(monkeys, `${date} ${bed} ${pace}`).toBeTruthy();
      expect(monkeys!.startMin!, `${date} ${bed} ${pace}`).toBeLessThanOrEqual(15 * 60 + 30);
      expect(monkeys!.startMin! + monkeys!.durationMin!, `${date} ${bed} ${pace}`).toBeLessThanOrEqual(16 * 60);
    }
  });

  it("reaches Yudanaka, and Nagano, only when a train does", () => {
    // From Nagano at 9:00 the first is the 9:53, in at 10:37. The bus leaves at 10:48, in at 10:58, and the walk is 35 minutes.
    for (const pace of PACES) {
      const first = day("2027-01-20", "nagano-city", pace).items[0];
      expect(first.placeId, pace).toBe(MONKEYS);
      expect(first.startMin!, pace).toBeGreaterThanOrEqual(clock("11:33"));
      // Past 11:30 lunch comes first, an hour of it.
      expect(first.startMin!, pace).toBeLessThanOrEqual(clock("12:40"));
    }
    const between = (from: string, to: string) => travelAsMove(travelAround(from, null, to, trains), to, trains)!;
    const out = between("nagano-city", "yudanaka");
    const back = between("yudanaka", "nagano-city");
    // [set out, in at]: a slower train by its own time, not the express's.
    // 15 minutes to change at Nagano.
    for (const [m, walkAfter, rows] of [
      [out, 0, [["9:38", "10:37"], ["9:39", "11:36"], ["19:25", "20:29"], ["19:26", "21:07"], ["19:44", "21:57"], ["20:26", "23:08"]]],
      [back, 15, [["8:10", "9:23"], ["8:11", "9:48"], ["9:19", "10:35"], ["9:20", "10:42"], ["20:40", "21:29"], ["20:41", "22:31"]]],
    ] as const) for (const [leave, inAt] of rows) {
      const { waitMin, missed } = followRides(clock(leave), m.timed);
      expect(missed, leave).toBeNull();
      const got = clock(leave) + (m.beforeMin ?? m.minutes) + waitMin - walkAfter;
      expect(got, leave).toBe(clock(inAt));
    }
    // After the last train each way there is none.
    expect(followRides(clock("22:00"), out.timed).missed).toMatchObject({ leavesMin: clock("22:14") });
    expect(followRides(clock("21:18"), back.timed).missed).toMatchObject({ leavesMin: clock("21:17") });
  });

  it("lists no train that runs only on some days", () => {
    // The Nonbiri (13:08 out, 11:20 back) runs at weekends and on holidays; the 7:05 on from Shinshu-Nakano not then.
    const at = (k: string) => { const d = DEPARTURES[k]; return "times" in d ? d : null; };
    expect(at("nagaden-nagano>yudanaka")!.times).not.toContain(clock("13:08"));
    const back = at("yudanaka>nagaden-nagano")!;
    expect(back.times).not.toContain(clock("11:20"));
    expect(back.inAt![back.times.indexOf(clock("6:46"))]).toBe(clock("8:05"));
  });

  const go = travelFromGraph(g);
  const input = (id: string) => inputs.find((x) => x.id === id)!;
  const reach = (from: string, to: string, leave: string, date = "2027-01-21") => reachBy(clock(leave), go(input(from), input(to))!, date);

  it("waits for the bus that really runs", () => {
    // Out of the park at 12:00, at the stop at 12:35: the 13:36, in at 13:50.
    expect(reach(MONKEYS, "yud-kaede-no-yu", "12:00")).toBe(clock("13:51"));
    expect(reach(MONKEYS, "yud-kaede-no-yu", "13:01")).toBe(clock("13:51"));
    expect(reach(MONKEYS, "yud-kaede-no-yu", "13:02")).toBe(clock("14:05"));
    // From Yudanaka's bath, the 13:33 and then nothing until 15:20.
    expect(reach("yud-kaede-no-yu", MONKEYS, "13:32")).toBe(clock("14:18"));
    expect(reach("yud-kaede-no-yu", MONKEYS, "13:33")).toBe(clock("16:05"));
    // After the last bus a taxi does it: no wait for the morning's.
    expect(reach("yud-shibu-street", "yud-kaede-no-yu", "19:30")).toBeLessThan(clock("20:00"));
    // And the train after that taxi is still waited for: the 19:15 has gone, so the 20:11, in at 20:44.
    expect(reach("yud-shibu-street", "yud-obuse-centre", "19:10")).toBe(clock("20:52"));
    // Down to Obuse: the 13:36 bus, in at 13:50, then the 14:16 train, 12 minutes needed to change.
    expect(reach(MONKEYS, "yud-obuse-centre", "12:00")).toBe(clock("15:08"));
    // A stay's hops and a day trip's never start before their bus is in.
    for (const bed of ["yudanaka", "nagano-city", "tokyo-city"]) for (const pace of PACES) {
      const items = day("2027-01-21", bed, pace).items;
      items.slice(1).forEach((it, i) => expect(it.startMin!, `${bed} ${pace} ${it.placeId}`).toBeGreaterThanOrEqual(reachBy(items[i].startMin! + items[i].durationMin!, it.arriveBy!, "2027-01-21")));
    }
  });

  it("doesn't send anyone in on the 14:04 to a park that will be shut", () => {
    // The next bus is the 15:20: at the park at 16:05.
    const around = travelAsMove(travelAround("nagano-city", null, "yudanaka", trains), "yudanaka", trains)!;
    const late = (inAt: string) => planDay({
      date: "2027-01-21", cityId: "yudanaka", places: inputs, travel: go, locked: [], bookedPlaceIds: [], onlyDay: true,
      move: { ...around, timed: undefined, minutes: clock(inAt) - clock("9:00"), beforeMin: clock(inAt) - clock("9:00") },
      traveller: { ...trav, pace: "packed", interestTags: [] },
    });
    expect(ids(late("14:04"))).not.toContain(MONKEYS);
    expect(ids(late("14:04")).length).toBeGreaterThan(0);
    expect(late("13:29").items.find((i) => i.placeId === MONKEYS)?.startMin).toBe(clock("14:18"));
  });

  it("uses the winter buses only while they run", () => {
    // Until 5 April 2027. After it nobody has published times: half an hour's wait, as a guess.
    expect(reach("yud-kaede-no-yu", MONKEYS, "13:33", "2027-04-05")).toBe(clock("16:05"));
    expect(reach("yud-kaede-no-yu", MONKEYS, "13:33", "2027-04-06")).toBe(clock("13:33") + 1 + 30 + 10 + 35);
    expect(reach("yud-kaede-no-yu", MONKEYS, "13:33", "2026-12-04")).toBe(clock("13:33") + 1 + 30 + 10 + 35);
  });

  it("gets a day trip back for the last train, from each stop", () => {
    const pinned = (id: string, start: string) => planDay({
      date: "2027-01-21", cityId: "yudanaka", places: inputs, travel: go, bookedPlaceIds: [], onlyDay: true,
      locked: [{ placeId: id, startMin: clock(start) }] as never,
      move: travelAsMove(travelAround("nagano-city", null, "yudanaka", trains), "yudanaka", trains)!, traveller: { ...trav, pace: "standard", interestTags: [] },
    }).warnings.filter((w) => w.includes("ends too late"));
    // Forty minutes in the street, an hour in Obuse.
    // The 21:17 from Yudanaka: a taxi from Shibu is about 10 minutes, and a few more to change.
    expect(pinned("yud-shibu-street", "20:50")).toEqual([expect.stringContaining("leave by 21:02")]);
    expect(pinned("yud-shibu-street", "20:15")).toEqual([]);
    // The same train calls at Obuse at 21:58.
    expect(pinned("yud-obuse-centre", "20:45")).toEqual([]);
    expect(pinned("yud-obuse-centre", "21:00")).toEqual([expect.stringContaining("leave by 21:58")]);
  });

  const edited = (start: string, ...ids: string[]) => retimeDay({
    date: "2027-01-21", places: new Map(inputs.map((x) => [x.id, x])), travel: go, pace: "standard", dayStartMin: clock(start),
    items: ids.map((placeId) => ({ placeId, durationMin: 40, locked: false, startMin: null })),
  });

  it("makes a hop by taxi once its last bus has gone, and doesn't charge the bus", () => {
    // Saved with the leg, so an edited day keeps saying it.
    const near = edited("19:00", "yud-shibu-street", "yud-kaede-no-yu");
    expect(near.items[1].arriveBy!.detail).toMatch(/taxi from Shibu Onsen.*19:05/i);
    // In place of the bus, not after it.
    expect(near.items[1].arriveBy!.detail).not.toMatch(/250|Nagaden Bus/);
    expect(near.warnings.filter((w) => w.includes("taxi"))).toHaveLength(1);
    expect([near.items[1].arriveBy!.fareJpy, near.items[1].arriveBy!.unpricedRides]).toEqual([0, 1]);
    // The train after it is still paid for.
    const far = edited("18:30", "yud-shibu-street", "yud-obuse-centre").items[1].arriveBy!;
    expect(far.detail).toMatch(/taxi.*860/i);
    expect([far.fareJpy, far.unpricedRides, far.rides!.length]).toEqual([860, 1, 1]);
    // In time for the bus, nothing is said.
    const early = edited("17:00", "yud-shibu-street", "yud-kaede-no-yu").items[1].arriveBy!;
    expect([early.fareJpy, early.detail.includes("taxi")]).toEqual([250, false]);
  });

  it("says a last train has gone, on a day that can still be saved", () => {
    const d = edited("21:50", "yud-kaede-no-yu", "yud-obuse-centre");
    // A stop's start is saved as a time of day: 24:00 or later can't be.
    expect(d.items[1].startMin).toBeLessThan(24 * 60);
    expect(d.items[1].arriveBy!.detail).toContain("22:10");
    expect(d.warnings.some((w) => w.includes("22:10"))).toBe(true);
  });

  it("says the plan allows for a bus wait on a date with no published times", () => {
    const hop = (date: string) => followHop(clock("13:33"), go(input("yud-kaede-no-yu"), input(MONKEYS))!, date).leg.detail;
    expect(hop("2027-07-14")).toMatch(/no bus times[^.]*allows 30 minutes for the wait/);
    expect(hop("2027-01-21")).not.toMatch(/no bus times/);
  });

  it("says the way back to the last train needs a taxi", () => {
    const planned = (start: string) => planDay({
      date: "2027-01-21", cityId: "yudanaka", places: inputs, travel: go, bookedPlaceIds: [], onlyDay: true,
      locked: [{ placeId: "yud-shibu-street", startMin: clock(start) }], traveller: { ...trav, pace: "standard", interestTags: [] },
      move: travelAsMove(travelAround("nagano-city", null, "yudanaka", trains), "yudanaka", trains)!,
    }).warnings.filter((w) => w.includes("taxi"));
    expect(planned("20:15")).toEqual([expect.stringContaining("19:05")]);
    expect(planned("17:00")).toEqual([]);
    const saved = (start: string, leaveByMin?: number) => savedDayProblems({
      date: "2027-01-21", places: new Map(inputs.map((x) => [x.id, x])), traveller: { ...trav, pace: "standard", interestTags: [] }, leaveByMin, dayEnd: false,
      items: [{ placeId: "yud-shibu-street", startMin: clock(start), durationMin: 40 }],
    })[0].filter((w) => w.includes("taxi"));
    expect(saved("20:15", clock("21:17"))).toEqual([expect.stringContaining("19:05")]);
    expect(saved("17:00", clock("21:17"))).toEqual([]);
    // With no published times, that is what's said, first stop or last.
    const summer = (leaveByMin?: number) => savedDayProblems({
      date: "2027-07-14", places: new Map(inputs.map((x) => [x.id, x])), traveller: { ...trav, pace: "standard", interestTags: [] }, leaveByMin, dayEnd: false,
      items: [{ placeId: MONKEYS, startMin: clock("11:40"), durationMin: 60 }, { placeId: "yud-obuse-centre", startMin: clock("15:00"), durationMin: 60 }],
    }).map((ws) => ws.filter((w) => w.includes("no bus times")).length);
    expect(summer(clock("21:17"))).toEqual([1, 0]);
    expect(summer()).toEqual([0, 0]);
    // Someone who sleeps in the city has no train to catch.
    expect(saved("20:15")).toEqual([]);
  });

  it("counts the way home from Obuse, not from Yudanaka, when two days are swapped", () => {
    const row = (placeId: string) => ({ placeId, name: placeId, sortOrder: 0, startMin: null, durationMin: 60, locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null });
    const swap = (last: string, visit = 60) => {
      const r = planSwap({
        a: "2027-01-20", b: "2027-01-22", trip: { startDate: "2027-01-19", endDate: "2027-01-24" },
        route: [{ cityId: "nagano-city", nights: 2 }, { cityId: "yudanaka", nights: 3 }],
        days: [{ date: "2027-01-22", cityId: "yudanaka", items: [row(MONKEYS), { ...row(last), durationMin: 60 }].map((x, i) => (i ? x : { ...x, durationMin: visit })) }],
        places: new Map(inputs.map((x) => [x.id, x])), traveller: { ...trav, pace: "standard", interestTags: [] }, usualStartMin: clock("09:00"),
        travel: go, trainMinutes: trains, bookings: [], cityName: (id) => id,
      });
      if ("error" in r) throw new Error(r.error);
      return r.sides.find((s) => s.from === "2027-01-22")!;
    };
    expect(swap("yud-kaede-no-yu").dayTrip).toEqual({ from: "nagano-city", thereMin: 60, backMin: 61 });
    // The direct train is 24 minutes, and 15 to change at Nagano.
    expect(swap("yud-obuse-centre").dayTrip).toEqual({ from: "nagano-city", thereMin: 60, backMin: 40 });
    expect(swap("yud-obuse-centre").after[0]).toContain("40");
    expect(swap("yud-obuse-centre").budgetMin - swap("yud-kaede-no-yu").budgetMin).toBe(21);
    // Too long at the park for the last train to Obuse: said before they swap.
    expect(swap("yud-obuse-centre", 11 * 60).after.some((w) => w.includes("22:10"))).toBe(true);
    expect(swap("yud-obuse-centre").after.some((w) => w.includes("22:10"))).toBe(false);
  });

  it("keeps the bus wait on a day the traveller edits", () => {
    const d = retimeDay({
      date: "2027-01-21", places: new Map(inputs.map((x) => [x.id, x])), travel: go, pace: "standard", dayStartMin: clock("13:20"),
      items: [{ placeId: MONKEYS, durationMin: 60, locked: false, startMin: null }, { placeId: "yud-kaede-no-yu", durationMin: 45, locked: false, startMin: null }] as never,
    });
    // Lunch, then done at 15:20 and at the stop at 15:55: the 16:15, in at 16:29.
    expect(d.items[0].endMin).toBe(clock("15:20"));
    expect(d.items[1].startMin).toBe(clock("16:30"));
  });

  it("times a day in Obuse by the train that stops there, not through Yudanaka", () => {
    const only = planDay({
      date: "2027-01-21", cityId: "yudanaka", places: [input("yud-hokusai-museum")], travel: go, locked: [], bookedPlaceIds: [], onlyDay: true,
      move: travelAsMove(travelAround("nagano-city", null, "yudanaka", trains), "yudanaka", trains)!, traveller: { ...trav, pace: "standard", interestTags: [] },
    });
    // The 9:53 calls at 10:16 and the museum is 12 minutes away; but no day
    // starts before its train is in Yudanaka, at 10:37.
    expect(only.items[0].startMin).toBe(clock("10:37"));
    // Each way 21 minutes less than to Yudanaka, and the walk.
    expect(only.activeMin - only.items[0].durationMin).toBe(2 * (12 - 21));
  });

  it("goes from the monkeys to Obuse, and straight on to Nagano from there", () => {
    // Back at the stop, the bus down, the change at Yudanaka, one train.
    const on = route(g, "snow-monkey-park", "obuse")!;
    expect(rides(on)).toHaveLength(2);
    expect(on.minutes).toBeGreaterThanOrEqual(14 + 12 + 22);
    const home = route(g, "obuse", "nagano")!;
    expect(rides(home)).toHaveLength(1);
    expect([home.fareJpy, home.minutes]).toEqual([970, 24 + 15]);
    expect(home.legs.flatMap((l) => [l.from.id, l.to.id])).not.toContain("yudanaka");
  });

  it("counts a whole day trip to the park and Obuse, with both walks and the direct train home", () => {
    const d = planDay({
      date: "2027-01-21", cityId: "yudanaka", places: [input(MONKEYS), input("yud-obuse-centre")], travel: go, bookedPlaceIds: [], onlyDay: true,
      locked: [{ placeId: MONKEYS }, { placeId: "yud-obuse-centre" }], traveller: { ...trav, pace: "standard", interestTags: [] },
      move: travelAsMove(travelAround("nagano-city", null, "yudanaka", trains), "yudanaka", trains)!,
    });
    expect(ids(d)).toEqual([MONKEYS, "yud-obuse-centre"]);
    const walk = (id: string) => input(id).stationWalkMin!;
    const hop = go(input(MONKEYS), input("yud-obuse-centre"))!;
    expect(hop.minutes).toBe(walk(MONKEYS) + 14 + 12 + 22 + walk("yud-obuse-centre"));
    const visits = d.items.reduce((s, i) => s + i.durationMin, 0);
    // In: the change at Yudanaka, the bus and the walk up. Home: to Obuse's own station, 21 minutes nearer Nagano.
    expect(d.activeMin - visits).toBe(12 + 10 + walk(MONKEYS) + hop.minutes + walk("yud-obuse-centre") - 21);
    expect(d.warnings.filter((w) => /taxi|last ride/.test(w))).toEqual([]);
  });

  it("has the monkeys once in a two-night stay from Tokyo", () => {
    for (const pace of PACES) {
      const plan = planTrip({
        days: [{ date: "2027-01-20", cityId: "yudanaka", movingFrom: "tokyo-city", bed: "yudanaka" }, { date: "2027-01-21", cityId: "yudanaka", bed: "yudanaka" }],
        traveller: { ...trav, pace, interestTags: [] }, budgetByCity: {}, placesByCity: { yudanaka: inputs }, travel: travelFromGraph(g), trainMinutes: trains,
      });
      expect(plan.days.flatMap(ids).filter((id) => id === MONKEYS), pace).toHaveLength(1);
    }
  });

  it("never sends someone who can't take steps to the monkeys", () => {
    for (const need of ["wheelchair", "step_free", "limited_mobility"]) {
      const d = day("2027-01-20", "yudanaka", "standard", inputs, [need]);
      expect(ids(d), need).not.toContain(MONKEYS);
      expect(d.considered.find((c) => c.placeId === MONKEYS), need).toBeTruthy();
    }
  });

  it("gets everyone in before the last entry", () => {
    // Even the shortest visit has to start by the last entry to end in time.
    for (const [id, last] of [[MONKEYS, "15:30"], ["yud-hokusai-museum", "16:30"], ["yud-takai-kozan", "16:30"], ["yud-kaede-no-yu", "20:30"]])
      expect(clock(p(id).closes!) - p(id).taste, id).toBeLessThanOrEqual(clock(last));
    // The Hokusai Museum shuts at 15:00 on 1 January; the last visitors go in at 14:30.
    for (const date of ["2026-12-31", "2027-01-01"]) {
      expect(ids(at("yud-hokusai-museum", date, 14 * 60 + 20)), date).toEqual(["yud-hokusai-museum"]);
      expect(ids(at("yud-hokusai-museum", date, 14 * 60 + 35)), date).toEqual([]);
      const d = p("yud-hokusai-museum").datedHours!.find((x) => x.date === date)!;
      expect(clock(d.closes) - p("yud-hokusai-museum").taste, date).toBeLessThanOrEqual(clock("14:30"));
    }
    expect(p("yud-hokusai-museum").tip).toContain("14:30");
    // Kaede no Yu lets nobody in after 17:00 on 31 December 2026.
    expect(ids(at("yud-kaede-no-yu", "2026-12-31", 16 * 60 + 50))).toEqual(["yud-kaede-no-yu"]);
    expect(ids(at("yud-kaede-no-yu", "2026-12-31", 17 * 60 + 5))).toEqual([]);
    expect(ids(at("yud-hokusai-museum", "2027-01-08", 14 * 60 + 35))).toEqual(["yud-hokusai-museum"]);
  });

  it("is shut on the days the operators publish", () => {
    const open = (id: string, date: string) => ids(at(id, date, 10 * 60)).includes(id);
    // Wednesdays in winter, and 29 December to 3 January.
    expect(["2027-01-06", "2027-01-02", "2027-01-07"].map((d) => open("yud-takai-kozan", d))).toEqual([false, false, true]);
    // Ganshoin's three days a year.
    expect(["2027-04-20", "2027-09-23", "2027-12-08", "2027-04-21"].map((d) => open("yud-ganshoin", d))).toEqual([false, false, false, true]);
    // The first Tuesday of the month; the day after when that is a holiday.
    expect(["2027-01-05", "2027-05-05", "2027-12-07", "2027-05-06", "2027-01-12"].map((d) => open("yud-kaede-no-yu", d))).toEqual([false, false, false, true, true]);
    expect(open("yud-hokusai-museum", "2027-12-31")).toBe(false);
  });

  it("fits Obuse beside the monkeys on a day trip from Nagano, in the order the train runs", () => {
    const obuse = new Set(mine.filter((x) => x.station === "obuse").map((x) => x.id));
    const d = day("2027-01-21", "nagano-city", "packed");
    const at = ids(d).map((id) => (obuse.has(id!) ? "obuse" : "yudanaka"));
    expect(ids(d)).toContain(MONKEYS);
    expect(at).toContain("obuse");
    // Never Obuse, Yudanaka, then Obuse again, nor the other way round.
    expect(at.filter((x, i) => i > 0 && x !== at[i - 1]).length).toBeLessThanOrEqual(1);
  });
});
