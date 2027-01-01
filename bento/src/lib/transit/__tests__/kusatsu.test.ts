import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kusatsu from "../seed/kusatsu";
import { transitSeedSql } from "../export-sql";
import { RAIL_PASSES } from "../passes";
import { twoTrainFareRows } from "../fares";
import { copy } from "@/copy";
import { CITY_HUBS, fastestBetweenCities, hubFor, LAST_DEPARTURE_MIN, routeBetweenCities } from "@/lib/engine/route";
import { hardFilter } from "@/lib/engine/filter";
import { hoursOn } from "@/lib/engine/hours";
import { planDay } from "@/lib/engine/schedule";
import { DEPARTURES, NOT_RUNNING, PUBLISHED_FOR } from "@/lib/engine/timed-rides";
import { travelFromGraph } from "@/lib/engine/travel";
import { arrivalMin, cityTrainMinutes, lastRideAt, lastRideEndBy, leaveByMin, travelAround, travelAsMove } from "@/lib/engine/travel-day";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { placesSeedSql } from "@/lib/places/export-sql";
import type { PlaceInput } from "@/lib/engine/types";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const CITY = "kusatsu-onsen";
const HUB = "kusatsu-onsen-bt";
const NK = "naganohara-kusatsuguchi";
const mine = allPlaces.filter((x) => x.city === CITY);
const inputs = mine.map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
const input = (id: string) => inputs.find((x) => x.id === id)!;
const seed = (id: string) => mine.find((x) => x.id === id)!;
const trav = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [] };
const PACES = ["relaxed", "standard", "packed"] as const;
const own = new Set(kusatsu.stations.map((s) => s.id));
const hm = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);
const clock = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
const SHINKANSEN = "Joetsu / Hokuriku Shinkansen (Tokyo–Takasaki)";
const HOKURIKU = "Hokuriku Shinkansen · Asama / Hakutaka (Takasaki–Nagano)";
const LOCAL = "JR Agatsuma Line · Local (Takasaki–Naganohara-Kusatsuguchi)";
const EXPRESS = "JR Limited Express Kusatsu-Shima";
const BUS = "JR Bus Kanto (Naganohara-Kusatsuguchi–Kusatsu Onsen)";
const trains = cityTrainMinutes(g);
const dayTrip = (date: string) => travelAsMove(travelAround("tokyo-city", null, CITY, trains, date), CITY, trains)!;

