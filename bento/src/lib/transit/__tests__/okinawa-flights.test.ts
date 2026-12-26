/** The flights to Okinawa and between its islands: the routes the airlines
 *  fly every day, one flight a journey, typical fares. */
import { describe, expect, it } from "vitest";
import { cityLeg, routeBetweenCities, type CityFacts } from "@/lib/engine/route";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import { MAINLAND, OKINAWA, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const network = networks.find((n) => n.file === "okinawa-flights.ts");
const flightsOf = (a: string, b: string) => routeBetweenCities(a, b, g)?.legs.filter((l) => l.mode === "flight").map((l) => l.line);

describe("the flights to Okinawa", () => {
  // [from, to, there, back, typical one-way fare]
  it.each([
    ["haneda-t1-t2", "naha-airport", 190, 140, 12000],
    ["kansai-airport", "naha-airport", 150, 120, 10500],
    ["fukuoka-airport", "naha-airport", 120, 110, 11000],
    ["haneda-t1-t2", "ishigaki-airport", 215, 155, 14500],
    ["kansai-airport", "ishigaki-airport", 175, 130, 14500],
    ["haneda-t1-t2", "miyako-airport", 205, 145, 17000],
    ["kansai-airport", "miyako-airport", 165, 120, 15500],
    ["naha-airport", "ishigaki-airport", 65, 65, 6500],
    ["naha-airport", "miyako-airport", 60, 60, 6500],
    ["miyako-airport", "ishigaki-airport", 35, 35, 13000],
  ])("%s to %s and back, at its scheduled time and a typical fare", (a, b, there, back, fare) => {
    for (const [x, y, minutes] of [[a, b, there], [b, a, back]] as const) {
      const r = route(g, x, y)!;
      expect(r.legs.map((l) => l.mode), `${x} ${y}`).toEqual(["flight"]);
      expect(r).toMatchObject({ minutes: minutes + 80, fareJpy: fare, fareKind: "estimate" });
    }
  });

  it.each([
    ["new-chitose-airport", "naha-airport", 250, 190],
    ["fukuoka-airport", "ishigaki-airport", 150, 120],
  ])("%s to %s and back with Peach, its fare said to be unknown", (a, b, there, back) => {
    for (const [x, y, minutes] of [[a, b, there], [b, a, back]] as const) {
      const r = route(g, x, y)!;
      expect(r).toMatchObject({ minutes: minutes + 80, unpricedRides: 1 });
      expect(r.legs.map((l) => [l.mode, l.unpriced])).toEqual([["flight", true]]);
    }
  });

  it("holds those twelve both ways and nothing else, each with a note on its fare", () => {
    expect(network?.stations).toEqual([]);
    expect(network?.edges).toHaveLength(24);
    for (const e of network!.edges) expect(e).toMatchObject({ mode: "flight", operator: "air", stops: 1, note: expect.stringMatching(e.fareJpy == null ? /Only Peach.*no fare/ : /typical fare/) });
  });
});

describe("rides that can't be taken at any hour", () => {
  const note = (from: string, to: string) => edges.find((e) => e.from === from && e.to === to && e.mode !== "bus")!.note!;
  it("says when the one flight of the day leaves, each way", () => {
    for (const [a, b, there, back] of [
      ["kansai-airport", "miyako-airport", "7:40", "19:45"], ["new-chitose-airport", "naha-airport", "11:30", "12:15"], ["fukuoka-airport", "ishigaki-airport", "12:00", "15:20"],
    ] as const) {
      expect(note(a, b)).toContain(`One a day, at ${there}`);
      expect(note(b, a)).toContain(`One a day, at ${back}`);
    }
  });
  it("says when the last boats out leave Ishigaki", () => {
    expect(note("ishigaki-port", "taketomi-port")).toContain("The last out leaves Ishigaki at 17:30");
    expect(note("ishigaki-port", "ohara-port")).toContain("the last out leaves Ishigaki at 16:00 (Anei Kanko) or 16:10 (Yaeyama Kanko Ferry)");
  });
});

describe("journeys between cities, with Okinawa", () => {
  it("flies straight to the island where an airline does", () => {
    expect(flightsOf("tokyo-city", "naha")).toEqual(["Flight · Haneda–Naha"]);
    expect(flightsOf("tokyo-city", "ishigaki")).toEqual(["Flight · Haneda–Ishigaki"]);
    expect(flightsOf("osaka-city", "miyakojima")).toEqual(["Flight · Kansai–Miyako"]);
    expect(flightsOf("naha", "ishigaki")).toEqual(["Flight · Naha–Ishigaki"]);
    expect(flightsOf("miyakojima", "taketomi")).toEqual(["Flight · Miyako–Ishigaki"]);
    expect(flightsOf("fukuoka-city", "motobu")).toEqual(["Flight · Fukuoka–Naha"]);
    // Not half a day of trains to Haneda first, nor back through Osaka.
    expect(flightsOf("sapporo", "naha")).toEqual(["Flight · New Chitose–Naha"]);
    expect(flightsOf("fukuoka-city", "ishigaki")).toEqual(["Flight · Fukuoka–Ishigaki"]);
    // A journey with that flight has no fare to show, never part of one.
    expect(cityLeg("sapporo", "naha", "naha", g, new Map(), new Set()).fareJpy).toBeNull();
  });

  it("reaches every island city from every other city, by exactly one flight between island groups", () => {
    const group = (c: string) => (["naha", "motobu", "zamami", "tokashiki"].includes(c) ? "main" : c === "miyakojima" ? "miyako" : OKINAWA.includes(c) ? "yaeyama" : "rest");
    for (const a of ["tokyo-city", "kyoto-city", "hiroshima-city", "fukuoka-city", "kagoshima-city", "sapporo", ...OKINAWA]) for (const b of OKINAWA) {
      if (a === b) continue;
      expect(flightsOf(a, b), `${a} ${b}`).toHaveLength(group(a) === group(b) ? 0 : 1);
      expect(flightsOf(b, a), `${b} ${a}`).toHaveLength(group(a) === group(b) ? 0 : 1);
    }
  }, WHOLE_NETWORK_MS);

  it("asks nothing about flying where there is no other way", () => {
    const facts = new Map<string, CityFacts>();
    for (const [a, b] of [["tokyo-city", "naha"], ["naha", "ishigaki"], ["miyakojima", "osaka-city"]]) {
      const leg = cityLeg(a, b, b, g, facts, new Set());
      expect(leg.flies, `${a} ${b}`).toBe(true);
      expect(leg.choice, `${a} ${b}`).toBeUndefined();
    }
  });

  it("changes no journey between two cities outside Okinawa", () => {
    const before = buildGraph(stations, networks.filter((n) => n.file !== "okinawa-flights.ts").flatMap((n) => n.edges));
    const cities = process.env.ALL_PAIRS ? MAINLAND : ["tokyo-city", "osaka-city", "fukuoka-city", "sapporo"];
    const sign = (graph: typeof g, a: string, b: string) => { const r = routeBetweenCities(a, b, graph); return r && [r.minutes, r.fareJpy, r.legs.map((l) => l.line)]; };
    for (const a of cities) for (const b of cities) if (a !== b) expect(sign(g, a, b), `${a} ${b}`).toEqual(sign(before, a, b));
  }, WHOLE_NETWORK_MS);
});
