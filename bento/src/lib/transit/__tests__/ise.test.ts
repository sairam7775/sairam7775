import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as ise from "../seed/ise";
import { fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { planDay } from "@/lib/engine/schedule";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes, travelAround, travelAsMove } from "@/lib/engine/travel-day";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const mine = allPlaces.filter((x) => x.city === "ise");
const p = (id: string) => mine.find((x) => x.id === id)!;
const inputs = mine.map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
const trav = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [] };
const rides = (r: { legs: { mode: string; line: string }[] }) => r.legs.filter((l) => l.mode !== "walk").map((l) => l.line);

describe("ise.ts", () => {
  it("is registered, and a stay starts at Ise-shi", () => {
    expect(networks.map((n) => n.file)).toContain("ise.ts");
    expect(hubFor("ise", g)).toBe("ise-shi");
    expect(g.stations.get("kintetsu-nagoya")!.cityId).toBe("nagoya");
  });

  it("matches Ekitan and Mie Kotsu, each way", () => {
    // [from, to, yen, minutes there, back]
    for (const [a, b, yen, there, back] of [
      ["kintetsu-nagoya", "ise-shi", 3080, 83, 81], ["namba", "ise-shi", 3510, 104, 104],
      ["isuzugawa", "toba", 360, 12, 11], ["ise-shi", "toba", 390, 17, 16],
      ["ise-shi", "futaminoura", 210, 8, 6], ["futaminoura", "toba", 210, 10, 10],
      ["ise-shi", "naiku-mae", 550, 20, 21], ["geku-mae", "naiku-mae", 550, 17, 24], ["isuzugawa", "naiku-mae", 310, 9, 6],
      ["ise-shi", "chokokan-mae", 270, 10, 11], ["geku-mae", "chokokan-mae", 270, 7, 14], ["chokokan-mae", "naiku-mae", 350, 10, 10],
    ] as const) for (const [x, y, min] of [[a, b, there], [b, a, back]] as const) {
      const r = route(g, x, y)!;
      expect([r.fareJpy, r.fareKind, r.minutes, rides(r).length], `${x} → ${y}`).toEqual([yen, "exact", min, 1]);
    }
  });

  it("shows the change at Yamato-Yagi from Kyoto, at one ticket's fare", () => {
    for (const [a, b] of [["kyoto-city", "ise"], ["ise", "kyoto-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.transfers, rides(r).length], `${a} → ${b}`).toEqual([4070, 1, 2]);
      expect(r.minutes).toBeGreaterThanOrEqual(120);
      expect(r.minutes).toBeLessThanOrEqual(134);
    }
  });

  it("is reached from Tokyo by the Nozomi and Kintetsu, from Osaka by one Kintetsu train", () => {
    const tokyo = routeBetweenCities("tokyo-city", "ise", g)!;
    expect(tokyo.fareJpy).toBe(10_560 + 3_080);
    expect(rides(tokyo)[1]).toContain("Kintetsu");
    expect(rides(routeBetweenCities("osaka-city", "ise", g)!).filter((l) => l.includes("Kintetsu"))).toHaveLength(1);
  });

  it("goes from Nara by Yamato-Yagi, never back through Osaka", () => {
    // Ekitan: 107 to 128 minutes and ¥3,380; by the rides' own fares a little more.
    for (const [a, b] of [["nara-city", "ise"], ["ise", "nara-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect(rides(r), a).toContain("Kintetsu Limited Express (Yamato-Yagi–Ise)");
      expect([r.fareJpy, r.fareKind], a).toEqual([3640, "estimate"]);
      expect(r.minutes, a).toBeGreaterThanOrEqual(107);
      expect(r.minutes, a).toBeLessThanOrEqual(128);
    }
  });

  it("changes no journey between other cities", () => {
    const own = new Set(ise.stations.map((s) => s.id));
    const without = buildGraph(stations.filter((s) => !own.has(s.id)), edges.filter((e) => !own.has(e.from) && !own.has(e.to)));
    const cities = MAINLAND.filter((c) => c !== "ise");
    for (const a of cities) for (const b of cities) if (a !== b)
      expect(fastestBetweenCities(a, b, g), `${a} → ${b}`).toEqual(fastestBetweenCities(a, b, without));
  }, WHOLE_NETWORK_MS);
});

describe("Ise's places", () => {
  const trains = cityTrainMinutes(g);
  const day = (date: string, bed: string, pace: "relaxed" | "standard" | "packed", from = inputs) => planDay({
    date, cityId: "ise", places: from, travel: travelFromGraph(g), locked: [], bookedPlaceIds: [],
    ...(bed === "ise" ? {} : { move: travelAsMove(travelAround(bed, null, "ise", trains), "ise", trains)!, onlyDay: true }),
    traveller: { ...trav, pace, interestTags: [] },
  });

  it("has 8, each at a seeded station in the city", () => {
    expect(mine).toHaveLength(8);
    for (const x of mine) expect(g.stations.get(x.station!)?.cityId, x.id).toBe("ise");
  });

  it("is shut on the days the operators publish", () => {
    expect(p("ise-sea-paradise").closedDates).toEqual(["2027-04-13", "2027-04-14", "2027-12-07", "2027-12-08", "2027-12-09", "2027-12-10"]);
    // Thursday 11 February is a holiday: the museum shuts on the Friday.
    expect(p("ise-chokokan").closedDates).toContain("2027-02-12");
    expect(p("ise-chokokan").closedYearly).toEqual(["12-29..12-31"]);
    expect(p("ise-pearl-island").closedDates).toEqual(["2027-12-14", "2027-12-15", "2027-12-16"]);
  });

  it("stores the shortest hours wherever they change with the season", () => {
    for (const id of ["ise-naiku", "ise-geku", "ise-okage-yokocho", "ise-sea-paradise", "ise-toba-aquarium", "ise-pearl-island"]) expect(p(id).hoursVary, id).toBe(true);
    expect([p("ise-naiku").opens, p("ise-naiku").closes]).toEqual(["05:00", "17:00"]);
  });

  it("puts the Inner Shrine in every stay and every day trip it fits, done before it shuts", () => {
    for (const date of ["2027-01-20", "2027-11-10"]) for (const bed of ["ise", "nagoya", "osaka-city", "kyoto-city"]) for (const pace of ["relaxed", "standard", "packed"] as const) {
      // Trains of about 4½ hours leave a relaxed day only the Outer Shrine.
      if (bed === "kyoto-city" && pace === "relaxed") {
        expect(day(date, bed, pace).items.map((i) => i.placeId)).toEqual(["ise-geku"]);
        continue;
      }
      const naiku = day(date, bed, pace).items.find((i) => i.placeId === "ise-naiku");
      expect(naiku, `${date} ${bed} ${pace}`).toBeTruthy();
      expect(naiku!.startMin! + naiku!.durationMin!, `${date} ${bed} ${pace}`).toBeLessThanOrEqual(17 * 60);
    }
  });

  it("never reaches a Toba or Futami sight after its last entry", () => {
    // By the shortest hours of the year: tickets stop at 15:30 at Pearl
    // Island (it closes at 16:30 from late November), 16:00 at the others.
    const last: Record<string, number> = { "ise-toba-aquarium": 16 * 60, "ise-pearl-island": 15 * 60 + 30, "ise-sea-paradise": 16 * 60 };
    // Even the shortest visit has to start by then to end before closing.
    for (const [id, min] of Object.entries(last)) {
      const [h, m] = p(id).closes!.split(":").map(Number);
      expect(h * 60 + m - p(id).taste!, id).toBeLessThanOrEqual(min);
    }
    // Days with little else to choose, so the planner does reach them late.
    const few = inputs.filter((x) => last[x.id] || x.id === "ise-naiku" || x.id === "ise-okage-yokocho");
    const seen = new Set<string>();
    for (const date of ["2026-12-06", "2027-01-20"]) for (const bed of ["ise", "nagoya", "osaka-city"]) for (const pace of ["relaxed", "standard", "packed"] as const)
      for (const from of [inputs, few]) for (const i of day(date, bed, pace, from).items) if (last[i.placeId!]) {
        seen.add(i.placeId!);
        expect(i.startMin!, `${date} ${bed} ${pace} ${i.placeId}`).toBeLessThanOrEqual(last[i.placeId!]);
      }
    expect([...seen].sort()).toEqual(Object.keys(last).sort());
  });

  it("turns away an arrival at Pearl Island after tickets stop, in December", () => {
    const at = (start: number) => planDay({
      date: "2026-12-08", cityId: "ise", places: inputs.filter((x) => x.id === "ise-pearl-island"), travel: travelFromGraph(g), locked: [], bookedPlaceIds: [],
      dayStartMin: start, traveller: { ...trav, pace: "packed", interestTags: [] },
    });
    // 15:30 is the last ticket, for a 16:30 close.
    expect(at(15 * 60 + 30).items.map((i) => i.placeId)).toEqual(["ise-pearl-island"]);
    const late = at(15 * 60 + 45);
    expect(late.items).toEqual([]);
    expect(late.considered.find((c) => c.placeId === "ise-pearl-island")).toMatchObject({ term: "hours", detail: "closes at 16:30; you'd arrive at 15:45 and need 60 min" });
  });
});
