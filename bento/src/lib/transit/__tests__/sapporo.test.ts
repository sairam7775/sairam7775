import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as sapporo from "../seed/sapporo";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { bandFare } from "../fares";
import { allPlaces } from "@/lib/places/seed";
import { closedYearlyOn } from "@/lib/engine/closures";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => !["sapporo.ts", "otaru.ts", "noboribetsu.ts", "lake-toya.ts", "asahikawa-furano.ts", "okinawa-flights.ts"].includes(n.file));
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));
const HAYABUSA_TOKYO = "Hokkaido Shinkansen · Hayabusa (Tokyo–Shin-Hakodate-Hokuto)";
const HAYABUSA_SENDAI = "Hokkaido Shinkansen · Hayabusa (Sendai–Shin-Hakodate-Hokuto)";
const HAYABUSA_AOMORI = "Hokkaido Shinkansen · Hayabusa (Shin-Aomori–Shin-Hakodate-Hokuto)";
const HOKUTO_HAKODATE = "JR Limited Express Hokuto (Hakodate–Sapporo)";
const HOKUTO_SHH = "JR Limited Express Hokuto (Shin-Hakodate-Hokuto–Sapporo)";
const AIRPORT = "JR Rapid Airport";
const AIRPORT_MC = "JR Rapid Airport (New Chitose–Minami-Chitose)";
const HOKUTO_MC_HAKODATE = "JR Limited Express Hokuto (Minami-Chitose–Hakodate)";
const HOKUTO_MC_SHH = "JR Limited Express Hokuto (Minami-Chitose–Shin-Hakodate-Hokuto)";
const NAMBOKU = "Sapporo Subway · Namboku Line";
const TOZAI = "Sapporo Subway · Tozai Line";
const TOHO = "Sapporo Subway · Toho Line";
const TRAM = "Sapporo Streetcar (loop)";
const MOIWA = "Mount Moiwa Ropeway and Mini Cable Car";
const edge = (a: string, b: string, line: string) => edges.find((e) => e.from === a && e.to === b && e.line === line);
const ground = { avoidModes: new Set(["flight"] as const) };

