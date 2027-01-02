import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as izu from "../seed/izu";
import { transitSeedSql } from "../export-sql";
import { RAIL_PASSES } from "../passes";
import { matchThreeTrainFare, threeTrainFareRows } from "../fares";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { hardFilter } from "@/lib/engine/filter";
import { planDay } from "@/lib/engine/schedule";
import { shelterOf } from "@/lib/engine/shelter";
import { DEPARTURES, PUBLISHED_FOR } from "@/lib/engine/timed-rides";
import { DIRECT_WALK_MAX_MIN, directWalkMin, travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes, travelAround, travelAsMove } from "@/lib/engine/travel-day";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { placesSeedSql } from "@/lib/places/export-sql";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const CITY = "izu";
const HUB = "ito";
const mine = allPlaces.filter((x) => x.city === CITY);
const inputs = mine.map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
const input = (id: string) => inputs.find((x) => x.id === id)!;
const seed = (id: string) => mine.find((x) => x.id === id)!;
const trav = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [] };
const own = new Set(izu.stations.map((s) => s.id));
const hm = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);
const today = new Date().toISOString().slice(0, 10);
const KODAMA = "Tokaido Shinkansen · Kodama";
const LOCAL = "JR Ito Line / Izukyu Line · Local";
const ODORIKO = "JR Limited Express Odoriko";
const SUNZU = "Izuhakone Railway Sunzu Line";
const BUS = "Bus (Shuzenji–Shuzenji Onsen)";
const TOKAIDO_ATAMI = "JR Tokaido Line · Local (Odawara–Atami)";
const TOKAIDO_MISHIMA = "JR Tokaido Line · Local (Atami–Mishima)";
const TOKAIDO_YOKOHAMA = "JR Tokaido Line · Local (Yokohama–Atami)";
const IZUKYU = ["ito", "jogasaki-kaigan", "izu-kogen", "kawazu", "izukyu-shimoda"];
const trains = cityTrainMinutes(g);

