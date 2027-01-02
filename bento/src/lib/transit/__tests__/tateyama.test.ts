import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as tateyama from "../seed/tateyama";
import { cheaperRoute } from "@/lib/engine/cheaper";
import { closedYearlyOn } from "@/lib/engine/closures";
import { fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { planDay } from "@/lib/engine/schedule";
import { closedRideOf, DEPARTURES, followRides, NOT_RUNNING } from "@/lib/engine/timed-rides";
import { NO_STRAIGHT_WALK_STATIONS, STEEP_DEMAND, travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes, leaveByMin, travelAround, travelAsMove } from "@/lib/engine/travel-day";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const mine = allPlaces.filter((x) => x.city === "tateyama");
const inputs = mine.map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
const trav = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [], pace: "standard" as const, interestTags: [] };
const clock = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);
const SEASON_SHUT = "12-01..04-14";
/** The crossing, in order, from the Toyama side to the Nagano side. */
const MOUNTAIN = ["tateyama-station", "bijodaira", "murodo", "daikanbo", "kurobedaira", "kurobeko", "kurobe-dam", "ogizawa"];
const today = new Date().toISOString().slice(0, 10);

describe("tateyama.ts", () => {
  it("is registered, and a visit starts at Murodo, the middle of the route", () => {
    expect(networks.map((n) => n.file)).toContain("tateyama.ts");
    expect(hubFor("tateyama", g)).toBe("murodo");
  });

  it("crosses by the operator's six rides and the walk over the dam, in order", () => {
    const r = route(g, "tateyama-station", "ogizawa")!;
    expect(r.legs.map((l) => l.line)).toEqual([
      "Tateyama Cable Car", "Tateyama Highland Bus", "Tateyama Tunnel Electric Bus", "Tateyama Ropeway", "Kurobe Cable Car", "walk", "Kanden Tunnel Electric Bus",
    ]);
    expect(r.legs.map((l) => l.from.id).concat(r.legs.at(-1)!.to.id)).toEqual(MOUNTAIN);
    // The operator's own minutes: 7, 50, 10, 7, 5, the dam's 15 on foot, 16.
    expect(r.legs.map((l) => l.minutes)).toEqual([7, 50, 10, 7, 5, 15, 16]);
  });

  it("costs the operator's 2026 fares, whose sections add up to its through fares", () => {
    const fare = (a: string, b: string) => { const r = route(g, a, b)!; return [r.fareJpy, r.fareKind]; };
    expect(fare("tateyama-station", "ogizawa")).toEqual([10_940, "exact"]);
    expect(fare("ogizawa", "tateyama-station")).toEqual([10_940, "exact"]);
    expect(fare("tateyama-station", "kurobeko")).toEqual([9_140, "exact"]);
    expect(fare("ogizawa", "murodo")).toEqual([6_850, "exact"]);
    expect(fare("tateyama-station", "murodo")).toEqual([4_090, "exact"]);
    expect(fare("dentetsu-toyama", "tateyama-station")).toEqual([1_420, "exact"]);
    expect(fare("ogizawa", "nagano")).toEqual([4_300, "exact"]);
    // Up from Toyama by the Chitetsu train, and from Nagano by Alpico's bus.
    for (const [a, b, jpy] of [["toyama-city", "tateyama", 1_420 + 4_090], ["nagano-city", "tateyama", 4_300 + 6_850]] as const) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.fareKind], `${a} → ${b}`).toEqual([jpy, "exact"]);
    }
  });

  it("is shut every way in from 1 December to 14 April, both sides and both directions", () => {
    for (const other of ["toyama", "nagano", "kanazawa", "matsumoto", "tokyo"]) for (const [a, b] of [[other, "murodo"], ["murodo", other]])
      for (const r of [route(g, a, b)!, cheaperRoute(g, route(g, a, b))]) if (r) {
        for (const shut of ["2026-12-01", "2027-01-20", "2027-04-14", "2027-12-01"]) expect(closedRideOf(r, shut), `${a} → ${b} ${shut}`).not.toBeNull();
        for (const open of ["2027-04-15", "2027-07-10", "2027-11-30"]) expect(closedRideOf(r, open), `${a} → ${b} ${open}`).toBeNull();
      }
    // The Chitetsu train below runs all year.
    expect(closedRideOf(route(g, "toyama", "tateyama-station"), "2027-01-20")).toBeNull();
  });

  it("names every seasonal ride by its two stations, so the closed season finds it", () => {
    const seasonal = tateyama.edges.filter((e) => e.mode !== "walk" && e.from !== "dentetsu-toyama" && e.to !== "dentetsu-toyama");
    expect(seasonal).toHaveLength(14);
    for (const e of seasonal) expect(NOT_RUNNING[`${e.from}>${e.to}`], `${e.from}>${e.to}`).toBe(SEASON_SHUT);
  });

  it("is a crossing no other journey takes: no journey between two other cities changes", () => {
    const own = new Set(tateyama.stations.map((s) => s.id));
    const without = buildGraph(stations.filter((s) => !own.has(s.id)), edges.filter((e) => !own.has(e.from) && !own.has(e.to)));
    const cities = MAINLAND.filter((c) => c !== "tateyama");
    for (const a of cities) for (const b of cities) if (a !== b)
      expect(fastestBetweenCities(a, b, g), `${a} → ${b}`).toEqual(fastestBetweenCities(a, b, without));
  }, WHOLE_NETWORK_MS);

  it("says where a departure time must be booked, and that the season is shut", () => {
    const note = (from: string, to: string) => tateyama.edges.find((e) => e.from === from && e.to === to)!.note ?? "";
    // The operator asks for a boarding time only at the two ends.
    expect(note("tateyama-station", "bijodaira")).toMatch(/boarding time/);
    expect(note("ogizawa", "kurobe-dam")).toMatch(/boarding time/);
    expect(note("bijodaira", "tateyama-station")).not.toMatch(/boarding time/);
    // Only the ways up or in say to check the way back before going up.
    for (const [a, b] of [["tateyama-station", "bijodaira"], ["ogizawa", "kurobe-dam"]]) expect(note(a, b)).toMatch(/before you go up/);
    for (const [a, b] of [["bijodaira", "tateyama-station"], ["kurobe-dam", "ogizawa"]]) expect(note(a, b)).not.toMatch(/go up/);
    // Said once each way in and out, on the rides at the two ends and Alpico's bus, not on every ride between.
    const ENDS = ["tateyama-station>bijodaira", "bijodaira>tateyama-station", "ogizawa>kurobe-dam", "kurobe-dam>ogizawa", "ogizawa>nagano", "nagano>ogizawa"];
    for (const e of tateyama.edges.filter((x) => NOT_RUNNING[`${x.from}>${x.to}`])) {
      const k = `${e.from}>${e.to}`;
      if (ENDS.includes(k)) expect(e.note, k).toMatch(/planned from 15 April to 30 November 2027/);
      else expect(e.note ?? "", k).not.toMatch(/30 November/);
    }
    // Alpico's bus: last season's times, which its note says.
    expect(note("ogizawa", "nagano")).toContain("2026");
    expect(note("nagano", "ogizawa")).toContain("2026");
  });

  it("lists Alpico's buses between Ogizawa and Nagano with an arrival for every departure", () => {
    for (const k of ["ogizawa>nagano", "nagano>ogizawa"]) {
      const d = DEPARTURES[k] as { times: number[]; inAt: number[] };
      expect(d.inAt, k).toHaveLength(d.times.length);
      d.times.forEach((t, i) => { expect(d.inAt[i], k).toBeGreaterThan(t); if (i) expect(t, k).toBeGreaterThan(d.times[i - 1]); });
    }
    expect((DEPARTURES["ogizawa>nagano"] as { times: number[] }).times.at(-1)).toBe(clock("17:00"));
    expect((DEPARTURES["nagano>ogizawa"] as { times: number[] }).times[0]).toBe(clock("7:50"));
  });

  it("gets a traveller from Murodo to Nagano only in time for the last bus down from Ogizawa", () => {
    const trains = cityTrainMinutes(g);
    const out = travelAsMove(travelAround("tateyama", null, "nagano-city", trains, "2027-07-10"), "nagano-city", trains)!;
    expect(followRides(clock("15:00"), out.timed).missed).toBeNull();
    expect(followRides(clock("16:30"), out.timed).missed).toMatchObject({ leavesMin: clock("17:00") });
  });

  it("has the 2027 timetable, web tickets and fares read again once the operator publishes them", () => {
    expect(today < "2027-03-01", "The mountain rides' 2027 times, web tickets (from early March, details by mid-February) and fares weren't out on 2 January 2027, and the 2026 timetable is only in PDF files that alpen-route.com's robots.txt keeps automated readers out of. Have the owner read the 2027 timetable, add each mountain ride's last departures to engine/timed-rides.ts (DEPARTURES) and check the fares and Alpico's times in transit/seed/tateyama.ts").toBe(true);
  });
});

