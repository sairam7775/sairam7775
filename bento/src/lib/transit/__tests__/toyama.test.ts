import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as toyama from "../seed/toyama";
import { fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { planDay } from "@/lib/engine/schedule";
import { planTrip } from "@/lib/engine/trip";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes, travelAround, travelAsMove } from "@/lib/engine/travel-day";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const mine = allPlaces.filter((x) => x.city === "toyama-city");
const p = (id: string) => mine.find((x) => x.id === id)!;
const inputs = mine.map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
const trav = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [] as string[] };
const rides = (r: { legs: { mode: string; line: string }[] }) => r.legs.filter((l) => l.mode !== "walk").map((l) => l.line);
const GLASS = "tym-glass-museum";
const PACES = ["relaxed", "standard", "packed"] as const;
const clock = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);

describe("toyama.ts", () => {
  it("is registered, and a stay starts at Toyama station", () => {
    expect(networks.map((n) => n.file)).toContain("toyama.ts");
    expect(hubFor("toyama-city", g)).toBe("toyama");
  });

  it("matches the published regular-season fares, the same both ways", () => {
    // [from, to, yen, minutes]
    for (const [a, b, yen, min] of [
      ["tokyo", "toyama", 13_180, 130], ["nagano", "toyama", 7_290, 63], ["kanazawa", "toyama", 3_390, 23], ["tsuruga", "toyama", 6_580, 82],
      ["toyama", "toyama-nishicho", 240, 12], ["toyama", "higashi-iwase", 240, 23],
    ] as const) for (const [x, y] of [[a, b], [b, a]]) {
      const r = route(g, x, y)!;
      expect([r.fareJpy, r.fareKind, r.minutes, rides(r).length], `${x} → ${y}`).toEqual([yen, "exact", min, 1]);
    }
  });

  it("charges one ticket from Kyoto and Osaka, changing at Tsuruga", () => {
    for (const [city, yen, alone, saving] of [["kyoto-city", 8_820, 3_420, 1_180], ["osaka-city", 10_290, 4_700, 990]] as const)
      for (const [a, b] of [[city, "toyama-city"], ["toyama-city", city]]) {
        const r = routeBetweenCities(a, b, g)!;
        expect(r.fareJpy, `${a} → ${b}`).toBe(yen);
        expect(rides(r), `${a} → ${b}`).toHaveLength(2);
        // Each train at what it costs by itself, and the one ticket's saving.
        expect(r.legs.find((l) => l.line === "Thunderbird")!.fareJpy, `${a} → ${b}`).toBe(alone);
        expect(r.twoTrainFares?.map((f) => [f.totalJpy, f.savingJpy]), `${a} → ${b}`).toEqual([[yen, saving]]);
        // Eight minutes to change at Tsuruga, by JR West's own page.
        expect(r.minutes, `${a} → ${b}`).toBe((city === "kyoto-city" ? 55 : 83) + 82 + 8);
      }
  });

  it("changes no journey between other cities", () => {
    const own = new Set(toyama.stations.map((s) => s.id));
    const without = buildGraph(stations.filter((s) => !own.has(s.id)), edges.filter((e) => !own.has(e.from) && !own.has(e.to)));
    const cities = MAINLAND.filter((c) => c !== "toyama-city" && c !== "tateyama");
    for (const a of cities) for (const b of cities) if (a !== b)
      expect(fastestBetweenCities(a, b, g), `${a} → ${b}`).toEqual(fastestBetweenCities(a, b, without));
  }, WHOLE_NETWORK_MS);
});

