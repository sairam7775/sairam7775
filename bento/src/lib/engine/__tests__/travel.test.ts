import { describe, expect, it } from "vitest";
import { bothWays, buildGraph } from "@/lib/transit/graph";
import type { Edge, Station } from "@/lib/transit/types";
import type { PlaceInput } from "../types";
import { copy } from "@/copy";
import { stations as seedStations, edges as seedEdges } from "@/lib/transit/seed";
import { placeSeeds } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { CASTLE_DETOUR, DIRECT_WALK_MAX_MIN, feetOf, MOBILITY_WALK_MAX_MIN, metresBetween, NO_STRAIGHT_WALK_STATIONS, travelFromGraph } from "../travel";

// Stations with no city: route() would open the fewer-changes window here.
const stations: Station[] = ["a", "b", "c", "d", "h"].map((id) => ({ id, name: id, lines: [], cityId: null }));
const ride = (from: string, to: string, line: string, minutes: number): Edge[] =>
  bothWays({ from, to, line, mode: "rail", operator: "test", km: 1, minutes });
// Fastest: three trains, 10 + 5 + 5 + 5 + 5 = 30 minutes. Direct: 45.
const edges = [...ride("a", "b", "X", 10), ...ride("b", "c", "Y", 5), ...ride("c", "d", "Z", 5), ...ride("a", "h", "D", 1), ...ride("h", "d", "D", 44)];
const place = (id: string, station: string) => ({ id, nearestStation: station, stationWalkMin: 0 }) as unknown as PlaceInput;

