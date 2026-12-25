import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as abf from "../seed/asahikawa-furano";
import { CITY_HUBS, fastestBetweenCities, hubFor } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "asahikawa-furano.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));
const NEW = ["asahikawa", "biei", "furano"];

describe("asahikawa-furano.ts", () => {
  it("is registered, and each city's hub is its JR station", () => {
    expect(networks.map((n) => n.file)).toContain("asahikawa-furano.ts");
    for (const c of NEW) expect([CITY_HUBS[c], hubFor(c, g)], c).toEqual([c, c]);
    expect(abf.stations.every((s) => s.cityId == null || NEW.includes(s.cityId))).toBe(true);
  });

  it("every train pair is one ride at its published fare, each way at its own time", () => {
    // Ekitan route pages for 22 Dec 2026 (src-abf/routes), the larger time
    // of the daytime runs read in each direction.
    for (const [a, b, fare, there, back] of [
      ["sapporo", "asahikawa", 5440, 85, 85],
      ["sapporo", "takikawa", 3700, 52, 53],
      ["takikawa", "furano", 1380, 59, 59],
      ["asahikawa", "biei", 680, 34, 34],
      ["biei", "furano", 800, 44, 37],
      ["asahikawa", "furano", 1380, 80, 77],
      ["asahikawa", "naka-furano", 1380, 68, 66],
      ["biei", "naka-furano", 680, 32, 26],
      ["naka-furano", "furano", 320, 11, 10],
      // Bibaushi, for Shikisai-no-oka (Ekitan, 25 Dec 2026).
      ["asahikawa", "bibaushi", 800, 43, 43],
      ["biei", "bibaushi", 320, 7, 7],
      ["bibaushi", "furano", 680, 30, 28],
      // Worked out from the kilometres, not read.
      ["bibaushi", "naka-furano", 470, 21, 21],
    ] as const) {
      for (const [x, y, min] of [[a, b, there], [b, a, back]] as const) {
        const r = route(g, x, y)!;
        expect([r.legs.length, r.transfers, r.fareJpy, r.fareKind, r.legs[0].minutes], `${x} → ${y}`).toEqual([1, 0, fare, "exact", min]);
      }
    }
  });

  it("takes the published through fares, and Sapporo – Biei as two tickets, cheaper than JR's through ticket", () => {
    for (const [a, b, fare] of [
      ["sapporo", "furano", 4760],          // Kamui or Lilac to Takikawa, then the Nemuro Line local
      ["new-chitose-airport", "asahikawa", 6340],
      ["sapporo", "biei", 5440 + 680],      // JR's through ticket is ¥6,320
    ] as const) {
      for (const [x, y] of [[a, b], [b, a]]) expect(route(g, x, y, { avoidModes: new Set(["flight"] as const) })!.fareJpy, `${x} → ${y}`).toBe(fare);
    }
    expect(route(g, "sapporo", "furano")!.legs.map((l) => l.to.id)).toEqual(["takikawa", "furano"]);
    // By Asahikawa instead: the Furano Line ride keeps its own exact fare.
    const noTakikawa = buildGraph(stations, edges.filter((x) => x.line !== "JR Limited Express Lilac or Kamui (Sapporo–Takikawa)"));
    for (const [x, y, legs] of [["sapporo", "furano", ["asahikawa", "furano"]], ["furano", "sapporo", ["asahikawa", "sapporo"]]] as const) {
      const r = route(noTakikawa, x, y)!;
      expect([r.legs.map((l) => l.to.id), r.fareJpy], `${x} → ${y}`).toEqual([legs, 5440 + 1380]);
    }
  });

  it("the buses to the sights: the zoo, the Blue Pond and Shirogane Onsen, and Shin Furano Prince", () => {
    for (const [a, b, fare, there, back] of [
      ["asahikawa", "asahiyama-zoo-bus", 670, 40, 40],
      ["biei", "shirogane-blue-pond-bus", 800, 22, 25],
      ["furano", "shin-furano-prince-bus", 260, 17, 20],
      ["biei", "shirogane-onsen-bus", 900, 26, 28],
    ] as const) {
      for (const [x, y, min] of [[a, b, there], [b, a, back]] as const) {
        const r = route(g, x, y)!;
        expect([r.legs.map((l) => l.mode), r.fareJpy, r.minutes], `${x} → ${y}`).toEqual([["bus"], fare, min]);
      }
    }
    expect(route(g, "biei", "shirogane-onsen-bus")!.legs.length).toBe(1);
  });

  it("changes no journey between existing stations or other cities", () => {
    const ids = ["sapporo", "minami-chitose", "new-chitose-airport", "otaru", "hakodate", "noboribetsu", "toya", "tokyo"];
    const legs = (r: ReturnType<typeof route>) => r?.legs.map((l) => [l.from.id, l.to.id, l.line, l.minutes]);
    for (const a of ids) for (const b of ids) {
      if (a === b) continue;
      const now = route(g, a, b);
      const then = route(old, a, b);
      expect([now?.minutes, now?.fareJpy, legs(now)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, legs(then)]);
    }
    const cities = Object.keys(CITY_HUBS).filter((id) => !NEW.includes(id));
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Asahikawa's, Biei's and Furano's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const traveller = { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1];
  const closedOn = (id: string, date: string) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }), traveller, {
    date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set(),
  } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("has its first drafts, each at a seeded station of its own network", () => {
    const ids = new Set(abf.stations.map((s) => s.id));
    // All but the Cheese Factory: its three buses a day leave no visit.
    for (const [c, n] of [["asahikawa", 4], ["biei", 4], ["furano", 4]] as const) {
      const mine = allPlaces.filter((x) => x.city === c);
      expect(mine.length, c).toBeGreaterThanOrEqual(n);
      for (const x of mine) if (x.id !== "fur-cheese-factory") expect(ids.has(x.station!), x.id).toBe(true);
    }
  });

  it("keeps the facts read from the operators' pages", () => {
    expect([p("ash-asahiyama-zoo").cost, p("ash-asahiyama-zoo").opens, p("ash-asahiyama-zoo").closes, p("ash-asahiyama-zoo").hoursVary]).toEqual([1000, "10:30", "15:30", true]);
    expect([p("ash-city-museum").cost, p("ash-city-museum").closedWeekdays, p("ash-city-museum").closedYearly]).toEqual([440, [1], ["12-30..01-04"]]);
    expect(p("ash-city-museum").tip).toMatch(/16:30/);
    expect([p("fur-marche").opens, p("fur-marche").closes, p("fur-marche").walk]).toEqual(["10:00", "18:00", 7]);
    expect([p("fur-farm-tomita").opens, p("fur-farm-tomita").closes, p("fur-farm-tomita").station, p("fur-farm-tomita").walk]).toEqual(["10:00", "16:00", "naka-furano", 25]);
    expect([p("fur-ningle-terrace").opens, p("fur-ningle-terrace").closes, p("fur-ningle-terrace").hoursVary]).toEqual(["12:00", "19:45", true]);
    expect(p("bie-blue-pond").tip).toMatch(/18:05[^.]*regular|regular[^.]*18:05/);
    expect(p("bie-blue-pond").tip).toMatch(/31 December/);
    expect(p("bie-blue-pond").tip).toMatch(/Snow hides the blue/);
    expect(p("bie-blue-pond").tip).toMatch(/22 October 2026 to 21 April 2027/);
    expect(p("bie-blue-pond").tip).toMatch(/2 January[^.]*16:35/);
    expect(p("fur-ningle-terrace").tip).toMatch(/shuttle[^.]*31 December to 2 January/);
    expect(p("fur-ningle-terrace").tip).toMatch(/15:55/);
    expect(p("fur-ningle-terrace").window ?? []).toEqual([]);
  });

  it("the planner leaves a place out on its published closing days", () => {
    expect([closedOn("ash-asahiyama-zoo", "2026-12-30"), closedOn("ash-asahiyama-zoo", "2027-01-01"), closedOn("ash-asahiyama-zoo", "2027-01-02")]).toEqual([true, true, false]);
    expect(["2027-04-07", "2027-04-08", "2027-04-28", "2027-04-29", "2027-11-03", "2027-11-04", "2027-11-10", "2027-11-11"].map((d) => closedOn("ash-asahiyama-zoo", d))).toEqual([false, true, true, false, false, true, true, false]);
    expect([closedOn("fur-marche", "2026-12-31"), closedOn("fur-marche", "2027-01-02")]).toEqual([true, false]);
    expect([closedOn("ash-city-museum", "2027-01-04"), closedOn("ash-city-museum", "2027-01-05")]).toEqual([true, false]);
  });

  // The four spots left over from 23 December (the review's src-hkd2/).
  const at = p;
  const closed = closedOn;

  it("gets to Otokoyama and the Ramen Village by Dohoku's buses", () => {
    const o = route(g, "asahikawa", "nagayama-2jo6-bus")!, oBack = route(g, "nagayama-2jo6-bus", "asahikawa")!;
    expect([o.fareJpy, o.legs[0].minutes, oBack.legs[0].minutes, o.legs.length]).toEqual([330, 26, 34, 1]);
    const r = route(g, "asahikawa", "nagayama-6jo4-bus")!;
    expect([r.fareJpy, r.legs.map((l) => l.to.id)]).toEqual([330, ["ichijo-8-bus", "nagayama-6jo4-bus"]]);
    const back = edges.find((x) => x.from === "nagayama-6jo4-bus")!;
    expect(back.note).toMatch(/1-jo 7/);
  });

  it("splits no Furano Line journey at Bibaushi", () => {
    for (const [a, b] of [["biei", "furano"], ["asahikawa", "furano"], ["asahikawa", "biei"], ["asahikawa", "naka-furano"], ["biei", "naka-furano"]]) for (const [x, y] of [[a, b], [b, a]]) {
      expect(route(g, x, y)!.legs.map((l) => l.to.id), `${x} → ${y}`).toEqual([y]);
    }
  });

  it("keeps the facts read for the four leftover spots", () => {
    const facts = (id: string) => { const x = at(id); return [x.station, x.walk, x.opens, x.closes, x.cost]; };
    expect(facts("ash-otokoyama")).toEqual(["nagayama-2jo6-bus", 2, "09:00", "17:00", 0]);
    expect(at("ash-otokoyama").tip).toMatch(/tastings cost extra/);
    expect(at("ash-otokoyama").datedHours).toEqual([{ date: "2027-02-14", opens: "10:00", closes: "15:00" }]);
    expect(facts("ash-ramen-village")).toEqual(["nagayama-6jo4-bus", 13, "11:00", "20:00", 0]);
    expect(facts("bie-shikisai")).toEqual(["bibaushi", 39, "09:10", "16:30", 800]);
    expect(at("bie-shikisai").tip).toMatch(/July to September, and free otherwise/);
    expect(at("bie-shikisai").tip).toMatch(/November has neither/);
    // Three buses a day, at times that leave no visit.
    expect(facts("fur-cheese-factory")).toEqual([null, null, "09:00", "16:00", 0]);
    expect(at("fur-cheese-factory").tip).toMatch(/taxi/);
  });

  it("shuts the four on the days their own pages name", () => {
    for (const d of ["2026-12-31", "2027-01-01", "2027-01-03"]) for (const id of ["ash-otokoyama", "fur-cheese-factory"]) expect(closed(id, d), `${id} ${d}`).toBe(true);
    for (const id of ["ash-otokoyama", "fur-cheese-factory"]) expect(closed(id, "2027-01-05"), id).toBe(false);
    for (const [d, want] of [["2026-12-31", true], ["2027-01-01", true], ["2027-01-02", false]] as const) expect(closed("bie-shikisai", d), d).toBe(want);
    for (const [d, want] of [["2027-01-04", true], ["2027-01-11", true], ["2027-02-22", true], ["2027-03-01", false], ["2027-02-23", false]] as const) expect(closed("fur-cheese-factory", d), d).toBe(want);
  });
});
