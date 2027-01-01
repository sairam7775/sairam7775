import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { describeRoute } from "../describe";
import { copy } from "@/copy";
import { edges, networks, stations } from "../seed";
import * as nagano from "../seed/nagano";
import { fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { allPlaces } from "@/lib/places/seed";
import { owner } from "@/lib/engine/__fixtures__/kyoto";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => !["nagano.ts", "yudanaka.ts", "toyama.ts", "kamikochi.ts", "kiso-valley.ts", "narai.ts"].includes(n.file));
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));
const KAGAYAKI = "Hokuriku Shinkansen · Kagayaki (Tokyo–Nagano)";
const WEST = "Hokuriku Shinkansen (Nagano–Kanazawa)";
const SHINANO = "JR Chuo Line · Shinano";
const NORTH = "JR Shinonoi Line · Shinano (Matsumoto–Nagano)";
const BUS = "Zenkoji bus (Nagano station – Zenkoji Daimon)";
const edge = (a: string, b: string, line: string) => edges.find((e) => e.from === a && e.to === b && e.line === line);

describe("nagano.ts", () => {
  it("is registered, shares no station id, and Nagano station is the city's hub", () => {
    expect(networks.map((n) => n.file)).toContain("nagano.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(nagano.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(hubFor("nagano-city", g)).toBe("nagano");
    expect(stations.find((s) => s.id === "tokyo")!.lines).toContain(KAGAYAKI);
    expect(stations.find((s) => s.id === "kanazawa")!.lines).toContain(WEST);
    expect(stations.find((s) => s.id === "nagoya")!.lines).toContain(SHINANO);
    expect(stations.find((s) => s.id === "matsumoto")!.lines).toContain(NORTH);
  });

  it("Tokyo ↔ Nagano: the Kagayaki, ¥8,450 reserved, 80 minutes each way, 3 stops, 222.4 km", () => {
    for (const [a, b] of [["tokyo", "nagano"], ["nagano", "tokyo"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(a, b, KAGAYAKI)!.km], `${a} → ${b}`).toEqual([8450, 80, [KAGAYAKI], 3, 222.4]);
    }
  });

  it("Nagoya ↔ Nagano: one Shinano ticket, ¥7,000 unreserved, 179 minutes down and 181 up, 8 stops, 250.8 km", () => {
    for (const [a, b, min] of [["nagoya", "nagano", 179], ["nagano", "nagoya", 181]] as const) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(a, b, SHINANO)!.km], `${a} → ${b}`).toEqual([7000, min, [SHINANO], 8, 250.8]);
    }
  });

  it("Matsumoto ↔ Nagano: the Shinano, ¥2,430 unreserved, 54 minutes down and 51 up, 2 stops, 62.7 km", () => {
    for (const [a, b, min] of [["matsumoto", "nagano", 54], ["nagano", "matsumoto", 51]] as const) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(a, b, NORTH)!.km], `${a} → ${b}`).toEqual([2430, min, [NORTH], 2, 62.7]);
    }
  });

  it("the bus to Zenkoji Daimon: ¥190, 15 minutes, six stops on the way", () => {
    for (const [a, b] of [["nagano", "zenkoji-daimon"], ["zenkoji-daimon", "nagano"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops], `${a} → ${b}`).toEqual([190, 15, [BUS], 7]);
      expect(describeRoute(r).lines[0], `${a} → ${b}`).not.toContain(copy.plan.transit.nonstop);
    }
  });

  it("Tokyo goes by the Kagayaki; Kyoto by the Shinano, much cheaper and nearly as fast; Matsumoto by the Shinano", () => {
    for (const [a, b] of [["tokyo-city", "nagano-city"], ["nagano-city", "tokyo-city"]]) {
      expect(routeBetweenCities(a, b, g)!.legs.map((l) => l.line), `${a} → ${b}`).toContain(KAGAYAKI);
    }
    // By Tokyo and the Kagayaki (219 minutes) beats Nagoya and the Shinano
    // (38 + 5 + 179 = 222) by 3 minutes, at about ¥10,000 more, so Bento
    // goes the cheaper way (engine/cheaper.ts).
    const NOZOMI = "Tokaido Shinkansen · Nozomi";
    expect(fastestBetweenCities("kyoto-city", "nagano-city", g)!.legs.map((l) => l.line)).toEqual([NOZOMI, KAGAYAKI]);
    expect(routeBetweenCities("kyoto-city", "nagano-city", g)!.legs.map((l) => l.line)).toEqual([NOZOMI, SHINANO]);
    expect(routeBetweenCities("nagano-city", "kyoto-city", g)!.legs.map((l) => l.line)).toEqual([SHINANO, NOZOMI]);
    for (const [a, b] of [["matsumoto", "nagano-city"], ["nagano-city", "matsumoto"]]) {
      expect(routeBetweenCities(a, b, g)!.legs.map((l) => l.line), `${a} → ${b}`).toEqual([NORTH]);
    }
  });

  it("the Japan Rail Pass covers the trains, not the bus", () => {
    const trip = ["2027-03-01"];
    const rides: DatedRide[] = ridesOf(route(g, "tokyo", "zenkoji-daimon")!).concat(ridesOf(route(g, "nagano", "nagoya")!)).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    const wanted = RAIL_PASSES.filter((p) => p.id === "jr-pass-7");
    const covered = Object.fromEntries(checkPasses(rides, trip, "2026-12-15", wanted).map((r) => [r.pass.id, r.coveredJpy]));
    expect(covered).toEqual({ "jr-pass-7": 8450 + 7000 });
  });

  it("Kanazawa ↔ Nagano: straight there by the Hokuriku Shinkansen, not through Tokyo, and the Japan Rail Pass covers it", () => {
    for (const [a, b, x, y] of [["kanazawa", "nagano-city", "kanazawa", "nagano"], ["nagano-city", "kanazawa", "nagano", "kanazawa"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(x, y, WEST)!.km], `${a} → ${b}`).toEqual([9170, 87, [WEST], 7, 228.1]);
    }
    const rides: DatedRide[] = ridesOf(route(g, "nagano", "kanazawa")!).map((x) => ({ ...x, date: "2027-03-01", journey: 0 }));
    expect(checkPasses(rides, ["2027-03-01"], "2026-12-15", RAIL_PASSES.filter((p) => p.id === "jr-pass-7")).map((r) => r.coveredJpy)).toEqual([9170]);
  });

  it("Tokyo to Matsumoto by Nagano takes 2 h 16, and 2 h 19 back, as transit.md says", () => {
    expect([routeBetweenCities("tokyo-city", "matsumoto", g)!.minutes, routeBetweenCities("matsumoto", "tokyo-city", g)!.minutes]).toEqual([136, 139]);
  });

  it("changes only Matsumoto's journeys, to the Tokyo side and to Kanazawa's, which now go via Nagano, quicker", () => {
    const cities = MAINLAND.filter((id) => id !== "nagano-city" && id !== "yudanaka" && id !== "toyama-city" && id !== "kamikochi" && id !== "kiso-valley" && id !== "narai");
    const kanazawaSide = ["kanazawa", "shirakawa-go"];
    const changed: string[] = [];
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g)!;
      const then = fastestBetweenCities(a, b, old)!;
      const same = now.minutes === then.minutes && now.fareJpy === then.fareJpy && now.legs.map((l) => l.line).join() === then.legs.map((l) => l.line).join();
      if (same) continue;
      changed.push(`${a}>${b}`);
      expect([a, b], `${a} → ${b}`).toContain("matsumoto");
      expect(now.minutes, `${a} → ${b}`).toBeLessThan(then.minutes);
      // Kawagoe keeps the Azusa, but the Kagayaki's quicker way to Matsumoto
      // from Tokyo shrinks the 20 minutes' slack, so JR's through rapid
      // (one change, 225 minutes) gives way to Tobu to Ikebukuro (208).
      if (a === "kawagoe" || b === "kawagoe") {
        const legs = ["Tobu Tojo Line · Express", "JR Saikyo Line", "JR Chuo Line · Azusa"];
        expect([now.legs.map((l) => l.line), now.minutes], `${a} → ${b}`).toEqual([a === "kawagoe" ? legs : [...legs].reverse(), 208]);
        continue;
      }
      expect(now.legs.map((l) => l.line), `${a} → ${b}`).toEqual(expect.arrayContaining([kanazawaSide.some((c) => c === a || c === b) ? WEST : KAGAYAKI, NORTH]));
    }
    expect(changed).toContain("tokyo-city>matsumoto");
    expect(changed).toContain("matsumoto>tokyo-city");
    // 20 before Hokkaido; Hakodate, Sapporo, Otaru, Noboribetsu, Lake Toya,
    // Asahikawa, Biei and Furano reach Matsumoto through Tokyo too: sixteen
    // more, both ways.
    const hokkaido = ["hakodate", "sapporo", "otaru", "noboribetsu", "lake-toya", "asahikawa", "biei", "furano"];
    expect(changed.filter((x) => hokkaido.some((h) => x.split(">").includes(h))).sort()).toEqual(hokkaido.flatMap((h) => [`${h}>matsumoto`, `matsumoto>${h}`]).sort());
    // Kanazawa and Shirakawa-go went through Tokyo or Nagoya: four more.
    expect(changed.filter((x) => kanazawaSide.some((c) => x.split(">").includes(c))).sort()).toEqual(["kanazawa>matsumoto", "matsumoto>kanazawa", "matsumoto>shirakawa-go", "shirakawa-go>matsumoto"]);
    expect(changed.filter((x) => x.split(">").includes("kawagoe")).sort()).toEqual(["kawagoe>matsumoto", "matsumoto>kawagoe"]);
    // Kusatsu Onsen reaches Matsumoto through Tokyo as well (Takasaki has no
    // Hokuriku Shinkansen in the graph), so by the Kagayaki now: two more.
    expect(changed.filter((x) => x.split(">").includes("kusatsu-onsen")).sort()).toEqual(["kusatsu-onsen>matsumoto", "matsumoto>kusatsu-onsen"]);
    expect(changed).toHaveLength(44);
  }, WHOLE_NETWORK_MS);
});