describe("sapporo.ts", () => {
  it("is registered, shares no station id, and JR Sapporo is the city's hub", () => {
    expect(networks.map((n) => n.file)).toContain("sapporo.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(sapporo.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(sapporo.stations.every((s) => s.cityId === "sapporo")).toBe(true);
    expect(CITY_HUBS.sapporo).toBe("sapporo");
    expect(hubFor("sapporo", g)).toBe("sapporo");
  });

  it("the Hokuto from Hakodate and from Shin-Hakodate-Hokuto: its own line each, ¥9,770, minutes and stops", () => {
    for (const [a, line, minutes, stops, km] of [
      ["hakodate", HOKUTO_HAKODATE, 239, 15, 318.7],
      ["shin-hakodate-hokuto", HOKUTO_SHH, 223, 13, 300.8],
    ] as const) {
      for (const [x, y] of [[a, "sapporo"], ["sapporo", a]]) {
        const r = route(g, x, y)!;
        expect([r.fareJpy, r.fareKind, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(x, y, line)!.km], `${x} → ${y}`)
          .toEqual([9770, "exact", minutes, [line], stops, km]);
      }
    }
  });

  it("the Hayabusa and the Hokuto take JR's through fare, both ways, each keeping its own fare", () => {
    // Ekitan, read 18 December 2026: Tokyo ¥30,120, Sendai ¥24,860,
    // Shin-Aomori ¥16,280, the same both ways.
    for (const [from, line, own, total] of [
      ["tokyo", HAYABUSA_TOKYO, 24200, 30120],
      ["sendai", HAYABUSA_SENDAI, 18500, 24860],
      ["shin-aomori", HAYABUSA_AOMORI, 8050, 16280],
    ] as const) {
      for (const [a, b] of [[from, "sapporo"], ["sapporo", from]]) {
        const r = route(g, a, b, ground)!;
        const rides = r.legs.flatMap((l) => l.rides);
        expect(rides.map((x) => [x.line, x.fareJpy]), `${a} → ${b}`).toEqual(a === from ? [[line, own], [HOKUTO_SHH, 9770]] : [[HOKUTO_SHH, 9770], [line, own]]);
        expect([r.fareJpy, r.fareKind, r.twoTrainFares?.[0].totalJpy], `${a} → ${b}`).toEqual([total, "exact", total]);
      }
    }
  });

  it("the Japan Rail Pass covers the whole train journey from Tokyo at the through fare", () => {
    const trip = ["2027-03-01"];
    const wanted = RAIL_PASSES.filter((p) => p.id === "jr-pass-7");
    const train: DatedRide[] = ridesOf(route(g, "tokyo", "sapporo", ground)!).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    expect(Object.fromEntries(checkPasses(train, trip, "2026-12-14", wanted).map((r) => [r.pass.id, r.coveredJpy]))).toEqual({ "jr-pass-7": 30120 });
  });

  it("New Chitose to Hakodate changes at Minami-Chitose at JR's through fare, never back through Sapporo", () => {
    // Ekitan, read 18 December 2026: the airport train ¥230, 2.6 km, 3
    // minutes; the Hokuto from Minami-Chitose ¥8,890 to Hakodate (274.7 km,
    // 3 h 01 and 3 h 16) and ¥8,560 to Shin-Hakodate-Hokuto (256.8 km,
    // 2 h 47 and 2 h 57); together ¥8,910 and ¥8,580, both ways.
    for (const [to, line, own, minutes, total] of [
      ["hakodate", HOKUTO_MC_HAKODATE, 8890, 196, 8910],
      ["shin-hakodate-hokuto", HOKUTO_MC_SHH, 8560, 177, 8580],
    ] as const) {
      for (const [a, b] of [["new-chitose-airport", to], [to, "new-chitose-airport"]]) {
        const r = route(g, a, b)!;
        const rides = r.legs.flatMap((l) => l.rides).map((x) => [x.line, x.fareJpy]);
        expect(rides, `${a} → ${b}`).toEqual(a === to ? [[line, own], [AIRPORT_MC, 230]] : [[AIRPORT_MC, 230], [line, own]]);
        expect([r.fareJpy, r.fareKind, r.minutes, r.twoTrainFares?.[0].totalJpy], `${a} → ${b}`).toEqual([total, "exact", 3 + 5 + minutes, total]);
      }
    }
  });

  it("every Hokuto ride says all its seats are reserved", () => {
    for (const x of edges.filter((e) => e.line.startsWith("JR Limited Express Hokuto"))) {
      expect(x.note, x.line).toContain("All seats reserved");
      expect(x.note, x.line).not.toMatch(/unreserved/i);
    }
  });

  it("the Rapid Airport to New Chitose: ¥1,230, 39 minutes, six stops, both ways", () => {
    for (const [a, b] of [["sapporo", "new-chitose-airport"], ["new-chitose-airport", "sapporo"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.fareKind, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(a, b, AIRPORT)!.km], `${a} → ${b}`)
        .toEqual([1230, "exact", 39, [AIRPORT], 6, 46.6]);
    }
  });

  it("the flights carry a typical fare and its note, with the scheduled times", () => {
    for (const [a, b, minutes, fare] of [
      ["haneda-t1-t2", "new-chitose-airport", 100, 12000],
      ["new-chitose-airport", "haneda-t1-t2", 110, 12000],
      ["fukuoka-airport", "new-chitose-airport", 140, 14000],
      ["new-chitose-airport", "fukuoka-airport", 180, 14000],
    ] as const) {
      const f = edges.find((e) => e.from === a && e.to === b && e.mode === "flight")!;
      expect([f.operator, f.fareJpy, f.minutes], `${a} → ${b}`).toEqual(["air", fare, minutes]);
      expect(f.note).toContain("typical fare");
    }
  });

  it("Tokyo → Sapporo flies by default, and the train stays a route Bento can give", () => {
    const fly = routeBetweenCities("tokyo-city", "sapporo", g)!;
    expect(fly.legs.map((l) => l.line)).toEqual(expect.arrayContaining(["Flight · Haneda–New Chitose", AIRPORT]));
    expect(fly.fareKind).toBe("estimate");
    // Tokyo's hub to Haneda by JR and the Keikyu, the flight, the airport
    // train: in that order, and 80 airport minutes on the flight alone.
    expect(fly.legs.map((l) => [l.line, l.from.id, l.to.id, l.airportMinutes ?? 0])).toEqual([
      ["JR Tokaido Line", "tokyo", "shinagawa", 0],
      ["Keikyu Airport Line · Limited Express", "shinagawa", "haneda-t1-t2", 0],
      ["Flight · Haneda–New Chitose", "haneda-t1-t2", "new-chitose-airport", 80],
      [AIRPORT, "new-chitose-airport", "sapporo", 0],
    ]);
    // 7 + 15 + 100 + 39 minutes riding, 80 at the airports, 5 to change.
    expect(fly.minutes).toBe(7 + 15 + 100 + 39 + 80 + 5);
    const train = route(g, CITY_HUBS["tokyo-city"], "sapporo", ground)!;
    expect(train.legs.map((l) => l.line)).toEqual(expect.arrayContaining([HAYABUSA_TOKYO, HOKUTO_SHH]));
    expect(fly.minutes).toBeLessThan(train.minutes);
    expect(routeBetweenCities("sapporo", "tokyo-city", g)!.legs.map((l) => l.line)).toContain("Flight · New Chitose–Haneda");
  });

  it("Hakodate → Sapporo is the Hokuto, straight through", () => {
    expect(routeBetweenCities("hakodate", "sapporo", g)!.legs.map((l) => l.line)).toEqual([HOKUTO_HAKODATE]);
  });

  it("the subway is priced by distance from the city's table, never as hops added together", () => {
    expect([3, 3.1, 7, 7.1, 11, 11.1, 15, 15.1, 19, 19.1, 21, 21.1].map((km) => bandFare("sapporo-subway", km)))
      .toEqual([210, 250, 250, 290, 290, 330, 330, 360, 360, 380, 380, null]);
    for (const [a, b, fare, lines, km] of [
      ["sapporo-namboku", "susukino", 210, [NAMBOKU], 1.2],
      ["odori", "bus-center-mae", 210, [TOZAI], 0.8],
      ["maruyama-koen", "odori", 210, [TOZAI], 2.8],
      ["miyanosawa", "odori", 290, [TOZAI], 8.5],
      // Through Odori onto the Toho Line: one journey, 8.5 + 2.8 km.
      ["miyanosawa", "higashi-kuyakusho-mae", 330, [TOZAI, TOHO], 11.3],
      ["susukino", "higashi-kuyakusho-mae", 250, [NAMBOKU, TOHO], 3.4],
    ] as const) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.fareKind, r.legs.filter((l) => l.mode !== "walk").map((l) => l.line), new Set(r.legs.flatMap((l) => l.rides).map((x) => x.fareRun)).size], `${a} → ${b}`)
        .toEqual([fare, "estimate", lines, 1]);
      // The km between the two stations on the city's lines take that band.
      expect(bandFare("sapporo-subway", km), `${a} → ${b}`).toBe(fare);
    }
  });

  it("the walk between the two Sapporo platforms keeps a ride on as one journey", () => {
    // Without the Toho Line at Odori, Susukino → Higashi-kuyakusho-mae must
    // ride to Sapporo, walk across and ride on: 1.2 + 2.2 km, one fare.
    const noOdoriToho = edges.filter((e) => !(e.line === TOHO && (e.from === "odori" || e.to === "odori")));
    const r = route(buildGraph(stations, noOdoriToho), "susukino", "higashi-kuyakusho-mae")!;
    expect(r.legs.map((l) => l.line)).toEqual([NAMBOKU, "walk", TOHO]);
    expect([r.fareJpy, new Set(r.legs.flatMap((l) => l.rides).map((x) => x.fareRun)).size]).toEqual([250, 1]);
  });

  it("every pair of seeded subway stations costs the city's published fare for its zone", () => {
    // The city's station-pair zone table (地下鉄区数表, city.sapporo.jp/
    // documents/23572/kusuuhyuo20191001.pdf) and its adult fares (st/s109/
    // 23572.html), read 18 December 2026. "2m" is the ②, the 5 km zone.
    const FARE = { 1: 210, "2m": 250, 2: 250, 3: 290, 4: 330, 5: 360, 6: 380 } as const;
    const ZONES: [string, string, keyof typeof FARE][] = [
      ["sapporo-namboku", "odori", 1], ["sapporo-namboku", "susukino", 1], ["sapporo-namboku", "miyanosawa", 3],
      ["sapporo-namboku", "maruyama-koen", "2m"], ["sapporo-namboku", "bus-center-mae", 1], ["sapporo-namboku", "higashi-kuyakusho-mae", 1],
      ["odori", "susukino", 1], ["odori", "miyanosawa", 3], ["odori", "maruyama-koen", 1], ["odori", "bus-center-mae", 1],
      ["odori", "higashi-kuyakusho-mae", 1], ["susukino", "miyanosawa", 3], ["susukino", "maruyama-koen", "2m"],
      ["susukino", "bus-center-mae", 1], ["susukino", "higashi-kuyakusho-mae", "2m"], ["miyanosawa", "maruyama-koen", 2],
      ["miyanosawa", "bus-center-mae", 3], ["miyanosawa", "higashi-kuyakusho-mae", 4], ["maruyama-koen", "bus-center-mae", "2m"],
      ["maruyama-koen", "higashi-kuyakusho-mae", 2], ["bus-center-mae", "higashi-kuyakusho-mae", "2m"],
    ];
    for (const [a, b, zone] of ZONES) for (const [x, y] of [[a, b], [b, a]]) {
      expect(route(g, x, y)!.fareJpy, `${x} → ${y}, zone ${zone}`).toBe(FARE[zone]);
    }
  });

  it("Odori is one station for all three lines, and the subway's two Sapporo platforms join as one journey", () => {
    expect(sapporo.stations.find((s) => s.id === "odori")!.lines).toEqual(expect.arrayContaining([NAMBOKU, TOZAI, TOHO]));
    const r = route(g, "sapporo-namboku", "higashi-kuyakusho-mae")!;
    expect(r.legs.map((l) => l.line)).toEqual(["walk", TOHO]);
    expect(edge("sapporo-namboku", "sapporo-toho", "walk")!.operator).toBe("sapporo-subway");
    expect(r.fareJpy).toBe(210);
  });

  it("Mount Moiwa: the tram from Susukino, the walk up from Ropeway-iriguchi and the ropeway with the mini cable car", () => {
    const r = route(g, "susukino-tram", "moiwa-sancho")!;
    expect(r.legs.map((l) => l.line)).toEqual([TRAM, "walk", MOIWA]);
    // A minute to the shuttle stop, then about 10 minutes and 0.5 km uphill
    // (mt-moiwa.jp/access/shuttlebus-tram/, read 31 December 2026).
    expect([r.fareJpy, r.minutes]).toEqual([230 + 1050, 28 + 11 + 20]);
  });

  it("puts the ropeway's foot where its operator's map does, about half a kilometre from the streetcar stop", () => {
    const at = (id: string) => stations.find((s) => s.id === id)!;
    // The centre of the operator's own map of the foot station
    // (mt-moiwa.jp/access/map/): 43.03152, 141.33189.
    expect([at("moiwa-sanroku").lat, at("moiwa-sanroku").lon]).toEqual([43.0315, 141.3319]);
    const a = at("ropeway-iriguchi"), b = at("moiwa-sanroku");
    const km = Math.hypot((a.lat! - b.lat!) * 111.2, (a.lon! - b.lon!) * 111.2 * Math.cos((a.lat! * Math.PI) / 180));
    const walk = edge("ropeway-iriguchi", "moiwa-sanroku", "walk")!;
    expect([walk.km, walk.minutes]).toEqual([0.55, 11]);
    // The pins are never further apart than the walk between them.
    expect(km).toBeGreaterThan(0.4);
    expect(km).toBeLessThanOrEqual(walk.km!);
  });

  it("says the free shuttle runs only in the evening on weekdays, with each way's own times", () => {
    const up = edge("moiwa-sanroku", "moiwa-sancho", MOIWA)!.note!;
    const down = edge("moiwa-sancho", "moiwa-sanroku", MOIWA)!.note!;
    // Up: weekdays from 17:17; weekends and holidays from 10:17, 10:47 from
    // December to March. Down: from 17:25 and 11:10, the last at 22:10 (its
    // page and its December–March timetable). The 10 minutes on foot start at
    // the shuttle stop, a minute from the streetcar.
    for (const t of ["17:17", "10:17", "10:47", "a minute to the shuttle stop, then a 10-minute walk uphill"]) expect(up).toContain(t);
    for (const t of ["17:25", "11:10", "22:10", "10-minute walk down to the shuttle stop"]) expect(down).toContain(t);
    expect(down).not.toContain("17:17");
    expect(up).not.toContain("22:10");
  });

  it("changes no journey between two other cities but Kyushu to and from Hakodate, and Kyushu to Aomori, each now faster and cheaper by the Fukuoka flight", () => {
    // Flying Fukuoka – New Chitose and taking the Hokuto from Minami-Chitose
    // beats the Shinkansen the length of Japan on time and fare alike.
    const KYUSHU = ["fukuoka-city", "dazaifu", "nagasaki-city", "kumamoto-city", "kagoshima-city", "beppu", "yufuin"];
    const changes = (a: string, b: string) =>
      (KYUSHU.includes(a) && (b === "hakodate" || b === "aomori-city")) || (a === "hakodate" && KYUSHU.includes(b));
    const cities = MAINLAND.filter((id) => !["sapporo", "otaru", "noboribetsu", "lake-toya", "asahikawa", "biei", "furano"].includes(id));
    let changed = 0;
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      if (changes(a, b)) {
        changed++;
        const lines = now!.legs.map((l) => l.line);
        expect(lines.some((l) => l.startsWith("Flight · ") && l.includes("Fukuoka")), `${a} → ${b}`).toBe(true);
        expect(lines.some((l) => l.includes("Hokuto (Minami-Chitose")), `${a} → ${b}`).toBe(true);
        expect(now!.minutes, `${a} → ${b}`).toBeLessThan(then!.minutes);
        expect(now!.fareJpy!, `${a} → ${b}`).toBeLessThan(then!.fareJpy!);
        continue;
      }
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
    expect(changed).toBe(21);
  }, WHOLE_NETWORK_MS);
});