describe("kusatsu.ts", () => {
  it("is registered, and a stay starts at the bus terminal in the onsen town", () => {
    expect(networks.map((n) => n.file)).toContain("kusatsu.ts");
    expect(kusatsu.stations.map((s) => [s.id, s.cityId])).toEqual([["takasaki", null], [NK, null], [HUB, CITY]]);
    expect([CITY_HUBS[CITY], hubFor(CITY, g)]).toEqual([HUB, HUB]);
  });

  // Fares: Ekitan (Tokyo – Takasaki ¥2,090 and the unreserved Shinkansen
  // charge ¥2,510; Takasaki – Naganohara-Kusatsuguchi ¥1,230), the limited
  // express's reserved-seat total from jr-group.jp (¥3,190 + ¥2,290), and
  // JR Bus Kanto's fare table of 1 December 2026 (¥900).
  it("costs each ride its own published fare, one train or bus each, both ways", () => {
    const cases: [string, string, number, string, number][] = [
      ["tokyo", "takasaki", 4600, SHINKANSEN, 50], ["takasaki", "tokyo", 4600, SHINKANSEN, 50],
      ["takasaki", "nagano", 4730, HOKURIKU, 51], ["nagano", "takasaki", 4730, HOKURIKU, 51],
      ["takasaki", NK, 1230, LOCAL, 86], [NK, "takasaki", 1230, LOCAL, 87],
      ["ueno", NK, 5480, EXPRESS, 138], [NK, "ueno", 5480, EXPRESS, 139],
      [NK, HUB, 900, BUS, 25], [HUB, NK, 900, BUS, 25],
    ];
    for (const [a, b, yen, line, min] of cases) {
      const r = route(g, a, b)!;
      expect([r.legs.length, r.fareJpy, r.fareKind, r.legs[0].line, r.minutes], `${a} → ${b}`).toEqual([1, yen, "exact", line, min]);
    }
  });

  // From the train pages: the Asama 623 calls at Ueno, Omiya, Kumagaya and
  // Takasaki, then Annaka-Haruna, Karuizawa, Sakudaira, Ueda and Nagano; the
  // local 529M at 18 stations; the Kusatsu-Shima at 9; the bus at 24 stops.
  it("says how many stops each ride makes, so no ride reads as non-stop", () => {
    const stops = (from: string, to: string) => kusatsu.edges.find((e) => e.from === from && e.to === to)!.stops;
    expect([stops("tokyo", "takasaki"), stops("takasaki", "tokyo"), stops("takasaki", "nagano"), stops("nagano", "takasaki")]).toEqual([4, 4, 5, 5]);
    expect([stops("takasaki", NK), stops(NK, "takasaki"), stops("ueno", NK), stops(NK, "ueno"), stops(NK, HUB), stops(HUB, NK)]).toEqual([18, 18, 9, 9, 24, 24]);
  });

  it("puts each station where OpenStreetMap does", () => {
    expect(kusatsu.stations.map((s) => [s.id, s.lat, s.lon])).toEqual([
      ["takasaki", 36.3224, 139.0125], [NK, 36.5463, 138.6498], [HUB, 36.6209, 138.5964],
    ]);
  });

  // Ekitan's Tokyo – Naganohara-Kusatsuguchi by the Shinkansen and the local,
  // changing at Takasaki: one base fare (¥3,190) and the unreserved charge.
  it("takes JR's one ticket from Tokyo through Takasaki, not two", () => {
    expect(twoTrainFareRows()).toContainEqual([SHINKANSEN, "tokyo", "takasaki", LOCAL, NK, 5700]);
    const r = route(g, "tokyo", NK)!;
    expect([r.legs.map((l) => l.line), r.fareJpy]).toEqual([[SHINKANSEN, LOCAL], 5700]);
  });

  it("goes from Tokyo by the Shinkansen to Takasaki, the local up the valley and the bus", () => {
    const there = routeBetweenCities("tokyo-city", CITY, g)!;
    expect(there.legs.map((l) => l.line)).toEqual([SHINKANSEN, LOCAL, BUS]);
    expect([there.legs.at(-1)!.to.id, there.fareJpy]).toEqual([HUB, 6600]);
    const back = routeBetweenCities(CITY, "tokyo-city", g)!;
    expect(back.legs.map((l) => l.line)).toEqual([BUS, LOCAL, SHINKANSEN]);
  });

  // The Asama and Hakutaka stop at Takasaki (the Kagayaki doesn't), so Nagano
  // and beyond are reached from there, not back through Tokyo.
  it("goes on west and north by the Hokuriku Shinkansen from Takasaki, never back through Tokyo", () => {
    const lines = (a: string, b: string) => routeBetweenCities(a, b, g)!.legs.map((l) => l.line);
    expect(lines(CITY, "nagano-city")).toEqual([BUS, LOCAL, HOKURIKU]);
    expect(lines("nagano-city", CITY)).toEqual([HOKURIKU, LOCAL, BUS]);
    expect(lines(CITY, "kanazawa")).toEqual([BUS, LOCAL, HOKURIKU, "Hokuriku Shinkansen (Nagano–Kanazawa)"]);
    expect(lines(CITY, "matsumoto")).toEqual([BUS, LOCAL, HOKURIKU, "JR Shinonoi Line · Shinano (Matsumoto–Nagano)"]);
    for (const c of ["nagano-city", "kanazawa", "matsumoto"]) expect(routeBetweenCities(CITY, c, g)!.legs.some((l) => l.from.id === "tokyo" || l.to.id === "tokyo"), c).toBe(false);
    // Two tickets, ¥1,230 and ¥4,730, cost less than JR's one (¥6,160), so no through fare.
    expect(routeBetweenCities(CITY, "nagano-city", g)!.fareJpy).toBe(900 + 1230 + 4730);
    expect(twoTrainFareRows().some((r) => r.includes(HOKURIKU))).toBe(false);
    // Tokyo – Nagano stays on the Kagayaki, straight through.
    const direct = routeBetweenCities("tokyo-city", "nagano-city", g)!;
    expect([direct.legs.map((l) => l.line), direct.minutes]).toEqual([["Hokuriku Shinkansen · Kagayaki (Tokyo–Nagano)"], 80]);
  });

  it("names its lines at Tokyo, Ueno and Nagano, so a request for the train there finds the station", () => {
    expect(g.stations.get("tokyo")!.lines).toContain(SHINKANSEN);
    expect(g.stations.get("ueno")!.lines).toContain(EXPRESS);
    expect(g.stations.get("nagano")!.lines).toContain(HOKURIKU);
  });

  it("leaves every other journey as it was", () => {
    const without = buildGraph(stations.filter((s) => !own.has(s.id)), edges.filter((e) => !own.has(e.from) && !own.has(e.to)));
    const cities = MAINLAND.filter((c) => c !== CITY);
    for (const a of cities) for (const b of cities) if (a !== b)
      expect(fastestBetweenCities(a, b, g), `${a} → ${b}`).toEqual(fastestBetweenCities(a, b, without));
  }, WHOLE_NETWORK_MS);

  // JR East's line timetables, January 2027 edition (each train's page shows
  // its days to 12 March 2027), and JR Bus Kanto's timetable from 26 December
  // 2026: only what runs every day. The Shinkansen to Takasaki is frequent.
  const dep = (k: string) => DEPARTURES[k] as { times: number[]; inAt: number[] };
  const KEYS = [`${HUB}>${NK}`, `${NK}>${HUB}`, `${NK}>takasaki`, `${NK}>ueno`, `takasaki>${NK}`, `ueno>${NK}`];
  it("times every sparse train and bus, each later one in later, for the timetables to 12 March 2027", () => {
    const keys = Object.keys(DEPARTURES).filter((k) => k.split(">").some((s) => own.has(s)));
    expect(keys.sort()).toEqual(KEYS);
    for (const k of keys) {
      const [from, to] = k.split(">");
      expect(edges.some((e) => e.from === from && e.to === to), k).toBe(true);
      expect(PUBLISHED_FOR[k], k).toEqual(["2026-12-26", "2027-03-12"]);
      const d = dep(k);
      expect([...d.times].sort((a, b) => a - b), k).toEqual(d.times);
      expect(d.inAt, k).toHaveLength(d.times.length);
      expect([...d.inAt].sort((a, b) => a - b), k).toEqual(d.inAt);
    }
    expect(Object.keys(NOT_RUNNING).filter((k) => k.split(">").some((s) => own.has(s)))).toEqual([]);
  });

  it("holds every daily train and bus of the timetables, its first and last, at the lengths they give", () => {
    const want: Record<string, [number, string, string, number, number]> = {
      // count, first, last, quickest and slowest ride in minutes
      [`takasaki>${NK}`]: [9, "7:27", "20:35", 81, 95],
      [`${NK}>takasaki`]: [9, "5:22", "20:33", 82, 96],
      [`ueno>${NK}`]: [2, "10:00", "12:10", 138, 144],
      [`${NK}>ueno`]: [2, "13:07", "15:43", 139, 146],
      [`${NK}>${HUB}`]: [15, "7:54", "20:48", 22, 28],
      [`${HUB}>${NK}`]: [13, "6:20", "19:50", 22, 28],
    };
    for (const [k, [n, first, last, quick, slow]] of Object.entries(want)) {
      const d = dep(k);
      const rides = d.inAt.map((at, i) => at - d.times[i]);
      expect([d.times.length, clock(d.times[0]), clock(d.times.at(-1)!), Math.min(...rides), Math.max(...rides)], k).toEqual([n, first, last, quick, slow]);
    }
    // Each train's own times, as the train pages give them.
    expect(dep(`ueno>${NK}`).times.map((t, i) => `${clock(t)}>${clock(dep(`ueno>${NK}`).inAt[i])}`)).toEqual(["10:00>12:18", "12:10>14:34"]);
    expect(dep(`${NK}>ueno`).times.map((t, i) => `${clock(t)}>${clock(dep(`${NK}>ueno`).inAt[i])}`)).toEqual(["13:07>15:26", "15:43>18:09"]);
    expect(dep(`takasaki>${NK}`).times.map((t, i) => `${clock(t)}>${clock(dep(`takasaki>${NK}`).inAt[i])}`)).toEqual([
      "7:27>8:49", "8:53>10:19", "10:44>12:05", "11:44>13:19", "13:55>15:25", "17:08>18:35", "18:10>19:32", "19:17>20:43", "20:35>21:58",
    ]);
    expect(dep(`${NK}>takasaki`).times.map((t, i) => `${clock(t)}>${clock(dep(`${NK}>takasaki`).inAt[i])}`)).toEqual([
      "5:22>6:44", "6:04>7:37", "7:05>8:31", "7:38>9:10", "10:08>11:35", "14:21>15:57", "15:50>17:18", "16:39>18:03", "20:33>21:59",
    ]);
    const rows = (k: string) => dep(k).times.map((t, i) => `${clock(t)}>${clock(dep(k).inAt[i])}`);
    expect(rows(`${NK}>${HUB}`)).toEqual(["7:54>8:19", "8:54>9:22", "10:26>10:54", "11:31>11:59", "12:12>12:37", "12:31>12:53", "13:26>13:51", "14:25>14:53", "14:45>15:07", "15:32>15:57", "16:54>17:19", "17:40>18:08", "18:40>19:05", "19:37>20:02", "20:48>21:13"]);
    expect(rows(`${HUB}>${NK}`)).toEqual(["6:20>6:45", "6:50>7:15", "8:10>8:38", "9:20>9:48", "10:25>10:53", "11:00>11:28", "12:00>12:22", "13:20>13:45", "14:40>15:02", "15:50>16:15", "17:00>17:25", "18:35>19:00", "19:50>20:15"]);
  });

  it("meets every train in at Naganohara-Kusatsuguchi with a bus, but the last, and the last bus with the last train out", () => {
    const buses = dep(`${NK}>${HUB}`).times;
    for (const k of [`takasaki>${NK}`, `ueno>${NK}`]) for (const at of dep(k).inAt) {
      const bus = buses.find((t) => t >= at);
      if (at === hm("21:58")) expect(bus, k).toBeUndefined();
      else expect(bus! - at, `${k} in at ${clock(at)}`).toBeLessThanOrEqual(15);
    }
    // The 19:50 from the terminal, in at 20:15, for the 20:33 to Takasaki.
    expect([clock(dep(`${HUB}>${NK}`).inAt.at(-1)!), clock(dep(`${NK}>takasaki`).times.at(-1)!)]).toEqual(["20:15", "20:33"]);
  });

  it("says in the notes what the fares leave out", () => {
    const note = (from: string, to: string) => kusatsu.edges.find((e) => e.from === from && e.to === to)!.note!;
    expect(note("ueno", NK)).toMatch(/Every seat is reserved/);
    expect(note("ueno", NK)).toMatch(/regular season/);
    expect(note("ueno", NK)).toMatch(/¥200 less in the quiet season/);
    expect(note(NK, "takasaki")).toMatch(/13:07/);
    expect(note(NK, "takasaki")).toMatch(/15:43/);
    expect(note(NK, "takasaki")).toContain("no through train between 16:39 and 20:33 (the 17:52 and 19:18 need a change at Shin-Maebashi)");
    expect(note("takasaki", "nagano")).toContain("with a gap of up to about 75 minutes in the late morning");
    expect(note("takasaki", "nagano")).not.toContain("through the day");
    expect(note(NK, HUB)).toMatch(/can't be booked/);
    expect(note(NK, HUB)).toMatch(/IC card/);
    expect(note(HUB, NK)).toMatch(/19:50/);
    expect(note("tokyo", "takasaki")).toMatch(/Unreserved/);
    for (const [a, b] of [[NK, HUB], [HUB, NK]]) expect(note(a, b), `${a} → ${b}`).toMatch(/highway bus/);
  });

  // JR East's pass page refused an automated read and no other page from JR
  // confirmed the area (a prefecture page of 2024 says the train is covered):
  // left out, so no saving is claimed, as with Kawagoe.
  it("keeps Kusatsu's stations out of the Tokyo Wide Pass until its area is confirmed", () => {
    const stationsOf = RAIL_PASSES.find((p) => p.id === "tokyo-wide-3")!.coverage.stations!;
    for (const id of own) expect(stationsOf, id).not.toContain(id);
  });

  it("is in the transit seed's SQL", () => {
    const sql = transitSeedSql(networks, stations, edges);
    for (const id of own) expect(sql, id).toContain(`('${id}', `);
    expect(sql).toContain(`('takasaki', '${NK}', '${LOCAL}', 'rail', 'jr-east', 63.1, 86, 1230, 18,`);
    expect(sql).toContain(`('${NK}', '${HUB}', '${BUS}', 'bus', 'jr-bus-kanto', null, 25, 900, 24,`);
  });
});

describe("a day trip to Kusatsu from Tokyo", () => {
  const date = "2027-01-20";
  it("leaves the terminal by the last bus that meets the last train out, 19:50", () => {
    const move = dayTrip(date);
    expect(move.leaveByMin).toBe(hm("19:50"));
    expect(leaveByMin(travelAround("tokyo-city", null, CITY, trains, date), CITY)).toBe(hm("19:50"));
    expect(LAST_DEPARTURE_MIN[CITY]).toBeUndefined();
    // Leaving Tokyo at 9:00: the 10:44 from Takasaki, in at 12:05, and the 12:12 bus, in at 12:37.
    expect(clock(arrivalMin(hm("9:00"), move))).toBe("12:37");
  });

  it("ends every visit in time for it, and warns when one pinned late would miss it", () => {
    const move = dayTrip(date);
    for (const pace of PACES) {
      const d = planDay({ date, cityId: CITY, places: inputs, travel: travelFromGraph(g), move, onlyDay: true, traveller: { ...trav, pace, interestTags: [] } } as never);
      expect(d.items.map((i) => i.placeId), pace).toContain("kus-yubatake");
      for (const i of d.items) expect(i.startMin! + i.durationMin!, `${pace} ${i.placeId}`).toBeLessThanOrEqual(lastRideEndBy(move.leaveByMin, input(i.placeId), date));
    }
    const bath = input("kus-shirahata-no-yu");
    expect(lastRideAt(move.leaveByMin, bath, date)).toBe(hm("19:50"));
    const late = planDay({ date, cityId: CITY, places: inputs, travel: travelFromGraph(g), move, onlyDay: true, locked: [{ placeId: bath.id, startMin: hm("19:30"), durationMin: 30 }],
      traveller: { ...trav, pace: "standard", interestTags: [] } } as never);
    expect(late.warnings).toContain(copy.plan.warnings.missesLastRide(bath.name, "19:50"));
    // Someone sleeping in Kusatsu isn't held to it.
    const stay = planDay({ date, cityId: CITY, places: inputs, travel: travelFromGraph(g), onlyDay: true, locked: [{ placeId: bath.id, startMin: hm("19:30"), durationMin: 30 }],
      traveller: { ...trav, pace: "standard", interestTags: [] } } as never);
    expect(stay.warnings.join(" ")).not.toContain("last ride");
  });
});

describe("Kusatsu's places", () => {
  const day = (date: string, bed: string, pace: (typeof PACES)[number], places: PlaceInput[] = inputs) => planDay({
    date, cityId: CITY, places, travel: travelFromGraph(g, { mobility: [] }), locked: [], bookedPlaceIds: [], onlyDay: true,
    ...(bed === CITY ? {} : { move: travelAsMove(travelAround(bed, null, CITY, trains, date), CITY, trains)! }),
    traveller: { ...trav, mobility: [], pace, interestTags: [] },
  } as never);
  const ids = (d: ReturnType<typeof day>) => d.items.map((i) => i.placeId);
  const closedOn = (id: string, date: string) => hardFilter(input(id),
    { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1],
    { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set() } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("has 8, each at the bus terminal and reached from it", () => {
    expect(mine.map((x) => x.id).sort()).toEqual([
      "kus-gozanoyu", "kus-kosenji", "kus-netsunoyu", "kus-otakinoyu", "kus-sainokawara-park", "kus-sainokawara-rotenburo", "kus-shirahata-no-yu", "kus-yubatake",
    ]);
    for (const p of mine) {
      expect(g.stations.has(p.station!), p.id).toBe(true);
      expect(route(g, HUB, p.station!) ?? p.station === HUB, p.id).toBeTruthy();
    }
  });

  it("keeps each place's station, walk and adult price", () => {
    const got = Object.fromEntries(mine.map((p) => [p.id, [p.station, p.walk, p.cost]]));
    expect(got).toEqual({
      "kus-yubatake": [HUB, 5, 0], "kus-netsunoyu": [HUB, 5, 700], "kus-shirahata-no-yu": [HUB, 5, 0], "kus-gozanoyu": [HUB, 5, 900],
      "kus-kosenji": [HUB, 3, 0], "kus-otakinoyu": [HUB, 12, 1200], "kus-sainokawara-park": [HUB, 15, 0], "kus-sainokawara-rotenburo": [HUB, 20, 800],
    });
  });

  it("keeps the two baths without a lift from a wheelchair, and no one else from anything", () => {
    const skips = Object.fromEntries(mine.map((p) => [p.id, p.skipIf ?? []]));
    expect(skips).toEqual({
      "kus-yubatake": [], "kus-netsunoyu": [], "kus-shirahata-no-yu": [], "kus-gozanoyu": ["wheelchair", "step_free"],
      "kus-kosenji": [], "kus-otakinoyu": [], "kus-sainokawara-park": [], "kus-sainokawara-rotenburo": ["wheelchair", "step_free"],
    });
  });

  it("opens each tip with the stored adult price, or Free", () => {
    for (const p of mine) expect(p.tip.startsWith(p.cost === 0 ? "Free" : `¥${p.cost.toLocaleString("en-US")},`), p.id).toBe(true);
  });

  it("keeps every place inside the onsen town, within 1.5 km of the terminal", () => {
    for (const p of mine) {
      expect(Math.abs(p.lat - 36.6209) * 111, p.id).toBeLessThan(1.5);
      expect(Math.abs(p.lon - 138.5964) * 89, p.id).toBeLessThan(1.5);
    }
  });

  // Last entry stored as closing; the shortest (winter) hours with hoursVary.
  it("stores the shortest hours, to the last entry, and the show's afternoon times", () => {
    const hours = (id: string) => [seed(id).opens, seed(id).closes, seed(id).hoursVary ?? false];
    expect(hours("kus-otakinoyu")).toEqual(["09:00", "20:00", false]);
    expect(hours("kus-gozanoyu")).toEqual(["08:00", "20:30", true]);
    expect(hours("kus-sainokawara-rotenburo")).toEqual(["09:00", "19:30", true]);
    expect(hours("kus-shirahata-no-yu")).toEqual(["08:00", "23:00", false]);
    // As Kabuki-za and the Kagura night: the first show's start to the last show's end.
    expect(hours("kus-netsunoyu")).toEqual(["15:30", "17:00", false]);
    for (const id of ["kus-yubatake", "kus-sainokawara-park", "kus-kosenji"]) expect(hours(id), id).toEqual([undefined, undefined, false]);
  });

  // Written out by hand: every second Wednesday of 2027 (the bath's notice of
  // 26 July 2026: 「毎月第二水曜日」, 17:00 with last entry 16:30).
  const SECOND_WEDNESDAYS = ["2027-01-13", "2027-02-10", "2027-03-10", "2027-04-14", "2027-05-12", "2027-06-09", "2027-07-14", "2027-08-11", "2027-09-08", "2027-10-13", "2027-11-10", "2027-12-08"];
  it("holds no closed days, and the open-air bath's short second Wednesdays of 2027", () => {
    const closures = Object.fromEntries(mine.map((p) => [p.id, [p.closedWeekdays ?? [], p.closedDates ?? [], p.closedYearly ?? []]]));
    for (const p of mine) expect(closures[p.id], p.id).toEqual([[], [], []]);
    expect(seed("kus-sainokawara-rotenburo").datedHours).toEqual(SECOND_WEDNESDAYS.map((date) => ({ date, opens: "09:00", closes: "16:30" })));
    for (const p of mine) if (p.id !== "kus-sainokawara-rotenburo") expect(p.datedHours, p.id).toBeUndefined();
    expect(hoursOn(input("kus-sainokawara-rotenburo"), "2027-01-13").closesAt).toBe("16:30");
    expect(hoursOn(input("kus-sainokawara-rotenburo"), "2027-01-20").closesAt).toBe("19:30");
    for (const p of mine) for (const d of ["2027-01-01", "2027-01-13", "2027-08-11", "2027-12-31"]) expect(closedOn(p.id, d), `${p.id} ${d}`).toBe(false);
  });

  it("plans a stay's day around the Yubatake, and the show only inside the afternoon shows' hour and a half", () => {
    for (const date of ["2027-01-20", "2027-01-13", "2027-08-11"]) for (const bed of [CITY, "tokyo-city"]) for (const pace of PACES) {
      const d = day(date, bed, pace);
      const got = ids(d);
      const why = `${date} ${bed} ${pace}`;
      expect(got, why).toContain("kus-yubatake");
      // From Tokyo the trains take over three hours each way, so a relaxed day trip may hold the Yubatake alone.
      expect(got.length, why).toBeGreaterThan(bed === CITY ? 2 : 0);
      for (const i of d.items) {
        const h = hoursOn(input(i.placeId), date);
        if (h.opensAt) expect(i.startMin!, `${why} ${i.placeId}`).toBeGreaterThanOrEqual(hm(h.opensAt));
        if (h.closesAt) expect(i.startMin! + i.durationMin!, `${why} ${i.placeId}`).toBeLessThanOrEqual(hm(h.closesAt));
      }
    }
  });

  it("never says the show closes before a pinned 16:30 show ends", () => {
    const d = planDay({ date: "2027-01-20", cityId: CITY, places: inputs, travel: travelFromGraph(g), onlyDay: true, locked: [{ placeId: "kus-netsunoyu", startMin: hm("16:30"), durationMin: 30 }],
      traveller: { ...trav, pace: "standard", interestTags: [] } } as never);
    expect(d.items.find((i) => i.placeId === "kus-netsunoyu")?.startMin).toBe(hm("16:30"));
    // Nothing says it closes before the visit ends (it did while 16:30 was stored as closing).
    expect(d.warnings.join(" ")).not.toMatch(/closes/);
  });

  it("says in the tips what Bento does where a page's rule and the plan differ", () => {
    expect(seed("kus-netsunoyu").tip).toContain("Bento keeps only the afternoon free for it, not a show's time: shows start at 15:30, 16:00 and 16:30, so arrive for one of those.");
    expect(seed("kus-netsunoyu").tip).not.toContain("Bento plans one of");
    expect(seed("kus-otakinoyu").tip).toContain("no regular closing day, though it shuts now and then for maintenance");
    expect(seed("kus-otakinoyu").tip).not.toMatch(/biggest|every day of the year/);
    expect(seed("kus-sainokawara-rotenburo").tip).toContain("On those days Bento plans from 9:00 all year");
    expect(seed("kus-netsunoyu").tip).toContain("three in the morning, half an hour later from December to February");
    expect(seed("kus-sainokawara-rotenburo").tip).toContain("second Wednesday");
    expect(seed("kus-sainokawara-rotenburo").tip).toContain("Bento plans your visit to end by the last entry");
    for (const id of ["kus-otakinoyu", "kus-gozanoyu", "kus-sainokawara-rotenburo"]) {
      expect(seed(id).tip, id).toContain("Tattoos are allowed");
      expect(seed(id).tip, id).toContain("¥2,100");
      expect(seed(id).tip, id).toContain("Bento's day totals count each bath at its own price, not the pass.");
    }
    expect(seed("kus-shirahata-no-yu").tip).toContain("cleaning");
    expect(seed("kus-shirahata-no-yu").tip).toContain("locals");
  });

  it("is in the places seed's SQL", () => {
    const sql = placesSeedSql(allPlaces);
    expect(sql).toContain(`-- ${CITY} · 8 records`);
    for (const p of mine) expect(sql, p.id).toContain(`('${p.id}', '${CITY}', `);
  });

  // Dated facts, each with the day to read its page again.
  const today = new Date().toISOString().slice(0, 10);
  it("has the trains' and buses' times read again before 12 March 2027", () => {
    expect(today < "2027-03-01", "The JR times (January 2027 edition, to 12 March) and JR Bus Kanto's (from 26 December 2026) end with JR's March 2027 timetable: read timetables.jreast.co.jp for Naganohara-Kusatsuguchi and jrbuskanto.co.jp's Kusatsu Kogen Line, then update engine/timed-rides.ts and transit/seed/kusatsu.ts").toBe(true);
  });

  it("has Mount Shirane looked at again before the road over it opens in spring", () => {
    expect(mine.some((p) => /shirane|yugama/i.test(`${p.id} ${p.name}`))).toBe(false);
    expect(today < "2027-04-01", "Mount Shirane and Yugama are left out: Moto-Shirane's alert level went to 2 on 31 December 2026 and route 292 is shut for the winter. Read JMA's page for Kusatsu-Shiranesan and kusatsu-onsen.ne.jp's notices before the road opens, then decide in places/seed/kusatsu.ts").toBe(true);
  });

  it("has 2028's short second Wednesdays added before they are needed", () => {
    expect(seed("kus-sainokawara-rotenburo").datedHours!.at(-1)!.date.slice(0, 4)).toBe("2027");
    expect(today < "2027-11-01", "The Sainokawara open-air bath's short second Wednesdays stop at 2027: read onsen-kusatsu.com/news/ and add 2028's to places/seed/kusatsu.ts").toBe(true);
  });
});