describe("Nagano's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "nagano-city");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("ngn-zenkoji").cost, p("ngn-okaidan").cost]).toEqual([0, 800]);
    expect([p("ngn-okaidan").closes, p("ngn-okaidan").hoursVary, p("ngn-okaidan").closedYearly]).toEqual(["16:00", true, ["12-28", "12-31"]]);
    // The short days are published for the paid part only.
    expect([p("ngn-zenkoji").closes, p("ngn-zenkoji").hoursVary, p("ngn-zenkoji").closedYearly]).toEqual(["16:00", true, undefined]);
    expect([p("ngn-sanmon").cost, p("ngn-sanmon").opens, p("ngn-sanmon").closes, p("ngn-sanmon").closedYearly]).toEqual([800, "09:00", "16:00", ["12-31"]]);
    expect([p("ngn-kyozo").cost, p("ngn-kyozo").closes, p("ngn-kyozo").closedYearly]).toEqual([500, "16:00", ["12-31"]]);
    expect([p("ngn-daihongan").cost, p("ngn-daihongan").opens, p("ngn-daihongan").closes]).toEqual([0, "05:30", "16:00"]);
    expect([p("ngn-daikanjin").cost, p("ngn-daikanjin").opens, p("ngn-daikanjin").closes]).toEqual([500, "08:30", "14:30"]);
    expect([p("ngn-art-museum").cost, p("ngn-art-museum").closedWeekdays, p("ngn-art-museum").closedYearly]).toEqual([700, [3], ["12-28..01-03"]]);
  });

  it("plans none of Zenkoji's paid halls on 31 December, when they shut at 13:00; the free hall stays, and all of them the day before", () => {
    const anyone = { ...owner, excludes: [], mobility: [] };
    const on = (date: string, weekday: number) => ["ngn-zenkoji", "ngn-okaidan", "ngn-sanmon", "ngn-kyozo"].map((id) =>
      hardFilter(seedToPlaceInput(p(id), { tier: "outline", status: "verified" }), anyone, { date, weekday, bookedPlaceIds: new Set<string>(), usedPlaceIds: new Set<string>() })?.term ?? null);
    expect(on("2027-12-31", 5)).toEqual([null, "closed", "closed", "closed"]);
    expect(on("2027-12-30", 4)).toEqual([null, null, null, null]);
  });

  it("the art museum's shortest visit starts by its last entry, 30 minutes before closing", () => {
    const m = p("ngn-art-museum");
    const [h, min] = m.closes!.split(":").map(Number);
    expect(h * 60 + min - m.taste).toBeLessThanOrEqual(16 * 60 + 30);
  });

  it("the Sanmon's stairs keep it from travellers who can't manage steps; the sutra hall and the inner sanctuary from wheelchairs, not the main hall", () => {
    const ctx = { date: "2027-05-12", weekday: 3, bookedPlaceIds: new Set<string>(), usedPlaceIds: new Set<string>() };
    const anyone = { ...owner, excludes: [], mobility: [] };
    const sanmon = seedToPlaceInput(p("ngn-sanmon"), { tier: "outline", status: "verified" });
    expect(hardFilter(sanmon, anyone, ctx)).toBeNull();
    for (const need of ["limited_mobility", "wheelchair", "step_free"]) {
      expect(hardFilter(sanmon, { ...anyone, mobility: [need] }, ctx), need).toMatchObject({ term: "not_suitable" });
    }
    for (const id of ["ngn-kyozo", "ngn-okaidan"]) {
      expect(hardFilter(seedToPlaceInput(p(id), { tier: "outline", status: "verified" }), { ...anyone, mobility: ["wheelchair"] }, ctx), id).toMatchObject({ term: "not_suitable" });
    }
    const hall = seedToPlaceInput(p("ngn-zenkoji"), { tier: "outline", status: "verified" });
    expect(hardFilter(hall, { ...anyone, mobility: ["wheelchair"] }, ctx)).toBeNull();
  });
});