describe("Sapporo's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

  it("has at least 9, each at a seeded Sapporo station", () => {
    const mine = allPlaces.filter((x) => x.city === "sapporo");
    expect(mine.length).toBeGreaterThanOrEqual(9);
    const ids = new Set(sapporo.stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("spr-clock-tower").cost, p("spr-clock-tower").opens, p("spr-clock-tower").closes, p("spr-clock-tower").closedYearly]).toEqual([350, "08:45", "17:10", ["01-01..01-03"]]);
    expect([p("spr-akarenga").cost, p("spr-akarenga").opens, p("spr-akarenga").closes, p("spr-akarenga").closedYearly]).toEqual([300, "08:45", "21:00", ["12-29..01-03"]]);
    expect([p("spr-beer-museum").cost, p("spr-beer-museum").opens, p("spr-beer-museum").closes]).toEqual([1000, "11:00", "18:00"]);
    expect([p("spr-hokkaido-shrine").cost, p("spr-hokkaido-shrine").opens, p("spr-hokkaido-shrine").closes, p("spr-hokkaido-shrine").hoursVary]).toEqual([0, "07:00", "16:00", true]);
    expect([p("spr-mount-moiwa").opens, p("spr-mount-moiwa").closes, p("spr-mount-moiwa").hoursVary, p("spr-mount-moiwa").closedYearly]).toEqual(["11:10", "21:45", true, ["12-31..01-01"]]);
    // The lifts' yearly inspection, 29 March – 28 April 2027 (mt-moiwa.jp).
    const shut = p("spr-mount-moiwa").closedDates!;
    expect([shut.length, shut[0], shut.at(-1), shut.includes("2027-04-15")]).toEqual([31, "2027-03-29", "2027-04-28", true]);
    // Shiroi Koibito Park's notice: closed 1 and 2 January 2027.
    expect(p("spr-shiroi-koibito").closedDates).toEqual(["2027-01-01", "2027-01-02"]);
    expect(closedYearlyOn(p("spr-mount-moiwa"), "2027-01-01")).not.toBeNull();
    expect(closedYearlyOn(p("spr-mount-moiwa"), "2027-01-02")).toBeNull();
    expect([p("spr-shiroi-koibito").cost, p("spr-shiroi-koibito").opens, p("spr-shiroi-koibito").closes]).toEqual([1200, "10:00", "16:15"]);
    // On 31 December and 3 January tickets are sold until 15:30: the
    // shortest visit still starts by then.
    expect(minutes(p("spr-shiroi-koibito").closes!) - p("spr-shiroi-koibito").taste).toBeLessThanOrEqual(minutes("15:30"));
    expect([p("spr-nijo-market").opens, p("spr-nijo-market").closes]).toEqual(["07:00", "17:00"]);
  });

  it("the planner leaves a place out on its one-off closed dates", () => {
    const traveller = { pace: "balanced", budgetRemainingJpy: null, excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1];
    const on = (id: string, date: string) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }), traveller, {
      date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set(),
    } as unknown as Parameters<typeof hardFilter>[2])?.term ?? null;
    expect([on("spr-shiroi-koibito", "2027-01-02"), on("spr-shiroi-koibito", "2027-01-04")]).toEqual(["closed", null]);
    expect([on("spr-mount-moiwa", "2027-04-01"), on("spr-mount-moiwa", "2027-04-29")]).toEqual(["closed", null]);
    // The Beer Museum closes on 31 December and 1 January.
    expect([on("spr-beer-museum", "2026-12-31"), on("spr-beer-museum", "2027-01-01"), on("spr-beer-museum", "2027-01-05")]).toEqual(["closed", "closed", null]);
    expect(p("spr-shiroi-koibito").tip).not.toMatch(/stopped/);
  });

  it("no place's shortest visit can start after its last entry", () => {
    for (const [id, lastEntryBefore] of [["spr-clock-tower", 10], ["spr-akarenga", 30], ["spr-beer-museum", 30], ["spr-mount-moiwa", 30]] as const) {
      expect(p(id).taste, id).toBeGreaterThanOrEqual(lastEntryBefore);
      expect(minutes(p(id).closes!) - p(id).taste, id).toBeGreaterThanOrEqual(minutes(p(id).opens!));
    }
  });
});
