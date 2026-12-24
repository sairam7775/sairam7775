import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as naha from "../seed/naha";
import { CITY_HUBS, fastestBetweenCities, hubFor } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
// Motobu's buses start at Naha's stations, so they leave with it.
const before = networks.filter((n) => n.file !== "naha.ts" && n.file !== "okinawa-north.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("naha.ts", () => {
  it("is registered, its stations are Naha's, and the hub is Kenchomae", () => {
    expect(networks.map((n) => n.file)).toContain("naha.ts");
    expect(naha.stations.every((s) => s.cityId === "naha")).toBe(true);
    expect([CITY_HUBS.naha, hubFor("naha", g)]).toEqual(["kenchomae", "kenchomae"]);
  });

  it("the Yui Rail gives the operator's fare and time between every pair of its seeded stations", () => {
    // yui-rail.co.jp's station pages: fare, standard minutes (read 23 Dec 2026).
    // A distance band is shown as an estimate (~¥), like every band fare.
    const ids = ["naha-airport", "asahibashi", "kenchomae", "miebashi", "makishi", "omoromachi", "shuri"];
    const published: Record<string, [number, number]> = {
      "naha-airport>asahibashi": [290, 11], "naha-airport>kenchomae": [290, 13], "naha-airport>miebashi": [320, 14], "naha-airport>makishi": [320, 16], "naha-airport>omoromachi": [320, 19], "naha-airport>shuri": [360, 27],
      "asahibashi>kenchomae": [250, 2], "asahibashi>miebashi": [250, 3], "asahibashi>makishi": [250, 5], "asahibashi>omoromachi": [290, 8], "asahibashi>shuri": [320, 16],
      "kenchomae>miebashi": [250, 1], "kenchomae>makishi": [250, 3], "kenchomae>omoromachi": [250, 6], "kenchomae>shuri": [320, 14],
      "miebashi>makishi": [250, 2], "miebashi>omoromachi": [250, 5], "miebashi>shuri": [320, 13],
      "makishi>omoromachi": [250, 3], "makishi>shuri": [290, 11], "omoromachi>shuri": [290, 8],
    };
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const [fare, min] = published[`${ids[i]}>${ids[j]}`];
      for (const [a, b] of [[ids[i], ids[j]], [ids[j], ids[i]]]) {
        const r = route(g, a, b)!;
        expect([r.legs.length, r.fareJpy, r.fareKind, r.minutes], `${a} → ${b}`).toEqual([1, fare, "estimate", min]);
      }
    }
  });

  it("Naha Bus 2 and 5 are one ride to Shikina-en from Kenchomae and Makishi, both ways, at the flat fare", () => {
    // daiichibus.jp, read 24 Dec 2026: ¥280 anywhere on the line; the slowest
    // bus from 9:00 to 18:00: line 2, 27 minutes there and 24 back, 12 stops;
    // line 5, 25 and 23, 11 stops.
    for (const [a, b, min, stops] of [["kenchomae", "shikinaen-mae", 27, 12], ["shikinaen-mae", "kenchomae", 24, 12], ["makishi", "shikinaen-mae", 25, 11], ["shikinaen-mae", "makishi", 23, 11]] as const) {
      const r = route(g, a, b)!;
      expect([r.legs.length, r.legs[0].operator, r.legs[0].mode, r.fareJpy, r.fareKind, r.minutes, r.legs[0].stops], `${a} → ${b}`).toEqual([1, "naha-bus", "bus", 280, "exact", min, stops]);
    }
    // From Shuri: the monorail to Makishi, then line 5.
    expect(route(g, "shuri", "shikinaen-mae")!.legs.map((l) => l.to.id)).toEqual(["makishi", "shikinaen-mae"]);
    const note = (from: string, to: string) => naha.edges.find((x) => x.from === from && x.to === to && x.operator === "naha-bus")!.note!;
    for (const near of ["kenchomae", "makishi"]) for (const [a, b] of [[near, "shikinaen-mae"], ["shikinaen-mae", near]]) expect(note(a, b)).toMatch(/pay[^.]*as you board[^.]*no change/i);
    // Each way from its own stop: the two lines leave the garden from different ones.
    expect([note("kenchomae", "shikinaen-mae"), note("makishi", "shikinaen-mae"), note("shikinaen-mae", "kenchomae"), note("shikinaen-mae", "makishi")].map((n) => n.match(/県庁前|安里（バイパス向け）|識名向け|繁多川向け/)?.[0])).toEqual(["県庁前", "安里（バイパス向け）", "識名向け", "繁多川向け"]);
  });

  it("changes no journey between other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "naha" && id !== "motobu");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Naha's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const traveller = { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1];
  const closedOn = (id: string, date: string) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }), traveller, {
    date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set(),
  } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("has nine, each at a seeded Naha station", () => {
    const mine = allPlaces.filter((x) => x.city === "naha");
    expect(mine.length).toBe(9);
    const ids = new Set(naha.stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the official pages", () => {
    expect([p("nah-shuri-castle").cost, p("nah-shuri-castle").opens, p("nah-shuri-castle").closes, p("nah-shuri-castle").hoursVary, p("nah-shuri-castle").booking ?? "none"]).toEqual([1000, "08:30", "18:00", true, "none"]);
    expect(p("nah-shuri-castle").tip).toMatch(/reserv/i);
    expect([p("nah-tamaudun").cost, p("nah-tamaudun").opens, p("nah-tamaudun").closes]).toEqual([300, "09:00", "18:00"]);
    expect([p("nah-fukushuen").cost, p("nah-fukushuen").closedWeekdays]).toEqual([200, [3]]);
    expect([p("nah-museum").cost, p("nah-museum").closedWeekdays, p("nah-museum").closedYearly]).toEqual([530, [1], ["12-29..01-03"]]);
    expect(p("nah-shuri-castle").walk).toBe(40);
    expect([p("nah-kokusai-dori").opens, p("nah-tsuboya").opens]).toEqual([undefined, undefined]);
    expect([p("nah-makishi-market").opens, p("nah-makishi-market").closes, p("nah-makishi-market").closedYearly]).toEqual(["08:00", "22:00", ["01-01..01-03"]]);
  });

  it("Shikina-en: the winter hours, Wednesdays, and the Thursday after a holiday Wednesday", () => {
    const garden = p("nah-shikinaen");
    expect([garden.cost, garden.opens, garden.closes, garden.hoursVary, garden.station, garden.walk]).toEqual([400, "09:00", "17:30", true, "shikinaen-mae", 5]);
    expect(garden.tip).toMatch(/Last entry 17:00/);
    // 5 May 2027 is a Wednesday and a holiday, 23 June Okinawa Memorial Day;
    // 13 May is an ordinary Thursday.
    expect(closedOn("nah-shikinaen", "2027-06-24")).toBe(true);
    expect(garden.tip).toMatch(/23 June/);
    expect(["2027-05-12", "2027-05-06", "2027-08-12", "2027-11-04", "2027-05-13", "2027-01-02"].map((d) => closedOn("nah-shikinaen", d))).toEqual([true, true, true, true, false, false]);
  });

  it("the planner leaves a place out on its closing days", () => {
    // The market: the fourth Sunday of the month except December.
    expect([closedOn("nah-makishi-market", "2027-01-24"), closedOn("nah-makishi-market", "2027-01-17"), closedOn("nah-makishi-market", "2027-01-02")]).toEqual([true, false, true]);
    // Obon, lunar 16–17 July: 17 and 18 August 2027.
    expect([closedOn("nah-makishi-market", "2027-08-17"), closedOn("nah-makishi-market", "2027-08-18"), closedOn("nah-makishi-market", "2027-08-19")]).toEqual([true, true, false]);
    expect([closedOn("nah-museum", "2026-12-28"), closedOn("nah-museum", "2027-01-04"), closedOn("nah-museum", "2027-01-05")]).toEqual([true, true, false]);
  });
});