describe("travelFromGraph", () => {
  it("times a day by the fastest route, whatever city data the stations carry", () => {
    const leg = travelFromGraph(buildGraph(stations, edges))(place("p", "a"), place("q", "d"))!;
    expect(leg.minutes).toBe(30);
    expect(leg.lines).toHaveLength(3);
  });

  const at = (id: string, station: string, lat: number, lon: number, walk = 0) =>
    ({ id, nearestStation: station, stationWalkMin: walk, lat, lon }) as unknown as PlaceInput;
  /** A latitude `m` metres north of 35°. */
  const north = (m: number) => 35 + m / 111_195;

  it("walks straight between two places close together when that beats the train", () => {
    // 400 m apart by different stations: 400 × 1.3 at 80 m a minute is 7
    // minutes on foot, not 30 minutes of trains.
    const leg = travelFromGraph(buildGraph(stations, edges))(at("p", "a", 35, 135), at("q", "d", north(400), 135))!;
    expect(leg).toMatchObject({ mode: "walk", minutes: 7, fareJpy: 0, lines: [] });
  });

  it("never offers a walk longer than the cap in place of a train", () => {
    // 1,500 m is 25 minutes on foot, over the cap: the 30-minute train stands.
    expect(DIRECT_WALK_MAX_MIN).toBeLessThan(25);
    const leg = travelFromGraph(buildGraph(stations, edges))(at("p", "a", 35, 135), at("q", "d", north(1500), 135))!;
    expect(leg).toMatchObject({ minutes: 30 });
    expect(leg.lines).toHaveLength(3);
  });

  it("by one station, takes the shorter of via the station and straight across, however long", () => {
    const travel = travelFromGraph(buildGraph(stations, edges));
    // 15 minutes out each, 400 m apart: 7, not (15 + 15) × 0.8 = 24.
    expect(travel(at("p", "a", 35, 135, 15), at("q", "a", north(400), 135, 15))!.minutes).toBe(7);
    // 5 minutes out each, on opposite sides 2 km apart: via the station, 8.
    expect(travel(at("r", "a", 35, 135, 5), at("s", "a", north(2000), 135, 5))!.minutes).toBe(8);
    // 25 minutes out each, 2 km apart: straight across (33) beats via the
    // station (40), past the cap: it was a walk either way.
    expect(travel(at("t", "a", 35, 135, 25), at("u", "a", north(2000), 135, 25))!.minutes).toBe(33);
  });

  it("says a straight walk is an estimate, and a walk via the station as before", () => {
    const travel = travelFromGraph(buildGraph(stations, edges));
    expect(travel(at("p", "a", 35, 135), at("q", "d", north(400), 135))!.detail).toBe(copy.plan.transit.walkStraight(7));
    expect(travel(at("r", "a", 35, 135, 5), at("s", "a", north(2000), 135, 5))!.detail).toBe(copy.plan.transit.walkOnly(8));
  });

  it("never walks straight in place of a train to or from a steep place or a hike: hills are in the way", () => {
    const travel = travelFromGraph(buildGraph(stations, edges));
    const steep = { ...at("hill", "d", north(400), 135), physicalDemand: 0.5 } as PlaceInput;
    const hike = { ...at("trail", "d", north(400), 135), category: "hike" } as PlaceInput;
    for (const q of [steep, hike]) {
      expect(travel(at("p", "a", 35, 135), q)!.minutes, q.id).toBe(30);
      expect(travel(q, at("p", "a", 35, 135))!.minutes, q.id).toBe(30);
    }
    // By one station, a hike goes via the station only, (15 + 15) × 0.8; a
    // steep place keeps the shorter walk (the slope is on either walk).
    const hikeNear = { ...at("trail2", "a", north(400), 135, 15), category: "hike" } as PlaceInput;
    const steepNear = { ...at("hill2", "a", north(400), 135, 15), physicalDemand: 0.6 } as PlaceInput;
    expect(travel(at("v", "a", 35, 135, 15), hikeNear)!.minutes).toBe(24);
    expect(travel(at("v", "a", 35, 135, 15), steepNear)!.minutes).toBe(7);
  });

  it("never walks straight between stations that only a ride reaches, whatever the places' effort", () => {
    // Kurobedaira and Kurobeko are 0.8 km apart by the Kurobe Cable Car,
    // which runs underground. Two easy places 400 m apart at them (a
    // 7-minute straight walk by position) still go by the cable car.
    const real = travelFromGraph(buildGraph(seedStations, seedEdges));
    const base = { category: "viewpoint", physicalDemand: 0.1, stationWalkMin: 2, lon: 137.65 };
    const up = { ...base, id: "up", nearestStation: "kurobedaira", lat: 36.5671 } as unknown as PlaceInput;
    const down = { ...base, id: "down", nearestStation: "kurobeko", lat: 36.5671 + 400 / 111_195 } as unknown as PlaceInput;
    for (const [a, b] of [[up, down], [down, up]]) {
      const leg = real(a, b)!;
      expect(leg.mode, `${a.id} → ${b.id}`).not.toBe("walk");
      expect(leg.lines.join(" "), `${a.id} → ${b.id}`).toContain("Kurobe Cable Car");
    }
    // From a station a road reaches, too: places at Tateyama Station and
    // Bijodaira are 1.2 km apart, a 20-minute walk by position, up a cliff
    // the Tateyama Cable Car climbs; 10 minutes from each station, the cable
    // car is the slower way (27), and still the only one.
    const valley = { ...base, id: "valley", nearestStation: "tateyama-station", stationWalkMin: 10, lat: 36.5834, lon: 137.4455 } as unknown as PlaceInput;
    const above = { ...base, id: "above", nearestStation: "bijodaira", stationWalkMin: 10, lat: 36.5833, lon: 137.4586 } as unknown as PlaceInput;
    for (const [a, b] of [[valley, above], [above, valley]]) expect(real(a, b)!.lines.join(" "), `${a.id} → ${b.id}`).toContain("Tateyama Cable Car");
    // By one such station the places keep the shorter walk, as anywhere.
    const beside = { ...up, id: "beside", lat: 36.5671 + 400 / 111_195, stationWalkMin: 15 } as PlaceInput;
    expect(real({ ...up, stationWalkMin: 15 } as PlaceInput, beside)).toMatchObject({ mode: "walk", minutes: 7 });
  });

  it("never walks straight between a listed station's place and a place with no station: no route is known, so no walk is invented", () => {
    // A place with no station 400 m from Kurobedaira's terrace would be a
    // 7-minute walk by position. Nothing says a path joins them, so the hop
    // has no time and the planner uses its flat estimate, and says so.
    const real = travelFromGraph(buildGraph(seedStations, seedEdges));
    const terrace = { id: "terrace", category: "viewpoint", physicalDemand: 0.1, nearestStation: "kurobedaira", stationWalkMin: 2, lat: 36.5671, lon: 137.6501 } as unknown as PlaceInput;
    const nearby = { ...terrace, id: "nearby", nearestStation: null, stationWalkMin: null, lat: 36.5671 + 400 / 111_195 } as unknown as PlaceInput;
    expect(real(terrace, nearby)).toBeNull();
    expect(real(nearby, terrace)).toBeNull();
  });

  it("walks straight only to a listed station's foot in the valley, never up to another listed station", () => {
    const graph = buildGraph(seedStations, seedEdges);
    // The stations one ride from a listed station that aren't listed
    // themselves, both ways: each is a station a walk on the flat reaches.
    // A new one here needs that check before it's added.
    for (const up of [true, false]) {
      const feet = Object.fromEntries([...NO_STRAIGHT_WALK_STATIONS].map((s) => [s, feetOf(graph, s, up).map((f) => f.id).sort()]).filter(([, f]) => f.length));
      expect(feet, up ? "up" : "down").toEqual({ bijodaira: ["tateyama-station"], "kurobe-dam": ["ogizawa"], "hakodateyama-sancho": ["hakodateyama-sanroku"] });
    }
    // A place 400 m from Tateyama Station, filed at another station, walks
    // there (an estimate) and takes the cable car up to Bijodaira: never a
    // straight walk up, never a shortcut to a station above.
    const travel = travelFromGraph(graph);
    const base = { category: "viewpoint", physicalDemand: 0.1, stationWalkMin: 2 };
    const valley = { ...base, id: "valley", nearestStation: "dentetsu-toyama", stationWalkMin: 30, lat: 36.5834 + 400 / 111_195, lon: 137.4455 } as unknown as PlaceInput;
    const above = { ...base, id: "above", nearestStation: "bijodaira", lat: 36.5833, lon: 137.4586 } as unknown as PlaceInput;
    for (const [a, b] of [[valley, above], [above, valley]]) {
      const leg = travel(a, b)!;
      expect(leg.lines, `${a.id} → ${b.id}`).toHaveLength(1);
      expect(leg.lines[0], `${a.id} → ${b.id}`).toContain("Tateyama Cable Car");
      expect(leg.detail, `${a.id} → ${b.id}`).toContain("about 7 min");
    }
    // Places at two listed stations never take it: the way is the graph's.
    const terrace = { ...base, id: "terrace", nearestStation: "kurobedaira", lat: 36.5671, lon: 137.6501 } as unknown as PlaceInput;
    const dam = { ...base, id: "dam", nearestStation: "kurobe-dam", lat: 36.5667, lon: 137.6636 } as unknown as PlaceInput;
    expect(travel(terrace, dam)!.detail).not.toContain("about");
    expect(travel(terrace, dam)!.lines.join(" ")).toContain("Kurobe Cable Car");
  });

  it("never takes a listed station for a foot, nor lets a place at a listed station walk to one", () => {
    // A made-up mountain on real listed ids: Murodo and Daikanbo (listed)
    // joined by a slow ride, and a foot station below Daikanbo, 400 m from a
    // place at Murodo by position.
    const st: Station[] = [
      { id: "murodo", name: "Murodo", lines: [], cityId: null, lat: 35, lon: 135 },
      { id: "daikanbo", name: "Daikanbo", lines: [], cityId: null, lat: 35.01, lon: 135 },
      { id: "foot", name: "Foot", lines: [], cityId: null, lat: north(400), lon: 135 },
    ];
    const ed = [...ride("murodo", "daikanbo", "Slow", 60), ...ride("foot", "daikanbo", "Lift", 5)];
    const graph = buildGraph(st, ed);
    // Daikanbo's feet, both ways: the foot, never Murodo, which is listed.
    for (const up of [true, false]) expect(feetOf(graph, "daikanbo", up).map((s) => s.id), String(up)).toEqual(["foot"]);
    // A place at Murodo keeps the graph's way (60 minutes and the walks),
    // never a straight walk down to the foot and the lift (about 17).
    const p = { id: "p", nearestStation: "murodo", stationWalkMin: 1, lat: 35, lon: 135 } as unknown as PlaceInput;
    const q = { id: "q", nearestStation: "daikanbo", stationWalkMin: 1, lat: 35.01, lon: 135 } as unknown as PlaceInput;
    const travel = travelFromGraph(graph);
    for (const [a, b] of [[p, q], [q, p]]) {
      expect(travel(a, b)!.lines.join(" "), `${a.id} → ${b.id}`).toContain("Slow");
      expect(travel(a, b)!.detail, `${a.id} → ${b.id}`).not.toContain("about");
    }
  });

  it("names only real stations as reached by rides alone, so a renamed one can't drop out quietly", () => {
    const ids = new Set(seedStations.map((s) => s.id));
    expect(NO_STRAIGHT_WALK_STATIONS.size).toBeGreaterThan(0);
    for (const id of NO_STRAIGHT_WALK_STATIONS) expect(ids.has(id), id).toBe(true);
  });

  it("walks to and from a castle the long way round its moat", () => {
    // 400 m × 1.8 at 80 m a minute is 9 minutes, not 400 × 1.3's 7.
    expect(CASTLE_DETOUR).toBe(1.8);
    const travel = travelFromGraph(buildGraph(stations, edges));
    const keep = { ...at("keep", "d", north(400), 135), category: "castle" } as PlaceInput;
    expect(travel(at("p", "a", 35, 135), keep)).toMatchObject({ mode: "walk", minutes: 9 });
    expect(travel(keep, at("p", "a", 35, 135))).toMatchObject({ mode: "walk", minutes: 9 });
    const keepNear = { ...at("keep2", "a", north(400), 135, 15), category: "castle" } as PlaceInput;
    expect(travel(at("v", "a", 35, 135, 15), keepNear)!.minutes).toBe(9);
  });

  it("gives the real castles' neighbours a walk round the moat, not a train", () => {
    const real = travelFromGraph(buildGraph(seedStations, seedEdges));
    const seed = new Map(placeSeeds.flatMap((s) => s.places).map((p) => [p.id, seedToPlaceInput(p)]));
    // Each pair with the time it had while castles were never walked to.
    const pairs: [string, string, number][] = [
      ["osk-osaka-castle", "osk-museum-of-history", 39],
      ["hmj-castle", "hmj-kokoen", 24],
      ["hir-castle", "hir-gokoku-shrine", 19],
      ["osk-osaka-castle", "osk-castle-park", 16],
      ["hir-castle", "hir-shukkeien", 27],
    ];
    for (const [a, b, before] of pairs) {
      const p = seed.get(a)!;
      const q = seed.get(b)!;
      const roundTheMoat = Math.max(3, Math.ceil((metresBetween(p, q)! * CASTLE_DETOUR) / 80));
      for (const leg of [real(p, q)!, real(q, p)!]) {
        expect(leg, `${a} ↔ ${b}`).toMatchObject({ mode: "walk", minutes: roundTheMoat, detail: copy.plan.transit.walkStraight(roundTheMoat) });
        expect(leg.minutes, `${a} ↔ ${b}`).toBeLessThan(before);
      }
    }
  });

  it("lets a steep place with no station walk straight, since it has nothing else", () => {
    // Its only other time is the flat 45-minute guess, and the slope is
    // there whichever way you arrive. A hike still never does.
    const travel = travelFromGraph(buildGraph(stations, edges));
    const hill = { id: "hill3", nearestStation: null, stationWalkMin: null, lat: north(400), lon: 135, physicalDemand: 0.6 } as unknown as PlaceInput;
    expect(travel(at("p", "a", 35, 135), hill)).toMatchObject({ mode: "walk", minutes: 7 });
    const trail = { ...hill, id: "trail3", category: "hike" } as PlaceInput;
    expect(travel(at("p", "a", 35, 135), trail)).toBeNull();
    // A hard mobility need keeps its five minutes.
    expect(travelFromGraph(buildGraph(stations, edges), { mobility: ["wheelchair"] })(at("p", "a", 35, 135), hill)).toBeNull();
  });

  it("for a hard mobility need, walks straight only a few minutes", () => {
    expect(MOBILITY_WALK_MAX_MIN).toBe(5);
    const graph = buildGraph(stations, edges);
    for (const need of ["wheelchair", "limited_mobility", "step_free"]) {
      const travel = travelFromGraph(graph, { mobility: [need] });
      // 400 m (7 min) is past the cap: the train, as before.
      expect(travel(at("p", "a", 35, 135), at("q", "d", north(400), 135))!.minutes, need).toBe(30);
      // 200 m is 4 minutes: still the walk.
      expect(travel(at("p", "a", 35, 135), at("w", "d", north(200), 135))!.minutes, need).toBe(4);
    }
    // A soft preference ("fewer stairs" and the like) doesn't change it.
    expect(travelFromGraph(graph, { mobility: ["avoid_stairs"] })(at("p", "a", 35, 135), at("q", "d", north(400), 135))!.minutes).toBe(7);
  });
});