describe("Tateyama's places", () => {
  const trains = cityTrainMinutes(g);
  const day = (date: string, bed: string, mobility: string[] = []) => planDay({
    date, cityId: "tateyama", places: inputs, travel: travelFromGraph(g, { mobility }), locked: [], bookedPlaceIds: [], onlyDay: true,
    ...(bed === "tateyama" ? {} : { move: travelAsMove(travelAround(bed, null, "tateyama", trains, date), "tateyama", trains)! }),
    traveller: { ...trav, mobility },
  });
  const ids = (d: ReturnType<typeof day>) => d.items.map((i) => i.placeId).filter(Boolean);

  it("has 5, each at a station of the route and shut with it from 1 December to 14 April", () => {
    expect(mine.map((x) => x.id).sort()).toEqual(["tat-daikanbo", "tat-kurobe-dam", "tat-kurobedaira", "tat-mikurigaike", "tat-snow-corridor"]);
    for (const x of mine) {
      expect(MOUNTAIN, x.id).toContain(x.station);
      for (const shut of ["2027-12-01", "2028-01-20", "2028-04-14"]) expect(closedYearlyOn({ closedYearly: x.closedYearly }, shut), `${x.id} ${shut}`).not.toBeNull();
      expect(closedYearlyOn({ closedYearly: x.closedYearly }, "2027-04-15"), x.id).toBeNull();
    }
  });

  it("walks the snow corridor only on the dates the operator gives for 2027, 15 April to 25 June", () => {
    expect(mine.find((x) => x.id === "tat-snow-corridor")!.closedYearly).toEqual(["06-26..04-14"]);
    expect(ids(day("2027-05-12", "tateyama"))).toContain("tat-snow-corridor");
    expect(ids(day("2027-06-25", "tateyama"))).toContain("tat-snow-corridor");
    for (const date of ["2027-06-26", "2027-08-10", "2027-10-06"]) expect(ids(day(date, "tateyama")), date).not.toContain("tat-snow-corridor");
  });

  it("plans a summer day up from Toyama or Nagano round Mikurigaike", () => {
    for (const bed of ["tateyama", "toyama-city", "nagano-city"]) expect(ids(day("2027-07-14", bed)), bed).toContain("tat-mikurigaike");
  });

  it("has a day trip from Nagano leave Murodo by 15:52, for Alpico's last bus down from Ogizawa at 17:00 in 2026", () => {
    for (const date of ["2027-07-14", "2027-10-06"]) {
      // From Murodo to Ogizawa is 68 minutes (the rides, the dam walk and the changes).
      expect(leaveByMin(travelAround("nagano-city", null, "tateyama", trains, date), "tateyama"), date).toBe(clock("15:52"));
      const d = day(date, "nagano-city");
      const end = d.items.filter((i) => i.placeId).at(-1)!;
      expect(end.startMin! + end.durationMin!, date).toBeLessThanOrEqual(clock("15:52"));
    }
  });

  it("marks every station above the two valley ends as reached by no straight walk", () => {
    const own = new Set(tateyama.stations.map((s) => s.id));
    expect([...NO_STRAIGHT_WALK_STATIONS].filter((id) => own.has(id)).sort()).toEqual(MOUNTAIN.slice(1, -1).sort());
  });

  it("gives each place its own effort, none of them the steep mark: the terraces and the dam are easy", () => {
    for (const x of mine) expect(x.physical ?? 0, x.id).toBeLessThan(STEEP_DEMAND);
  });

  it("never walks straight between places that only a ride joins: the rides run in tunnels and up cliffs", () => {
    const hop = travelFromGraph(g);
    for (const a of inputs) for (const b of inputs) if (a.nearestStation !== b.nearestStation)
      expect(hop(a, b)!.rides?.length ?? 0, `${a.id} → ${b.id}`).toBeGreaterThan(0);
  });

  it("plans nothing there while the route is shut, and says the rides don't run", () => {
    for (const [date, bed] of [["2027-01-20", "toyama-city"], ["2027-04-14", "toyama-city"], ["2027-12-01", "nagano-city"]]) {
      const d = day(date, bed);
      expect(ids(d), `${date} ${bed}`).toEqual([]);
      expect(d.warnings.join(" "), `${date} ${bed}`).toContain("1 Dec");
    }
    expect(ids(day("2027-04-15", "toyama-city")).length).toBeGreaterThan(0);
  });

  it("sends nobody up who needs a lift or a wheelchair space: the highland bus and cable cars have neither", () => {
    for (const need of ["wheelchair", "step_free"]) expect(ids(day("2027-07-14", "tateyama", [need])), need).toEqual([]);
  });
});