describe("Toyama's places", () => {
  const trains = cityTrainMinutes(g);
  const day = (date: string, bed: string, pace: (typeof PACES)[number]) => planDay({
    date, cityId: "toyama-city", places: inputs, travel: travelFromGraph(g), locked: [], bookedPlaceIds: [],
    onlyDay: true, ...(bed === "toyama-city" ? {} : { move: travelAsMove(travelAround(bed, null, "toyama-city", trains), "toyama-city", trains)! }),
    traveller: { ...trav, pace, interestTags: [] },
  });

  /** One open place alone, on a Thursday, from a set time. */
  const alone = (id: string, start: number) => planDay({
    date: "2027-01-21", cityId: "toyama-city", places: inputs.filter((x) => x.id === id), travel: travelFromGraph(g), locked: [], bookedPlaceIds: [],
    dayStartMin: start, traveller: { ...trav, pace: "packed", interestTags: [] },
  }).items.map((i) => i.placeId);

  it("has 8, each at a seeded station in the city", () => {
    expect(mine).toHaveLength(8);
    for (const x of mine) expect(g.stations.get(x.station!)?.cityId, x.id).toBe("toyama-city");
  });

  it("closes the glass museum on its Wednesdays, a week later after a holiday, and at New Year", () => {
    const shut = p(GLASS).closedDates!;
    // The museum's own calendar to March 2027, then its rule: 5 May and
    // 3 November 2027 are holidays (it names 12 May itself).
    for (const d of ["2027-01-06", "2027-01-20", "2027-02-03", "2027-02-17", "2027-03-03", "2027-03-17", "2027-04-07", "2027-05-12", "2027-05-19", "2027-06-16", "2027-11-10"])
      expect(shut, d).toContain(d);
    // Its exhibition page says it opens on 5 May and 2 June 2027.
    for (const d of ["2027-01-13", "2027-05-05", "2027-06-02", "2027-11-03"]) expect(shut, d).not.toContain(d);
    expect(p(GLASS).closedYearly).toEqual(["12-29..01-03"]);
  });

  it("puts the glass museum in every one-day stay and day trip from Kanazawa when it is open", () => {
    for (const date of ["2027-01-21", "2027-04-14", "2027-08-12"]) for (const bed of ["toyama-city", "kanazawa"]) for (const pace of PACES)
      expect(day(date, bed, pace).items.map((i) => i.placeId), `${date} ${bed} ${pace}`).toContain(GLASS);
  });

  it("still fills a day when both museums are shut", () => {
    for (const date of ["2027-01-01", "2027-01-20", "2027-05-12"]) for (const pace of PACES) {
      const ids = day(date, "toyama-city", pace).items.map((i) => i.placeId);
      expect(ids, `${date} ${pace}`).not.toContain(GLASS);
      expect(ids, `${date} ${pace}`).not.toContain("tym-art-museum");
      expect(ids.length, `${date} ${pace}`).toBeGreaterThan(0);
    }
  });

  it("never sends anyone to the medicine shop from 30 December to 3 January", () => {
    for (const date of ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]) for (const pace of PACES)
      expect(day(date, "toyama-city", pace).items.map((i) => i.placeId), `${date} ${pace}`).not.toContain("tym-ikedaya");
  });

  it("gets everyone in before the last entry", () => {
    // Half an hour before closing at each of these (their own pages).
    for (const [id, last] of [[GLASS, "17:30"], ["tym-art-museum", "17:30"], ["tym-castle", "16:30"], ["tym-baba-house", "16:30"]] as const)
    {
      expect(clock(p(id).closes!) - p(id).taste, id).toBeLessThanOrEqual(clock(last));
      // The planner itself: in just before the last entry, not after it.
      expect(alone(id, clock(last) - 5), id).toEqual([id]);
      expect(alone(id, clock(last) + 5), id).toEqual([]);
    }
  });

  it("has the glass museum once in a two-night stay", () => {
    for (const pace of PACES) {
      const plan = planTrip({
        days: [{ date: "2027-04-14", cityId: "toyama-city", movingFrom: "tokyo-city", bed: "toyama-city" }, { date: "2027-04-15", cityId: "toyama-city", bed: "toyama-city" }],
        traveller: { ...trav, pace, interestTags: [] }, budgetByCity: {}, placesByCity: { "toyama-city": inputs }, travel: travelFromGraph(g), trainMinutes: trains,
      });
      const ids = plan.days.flatMap((d) => d.items.map((i) => i.placeId)).filter((id) => id === GLASS);
      expect(ids.length, pace).toBe(1);
    }
  });

  it("says the mountain route is shut in winter wherever it is named", () => {
    const naming = mine.filter((x) => /Alpine Route/.test(x.tip ?? ""));
    expect(naming.length).toBeGreaterThan(0);
    for (const x of naming) expect(x.tip, x.id).toMatch(/15 April to 30 November, and it is shut in winter/);
  });
});