describe("izu.ts", () => {
  it("is registered, and a stay starts at Ito, the east coast's onsen town between Atami and Shimoda", () => {
    expect(networks.map((n) => n.file)).toContain("izu.ts");
    expect(CITY_HUBS[CITY]).toBe(HUB);
    expect(hubFor(CITY, g)).toBe(HUB);
  });

  it("files Mishima under no city and every other station under Izu", () => {
    expect(izu.stations.filter((s) => s.cityId !== CITY).map((s) => [s.id, s.cityId])).toEqual([["mishima", null]]);
  });

  it("goes from Tokyo by the Kodama to Atami and the local train on to Ito, on one JR ticket as Ekitan prices it", () => {
    const r = routeBetweenCities("tokyo-city", CITY, g)!;
    expect(r.legs.map((l) => [l.line, l.from.id, l.to.id])).toEqual([[KODAMA, "tokyo", "atami"], [LOCAL, "atami", HUB]]);
    // Tokyo – Atami alone is ¥1,980 + ¥1,760 (Ekitan sf-2590/st-1506), and
    // JR's Ito Line on ¥350: together ¥4,090, the same as JR's one ticket
    // (¥2,330 + ¥1,760), so no through fare is needed.
    expect([r.fareJpy, r.fareKind]).toEqual([4_090, "exact"]);
    expect(route(g, "tokyo", "atami")!.fareJpy).toBe(3_740);
    expect(r.twoTrainFares).toBeUndefined();
    // 46 + 23 on the trains, and the change at Atami.
    expect(r.minutes).toBe(46 + 5 + 23);
  });

  it("prices the Kodama and the local on to Izukyu-Shimoda as Ekitan's normal ticket does, ¥5,950", () => {
    // Without the Odoriko the way is the Kodama and the local: ¥2,330 + ¥1,760 + Izukyu's ¥1,860.
    const noOdoriko = buildGraph(stations, edges.filter((e) => e.line !== ODORIKO));
    const r = route(noOdoriko, "tokyo", "izukyu-shimoda")!;
    expect([r.legs.map((l) => l.line), r.fareJpy, r.fareKind]).toEqual([[KODAMA, LOCAL], 5_950, "exact"]);
  });

  it("prices one JR ticket where JR sells one: Odawara – Ito ¥720, Ito – Mishima ¥610", () => {
    const fare = (a: string, b: string) => { const r = route(g, a, b)!; return [r.legs.map((l) => l.line), r.fareJpy, r.fareKind]; };
    expect(fare("odawara", "ito")).toEqual([[TOKAIDO_ATAMI, LOCAL], 720, "exact"]);
    expect(fare("ito", "odawara")).toEqual([[LOCAL, TOKAIDO_ATAMI], 720, "exact"]);
    expect(fare("ito", "mishima")).toEqual([[LOCAL, TOKAIDO_MISHIMA], 610, "exact"]);
    expect(fare("mishima", "ito")).toEqual([[TOKAIDO_MISHIMA, LOCAL], 610, "exact"]);
  });

  it("runs the local train through from Atami onto the Izukyu Line, each company's fare on its own part", () => {
    const fare = (a: string, b: string) => { const r = route(g, a, b)!; return [r.legs.map((l) => l.line), r.fareJpy, r.fareKind]; };
    // Izukyu's own fare table (14 March 2026 revision), the JR fare from Atami included.
    expect(fare("atami", "izukyu-shimoda")).toEqual([[LOCAL], 350 + 1_860, "exact"]);
    expect(fare("izukyu-shimoda", "atami")).toEqual([[LOCAL], 350 + 1_860, "exact"]);
    expect(fare("ito", "izukyu-shimoda")).toEqual([[LOCAL], 1_860, "exact"]);
    expect(fare("ito", "kawazu")).toEqual([[LOCAL], 1_580, "exact"]);
    expect(fare("ito", "izu-kogen")).toEqual([[LOCAL], 750, "exact"]);
    expect(fare("jogasaki-kaigan", "izukyu-shimoda")).toEqual([[LOCAL], 1_480, "exact"]);
    expect(fare("jogasaki-kaigan", "kawazu")).toEqual([[LOCAL], 1_070, "exact"]);
    expect(fare("izu-kogen", "izukyu-shimoda")).toEqual([[LOCAL], 1_380, "exact"]);
    expect(fare("kawazu", "izukyu-shimoda")).toEqual([[LOCAL], 560, "exact"]);
    expect(fare("izu-kogen", "jogasaki-kaigan")).toEqual([[LOCAL], 190, "exact"]);
  });

  it("times the local train by the middle of each hop's daily trains", () => {
    const mins = (a: string, b: string) => route(g, a, b)!.minutes;
    expect(mins("atami", "ito")).toBe(23);
    expect(mins("ito", "izukyu-shimoda")).toBe(21 + 5 + 30 + 13);
    expect(mins("izukyu-shimoda", "ito")).toBe(16 + 30 + 3 + 19);
  });

  it("has the Odoriko from Tokyo to Izu-Kogen, Kawazu and Shimoda at Izukyu's published fare and charge, marked Izukyu", () => {
    // Izukyu's fare table from Tokyo plus its Odoriko charge from Tokyo to
    // its stations, ¥2,380 bought before boarding (the same all year).
    for (const [to, fare] of [["izu-kogen", 3_170], ["kawazu", 4_000], ["izukyu-shimoda", 4_280]] as const) {
      for (const [a, b] of [["tokyo", to], [to, "tokyo"]]) {
        const e = izu.edges.find((x) => x.from === a && x.to === b && x.line === ODORIKO)!;
        expect([e.fareJpy, e.operator], `${a} → ${b}`).toEqual([fare + 2_380, "izukyu"]);
      }
    }
    // Not to Ito: that fare on its own isn't published by Izukyu (only the
    // through charge to its stations), and the Kodama is quicker anyway.
    expect(izu.edges.some((e) => e.line === ODORIKO && (e.from === HUB || e.to === HUB))).toBe(false);
    const r = route(g, "tokyo", "izukyu-shimoda")!;
    expect([r.legs.map((l) => l.line), r.fareJpy]).toEqual([[ODORIKO], 6_660]);
  });

  it("lists only the daily Odoriko (not the all-Green Saphir or the seasonal ones), each with its arrival", () => {
    const got = (k: string) => { const d = DEPARTURES[k] as { times: number[]; inAt: number[] }; return d.times.map((t, i) => [t, d.inAt[i]]); };
    expect(got("tokyo>izukyu-shimoda")).toEqual([["9:00", "11:39"], ["10:00", "12:39"], ["12:00", "14:42"], ["13:00", "15:44"]].map(([a, b]) => [hm(a), hm(b)]));
    expect(got("izukyu-shimoda>tokyo")).toEqual([["10:09", "12:48"], ["12:06", "14:49"], ["13:02", "15:49"], ["15:08", "17:48"]].map(([a, b]) => [hm(a), hm(b)]));
    for (const to of ["izu-kogen", "kawazu", "izukyu-shimoda"]) for (const k of [`tokyo>${to}`, `${to}>tokyo`]) {
      const d = DEPARTURES[k] as { times: number[]; inAt: number[] };
      expect(d.times, k).toHaveLength(4);
      d.times.forEach((t, i) => expect(d.inAt[i], k).toBeGreaterThan(t));
      expect(PUBLISHED_FOR[k], k).toEqual(["2026-03-14", "2027-03-12"]);
    }
    const note = izu.edges.find((e) => e.from === "tokyo" && e.to === "izukyu-shimoda")!.note!;
    expect(note).toContain("Saphir Odoriko");
    expect(note).toContain("More run on some days up to 28 February.");
    // No coverage claimed in words that the model doesn't make.
    expect(note).toContain("Bento counts no rail pass as covering this train.");
    expect(note).not.toMatch(/Japan Rail Pass covers|TOKYO Wide Pass covers/);
  });

  it("names only the bus company a page names for Shuzenji Onsen", () => {
    const note = izu.edges.find((e) => e.line === BUS)!.note!;
    expect(note).toContain("Tokai Bus");
    expect(note).not.toContain("Izuhakone Bus");
  });

  it("reaches Shuzenji by the Kodama to Mishima, the Sunzu Line and the bus into the onsen town", () => {
    const r = route(g, "tokyo", "shuzenji-onsen")!;
    expect(r.legs.map((l) => [l.line, l.from.id, l.to.id])).toEqual([[KODAMA, "tokyo", "mishima"], [SUNZU, "mishima", "shuzenji"], [BUS, "shuzenji", "shuzenji-onsen"]]);
    // The bus fare isn't on any page Bento reads: counted as unpriced, never free.
    expect([r.fareJpy, r.unpricedRides]).toEqual([4_070 + 550, 1]);
    const sunzu = route(g, "mishima", "shuzenji")!;
    expect([sunzu.fareJpy, sunzu.minutes]).toEqual([550, 32]);
    const kodama = route(g, "tokyo", "mishima")!;
    expect([kodama.fareJpy, kodama.minutes]).toEqual([4_070, 50]);
  });

  it("joins Atami to Mishima and to Odawara by JR's local trains, so Ito reaches Shuzenji and Hakone reaches Izu", () => {
    expect(route(g, "ito", "shuzenji")!.legs.map((l) => l.line)).toEqual([LOCAL, TOKAIDO_MISHIMA, SUNZU]);
    expect([route(g, "atami", "mishima")!.fareJpy, route(g, "odawara", "atami")!.fareJpy]).toEqual([330, 440]);
    expect(routeBetweenCities("hakone", CITY, g)!.legs.map((l) => l.line)).toContain(TOKAIDO_ATAMI);
  });

  it("counts the JR TOKYO Wide Pass only on Izukyu's local trains between its own stations, never the Odoriko or JR's Ito Line, and no other pass past Ito", () => {
    const wide = RAIL_PASSES.find((p) => p.id === "tokyo-wide-3")!.coverage;
    expect(wide.operators).toContain("izukyu");
    for (const id of IZUKYU) expect(wide.stations, id).toContain(id);
    // The Odoriko is one fare from Tokyo, JR part and all: left out, so nothing of it is claimed.
    expect(wide.excludeLines).toContain("Odoriko");
    expect(izu.edges.filter((e) => e.line === ODORIKO).every((e) => wide.excludeLines!.some((x) => e.line.includes(x)))).toBe(true);
    // JR's own pass pages weren't read: the JR part from Atami isn't claimed.
    for (const id of ["atami", "mishima", "shuzenji", "shuzenji-onsen"]) expect(wide.stations, id).not.toContain(id);
    for (const p of RAIL_PASSES) for (const op of ["izukyu", "izuhakone", "tokai-bus"]) {
      if (p.id === "tokyo-wide-3" && op === "izukyu") continue;
      expect(p.coverage.operators, `${p.id} ${op}`).not.toContain(op);
    }
  });

  it("reaches Izu from the west by the Hikari to Mishima and JR's locals on, not back through Tokyo or Odawara", () => {
    const lines = (a: string, b: string) => routeBetweenCities(a, b, g)!.legs.map((l) => l.line);
    const WEST = [TOKAIDO_MISHIMA, LOCAL];
    expect(lines("nagoya", CITY)).toEqual(["Tokaido Shinkansen · Hikari (Nagoya–Mishima)", ...WEST]);
    expect(lines("kyoto-city", CITY)).toEqual(["Tokaido Shinkansen · Hikari (Kyoto–Mishima)", ...WEST]);
    expect(lines("osaka-city", CITY)).toEqual(["JR Kyoto Line", "Tokaido Shinkansen · Hikari (Shin-Osaka–Mishima)", ...WEST]);
    expect(lines(CITY, "kyoto-city")).toEqual([LOCAL, TOKAIDO_MISHIMA, "Tokaido Shinkansen · Hikari (Kyoto–Mishima)"]);
    const kyoto = routeBetweenCities("kyoto-city", CITY, g)!;
    // Hikari 110, the local back 13, JR's Ito Line 23, two changes: was 182 by Odawara.
    expect([kyoto.minutes, kyoto.fareJpy]).toEqual([110 + 5 + 13 + 5 + 23, 11_350]);
    expect(route(g, "kyoto", "mishima")!.legs.map((l) => l.line)).toEqual(["Tokaido Shinkansen · Hikari (Kyoto–Mishima)"]);
    // From Yokohama and Kamakura, the Tokaido Line's local to Atami.
    expect(lines("yokohama", CITY)).toEqual([TOKAIDO_YOKOHAMA, LOCAL]);
    expect(lines("kamakura", CITY)).toEqual(["JR Shonan-Shinjuku Line", TOKAIDO_YOKOHAMA, LOCAL]);
    expect(routeBetweenCities("yokohama", CITY, g)!.minutes).toBe(82 + 5 + 23);
    // The middle of the weekday locals each way: 82 and 79 from Yokohama, 66 and 65 from Ofuna.
    expect([route(g, "atami", "yokohama")!.minutes, route(g, "atami", "ofuna")!.minutes, route(g, "ofuna", "atami")!.minutes]).toEqual([79, 65, 66]);
  });

  it("prices the Hikari to Mishima and the locals back through Atami on to Ito as one JR ticket", () => {
    const one = (a: string, b: string) => { const r = route(g, a, b)!; return [r.legs.length, r.fareJpy, r.fareKind, r.twoTrainFares?.map((f) => f.totalJpy)]; };
    // The whole distance's fare plus the Hikari's unreserved charge to Mishima:
    // Kyoto ¥7,170 + ¥4,180, Nagoya ¥4,860 + ¥3,400 (Ekitan's route totals).
    expect(one("kyoto", "ito")).toEqual([3, 11_350, "exact", [11_350]]);
    expect(one("ito", "kyoto")).toEqual([3, 11_350, "exact", [11_350]]);
    expect(one("nagoya", "ito")).toEqual([3, 8_260, "exact", [8_260]]);
    // Shin-Osaka: ¥7,720 + ¥4,620, not a total Ekitan prints for this way: an estimate.
    expect(one("shin-osaka", "ito")).toEqual([3, 12_340, "estimate", [12_340]]);
    // On to Izukyu-Shimoda, Izukyu's own fare on top.
    expect(route(g, "kyoto", "izukyu-shimoda")!.fareJpy).toBe(11_350 + 1_860);
    // Ito to Shuzenji keeps the two-train ticket Ito – Mishima.
    expect(route(g, "ito", "mishima")!.fareJpy).toBe(610);
  });

  it("carries one ticket id on all three rides, so the pass check weighs them as one, and no ride joins a pair as well", () => {
    const r = route(g, "kyoto", "ito")!;
    const rides = r.legs.flatMap((l) => l.rides);
    expect(rides.map((x) => x.twoTrainFare?.id)).toEqual([1, 1, 1]);
    expect(rides.every((x) => x.fareExact)).toBe(true);
    // Each ride keeps its own exact fare; the ticket's saving comes off the total once.
    expect(rides.reduce((s, x) => s + x.fareJpy, 0) - rides[0].twoTrainFare!.savingJpy).toBe(11_350);
    // Either way round, and only for the listed three lines and stations.
    const H = "Tokaido Shinkansen · Hikari (Kyoto–Mishima)";
    expect(matchThreeTrainFare(threeTrainFareRows(), LOCAL, "ito", "atami", TOKAIDO_MISHIMA, "mishima", H, "kyoto")).toEqual({ totalJpy: 11_350, kind: "exact" });
    expect(matchThreeTrainFare(threeTrainFareRows(), H, "kyoto", "mishima", TOKAIDO_MISHIMA, "atami", LOCAL, "izukyu-shimoda")).toBeNull();
  });

  it("prices the Kodama from the west on to Ito as one JR ticket, as Ekitan does", () => {
    const viaAtami = (from: string) => route(buildGraph(stations, edges.filter((e) => !/Hikari \(/.test(e.line))), from, "ito")!;
    expect([viaAtami("nagoya").fareJpy, viaAtami("kyoto").fareJpy, viaAtami("shin-osaka").fareJpy]).toEqual([8_260, 11_790, 12_340]);
  });

  it("is a new network no other journey takes: no journey between two other cities changes", () => {
    const without = buildGraph(stations.filter((s) => !own.has(s.id)), edges.filter((e) => !own.has(e.from) && !own.has(e.to)));
    const cities = MAINLAND.filter((c) => c !== CITY);
    for (const a of cities) for (const b of cities) if (a !== b)
      expect(fastestBetweenCities(a, b, g), `${a} → ${b}`).toEqual(fastestBetweenCities(a, b, without));
  }, WHOLE_NETWORK_MS);

  // Odawara's lines are set on live by 0042 (db/hakone-data.test.ts), so the
  // Tokaido Line on to Atami isn't added to them here.
  it("names the Odoriko at Tokyo, so a request for the train there finds the station", () => {
    expect(g.stations.get("tokyo")!.lines).toContain(ODORIKO);
  });

  it("is in the transit seed's SQL", () => {
    const sql = transitSeedSql(networks, stations, edges);
    for (const id of own) expect(sql, id).toContain(`('${id}', `);
  });

  it("has the train times read again after JR's and Izukyu's March 2027 timetable", () => {
    expect(today < "2027-03-01", "The Odoriko times (JR East's January 2027 edition; Izukyu's timetable from 14 March 2026) and the local trains' minutes are assumed to hold to 12 March 2027. Read timetables.jreast.co.jp (東海道線・伊東線・伊豆急行) and izukyu.co.jp/train/ again, then update engine/timed-rides.ts and transit/seed/izu.ts").toBe(true);
  });

  it("has the Sunzu Line's fare raised on 13 March 2027", () => {
    expect(today < "2027-03-13", "Izuhakone Railway raises the Sunzu Line's fares on 13 March 2027: Mishima – Shuzenji goes from ¥550 to ¥650 (izuhakone.co.jp, 運賃表 from 2027-03-13). Change the edges in transit/seed/izu.ts and this file's test").toBe(true);
  });
});

describe("Izu's places", () => {
  const day = (date: string, bed: string, places = inputs, mobility: string[] = []) => planDay({
    date, cityId: CITY, places, travel: travelFromGraph(g, { mobility }), locked: [], bookedPlaceIds: [], onlyDay: true,
    ...(bed === CITY ? {} : { move: travelAsMove(travelAround(bed, null, CITY, trains, date), CITY, trains)! }),
    traveller: { ...trav, mobility, pace: "standard", interestTags: [] },
  } as never);
  const ids = (d: ReturnType<typeof day>) => d.items.map((i) => i.placeId).filter(Boolean);
  const closedOn = (id: string, date: string) => hardFilter(input(id),
    { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1],
    { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set() } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("has 10, from Atami down the east coast to Shimoda and in Shuzenji", () => {
    expect(mine.map((x) => x.id).sort()).toEqual([
      "izu-jogasaki", "izu-kawazu-sakura", "izu-kinomiya", "izu-nanadaru", "izu-omuroyama", "izu-perry-road",
      "izu-shimoda-ropeway", "izu-shuzenji-bamboo", "izu-shuzenji-temple", "izu-tokaikan",
    ]);
  });

  it("keeps each place's station, walk and adult price; the two only a bus serves have no station", () => {
    const got = Object.fromEntries(mine.map((p) => [p.id, [p.station, p.walk, p.cost]]));
    expect(got).toEqual({
      "izu-kinomiya": ["atami", 18, 0],
      "izu-tokaikan": [HUB, 7, 300],
      "izu-jogasaki": ["jogasaki-kaigan", 35, 0],
      "izu-omuroyama": [null, null, 1_000],
      "izu-kawazu-sakura": ["kawazu", 3, 0],
      "izu-nanadaru": [null, null, 0],
      "izu-shimoda-ropeway": ["izukyu-shimoda", 1, 1_500],
      "izu-perry-road": ["izukyu-shimoda", 13, 0],
      "izu-shuzenji-temple": ["shuzenji-onsen", 3, 0],
      "izu-shuzenji-bamboo": ["shuzenji-onsen", 7, 0],
    });
    for (const p of mine) if (p.station) expect(own.has(p.station), p.id).toBe(true);
  });

  it("opens each tip with the stored adult price, or Free", () => {
    for (const p of mine) expect(p.tip.startsWith(p.cost === 0 ? "Free" : `¥${p.cost.toLocaleString("en-US")},`), p.id).toBe(true);
  });

  it("resolves every place to its shelter level: its category's, and the ropeway partly covered like the other ropeways", () => {
    const got = Object.fromEntries(mine.map((p) => [p.id, shelterOf(p)]));
    expect(got).toEqual({
      "izu-kinomiya": "outdoor", "izu-tokaikan": "indoor", "izu-jogasaki": "outdoor", "izu-omuroyama": "outdoor", "izu-kawazu-sakura": "outdoor",
      "izu-nanadaru": "outdoor", "izu-shimoda-ropeway": "partly", "izu-perry-road": "outdoor", "izu-shuzenji-temple": "partly", "izu-shuzenji-bamboo": "outdoor",
    });
    for (const p of mine) expect(p.shelter, p.id).toBe(p.id === "izu-shimoda-ropeway" ? "partly" : undefined);
  });

  it("says Kinomiya's hours are the page's one time, read as opening hours, and to check", () => {
    expect(seed("izu-kinomiya").tip).toContain("without saying whether that is for the grounds, so check before you go early or late");
  });

  it("says in the tips what the pages say about crowds, wind, the last train back and the disability discount", () => {
    const tip = (id: string) => seed(id).tip;
    expect(tip("izu-kawazu-sakura")).toContain("About 620,000 people come");
    expect(tip("izu-kawazu-sakura")).toContain("crowded even on weekdays");
    expect(tip("izu-kawazu-sakura")).toContain("Extra limited expresses run on some days in February");
    expect(tip("izu-omuroyama")).toContain("The lift stops in bad weather and strong wind");
    expect(tip("izu-omuroyama")).toContain("by 9:00 each day");
    for (const id of ["izu-shimoda-ropeway", "izu-perry-road"]) expect(tip(id), id).toContain("15:08; later local trains run, but Bento doesn't time them");
    expect(tip("izu-tokaikan")).toContain("Free with a disability card, or the Mirairo ID app, for the holder and one companion");
    expect(tip("izu-shimoda-ropeway")).toContain("It may stop in bad weather.");
    expect(tip("izu-shimoda-ropeway")).not.toContain("strong wind");
  });

  it("stores the shortest hours, to the last entry or the last ride down", () => {
    const hours = Object.fromEntries(mine.map((p) => [p.id, [p.opens, p.closes, p.hoursVary ?? false]]));
    expect(hours).toEqual({
      "izu-kinomiya": ["09:00", "17:00", false],
      "izu-tokaikan": ["09:00", "20:00", false],
      "izu-jogasaki": [undefined, undefined, false],
      "izu-omuroyama": ["09:00", "16:15", true],
      "izu-kawazu-sakura": [undefined, undefined, false],
      "izu-nanadaru": [undefined, undefined, false],
      "izu-shimoda-ropeway": ["08:45", "16:45", true],
      "izu-perry-road": [undefined, undefined, false],
      "izu-shuzenji-temple": ["05:00", "17:00", false],
      "izu-shuzenji-bamboo": [undefined, undefined, false],
    });
  });

  // Tokai-kan: 「毎月第３火曜日祝祭日の場合は翌日と１月１日」. No third Tuesday of 2027 is a holiday.
  const THIRD_TUESDAYS = ["2027-01-19", "2027-02-16", "2027-03-16", "2027-04-20", "2027-05-18", "2027-06-15", "2027-07-20", "2027-08-17", "2027-09-21", "2027-10-19", "2027-11-16", "2027-12-21"];
  it("shuts Tokai-kan on 2027's third Tuesdays and every 1 January, and nothing else", () => {
    expect(seed("izu-tokaikan").closedDates).toEqual(THIRD_TUESDAYS);
    expect(seed("izu-tokaikan").closedYearly).toEqual(["01-01"]);
    for (const d of [...THIRD_TUESDAYS, "2027-01-01", "2028-01-01"]) expect(closedOn("izu-tokaikan", d), d).toBe(true);
    for (const d of ["2027-01-12", "2027-01-26", "2027-01-02"]) expect(closedOn("izu-tokaikan", d), d).toBe(false);
    for (const p of mine) if (!["izu-tokaikan", "izu-kawazu-sakura"].includes(p.id)) {
      expect([p.closedWeekdays ?? [], p.closedDates ?? [], p.closedYearly ?? []], p.id).toEqual([[], [], []]);
    }
  });

  it("plans the Kawazu cherry festival only on its 2027 dates, 6 February to 7 March", () => {
    for (const d of ["2027-02-06", "2027-02-20", "2027-03-07"]) expect(closedOn("izu-kawazu-sakura", d), d).toBe(false);
    for (const d of ["2027-01-01", "2027-02-05", "2027-03-08", "2027-07-14", "2027-12-31"]) expect(closedOn("izu-kawazu-sakura", d), d).toBe(true);
    expect(seed("izu-kawazu-sakura").tip).toContain("6 February to 7 March 2027");
    expect(seed("izu-kawazu-sakura").tip).toContain("18:00 to 21:00");
    expect(ids(day("2027-02-20", CITY))).toContain("izu-kawazu-sakura");
    expect(ids(day("2027-07-14", CITY))).not.toContain("izu-kawazu-sakura");
  });

  it("keeps a wheelchair from Tokai-kan and the ropeway (their pages say so) and from the cliff path and the falls path (Bento's judgement), limited mobility from the ropeway's stairs and both paths, and neither from Mount Omuro's lift", () => {
    const skips = Object.fromEntries(mine.map((p) => [p.id, p.skipIf ?? []]));
    const NO_WHEELCHAIR = ["izu-tokaikan", "izu-shimoda-ropeway", "izu-jogasaki", "izu-nanadaru"];
    // Stairs at both ropeway stations, a 35-minute walk and cliff path, a valley path: no limited mobility either.
    const NO_LIMITED = ["izu-shimoda-ropeway", "izu-jogasaki", "izu-nanadaru"];
    for (const p of mine) expect(skips[p.id], p.id).toEqual(NO_LIMITED.includes(p.id) ? ["limited_mobility", "wheelchair", "step_free"] : NO_WHEELCHAIR.includes(p.id) ? ["wheelchair", "step_free"] : []);
    const limited = ids(day("2027-07-14", CITY, inputs, ["limited_mobility"]));
    for (const id of NO_LIMITED) expect(limited, id).not.toContain(id);
    // Mount Omuro's own FAQ: wheelchair users who can stay seated ride the lift; the tip says the crater path can't be done.
    expect(seed("izu-omuroyama").tip).toContain("the path round the crater isn't possible in a wheelchair");
    for (const need of ["wheelchair", "step_free"]) {
      const got = ids(day("2027-07-14", CITY, inputs, [need]));
      for (const id of NO_WHEELCHAIR) expect(got, `${need} ${id}`).not.toContain(id);
    }
  });

  it("never walks straight between places that only a ride joins, and walks between places by one station", () => {
    const hop = travelFromGraph(g);
    for (const a of inputs) for (const b of inputs) if (a.id !== b.id) {
      const why = `${a.id} → ${b.id}`;
      const leg = hop(a, b);
      if (a.nearestStation && a.nearestStation === b.nearestStation) {
        expect(leg?.mode, why).toBe("walk");
        continue;
      }
      // Every other pair is further apart than any straight walk Bento plans, so
      // a place drafted nearer another must be looked at here, not pass by luck.
      const direct = directWalkMin(a, b);
      expect(direct == null || direct > DIRECT_WALK_MAX_MIN, why).toBe(true);
      if (a.nearestStation && b.nearestStation) expect(leg?.rides?.length ?? 0, why).toBeGreaterThan(0);
      // A place with no station gets no leg at all: the planner's 45-minute guess, never a walk.
      else expect(leg, why).toBeNull();
    }
  });

  it("starts a Shimoda stop on a day trip from Tokyo only after the ride down from Ito, the way the hub rides are counted", () => {
    const only = inputs.filter((p) => p.id === "izu-shimoda-ropeway");
    const d = day("2027-07-14", "tokyo-city", only);
    const stop = d.items.find((i) => i.placeId === "izu-shimoda-ropeway")!;
    // The day starts at Ito on the 74-minute train (10:14); the local down takes
    // 21 + 5 + 30 + 13 and the walk 1, so the ropeway starts exactly 70 later.
    expect([d.dayStartMin, stop.startMin]).toEqual([hm("10:14"), hm("10:14") + 70]);
    const hop = travelFromGraph(g);
    const hub = { ...only[0], id: "hub:ito", nearestStation: HUB, stationWalkMin: 0, lat: null, lon: null, category: "station" };
    expect(hop(hub, only[0])!.lines!.join(" ")).toContain(LOCAL);
    expect([hop(hub, only[0])!.minutes, hop(only[0], hub)!.minutes]).toEqual([70, 69]);
    // A stop by Ito station starts after Bento's walk from it alone (7 minutes at 0.8, by one station).
    const atIto = day("2027-07-14", "tokyo-city", inputs.filter((p) => p.id === "izu-tokaikan"));
    expect(atIto.items[0].startMin).toBe(hm("10:14") + 6);
  });

  it("is in the places seed's SQL", () => {
    const sql = placesSeedSql(allPlaces);
    expect(sql).toContain(`-- ${CITY} · 10 records`);
    for (const p of mine) expect(sql, p.id).toContain(`('${p.id}', '${CITY}', `);
  });

  it("has the festival's and Tokai-kan's 2028 dates added", () => {
    expect(today < "2027-11-01", "The Kawazu cherry festival's dates (kawazuzakura.jp) and Tokai-kan's third-Tuesday closures (itospa.com) are 2027's only: read both pages for 2028 and add the dates to places/seed/izu.ts").toBe(true);
  });
});
