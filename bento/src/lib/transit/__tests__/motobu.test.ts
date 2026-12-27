import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as north from "../seed/okinawa-north";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { hardFilter } from "@/lib/engine/filter";
import { savedDayProblems } from "@/lib/engine/fit";
import { planDay } from "@/lib/engine/schedule";
import { cityTrainMinutes, lastRideAt, travelDayMoves } from "@/lib/engine/travel-day";
import { travelFromGraph } from "@/lib/engine/travel";
import { copy } from "@/copy";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "okinawa-north.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("okinawa-north.ts", () => {
  it("is registered, and Motobu's stays start at Kinen-koen-mae", () => {
    expect(networks.map((n) => n.file)).toContain("okinawa-north.ts");
    expect(north.stations.every((s) => s.cityId === "motobu")).toBe(true);
    expect([CITY_HUBS.motobu, hubFor("motobu", g)]).toEqual(["kinen-koen-mae", "kinen-koen-mae"]);
  });

  it("each Yanbaru Express ride is one leg at the fare triangle's fare, both ways", () => {
    // [from, to, fare, minutes there, back, stops there, back]: the slowest
    // bus each way (time-d / time-u, from 1 November 2025; fares 251101). The
    // buses back skip stop 6, Omoromachi Ekimae.
    const rides: [string, string, number, number, number, number, number][] = [
      ["kenchomae", "kinen-koen-mae", 1900, 130, 137, 23, 22],
      ["naha-airport", "kinen-koen-mae", 2000, 140, 156, 24, 23],
      ["kenchomae", "nakijin-castle-entrance", 2000, 147, 154, 27, 26],
      ["naha-airport", "nakijin-castle-entrance", 2100, 157, 172, 28, 27],
      ["kinen-koen-mae", "nakijin-castle-entrance", 300, 17, 17, 4, 4],
    ];
    for (const [a, b, fare, there, back, stopsThere, stopsBack] of rides) {
      for (const [x, y, min, stops] of [[a, b, there, stopsThere], [b, a, back, stopsBack]] as const) {
        const r = route(g, x, y)!;
        expect([r.legs.length, r.legs[0].operator, r.fareJpy, r.fareKind, r.minutes, r.legs[0].stops], `${x} → ${y}`).toEqual([1, "yanbaru-express", fare, "exact", min, stops]);
      }
    }
  });

  it("each ride to Kouri Island is one leg at its published fare", () => {
    // TK06's table of 24 July 2026; the airport line and the Three Islands
    // line from 1 November 2025: the slowest bus each way.
    const rides: [string, string, string, number, number, number][] = [
      ["kenchomae", "kouri-sorahashi", "tokyo-bus", 2500, 150, 3], ["kouri-sorahashi", "kenchomae", "tokyo-bus", 2500, 150, 3],
      ["naha-airport", "kouri-sorahashi", "tokyo-bus", 2500, 135, 2], ["kouri-sorahashi", "naha-airport", "tokyo-bus", 2500, 135, 2],
      ["kenchomae", "nakijin-village-office", "yanbaru-express", 1800, 155, 29], ["nakijin-village-office", "kenchomae", "yanbaru-express", 1800, 162, 28],
      ["naha-airport", "nakijin-village-office", "yanbaru-express", 1900, 165, 30], ["nakijin-village-office", "naha-airport", "yanbaru-express", 1900, 180, 29],
      ["kinen-koen-mae", "nakijin-village-office", "yanbaru-express", 450, 25, 6], ["nakijin-village-office", "kinen-koen-mae", "yanbaru-express", 450, 25, 6],
      ["nakijin-castle-entrance", "nakijin-village-office", "yanbaru-express", 250, 8, 2], ["nakijin-village-office", "nakijin-castle-entrance", "yanbaru-express", 250, 8, 2],
      ["nakijin-village-office", "kouri-sorahashi", "yanbaru-express", 400, 15, 5], ["kouri-sorahashi", "nakijin-village-office", "yanbaru-express", 400, 15, 5],
      ["nakijin-village-office", "tokei-hama", "yanbaru-express", 500, 20, 6], ["nakijin-village-office", "kouri-ocean-tower-stop", "yanbaru-express", 550, 25, 7],
      ["kouri-sorahashi", "tokei-hama", "yanbaru-express", 200, 5, 1], ["tokei-hama", "kouri-ocean-tower-stop", "yanbaru-express", 200, 5, 1],
      ["kouri-ocean-tower-stop", "kouri-sorahashi", "yanbaru-express", 200, 5, 1], ["kouri-sorahashi", "kouri-ocean-tower-stop", "yanbaru-express", 200, 10, 2],
      ["tokei-hama", "kouri-sorahashi", "yanbaru-express", 200, 10, 2],
    ];
    for (const [a, b, op, fare, min, stops] of rides) {
      const r = route(g, a, b)!;
      expect([r.legs.length, r.legs[0].operator, r.fareJpy, r.fareKind, r.minutes, r.legs[0].stops], `${a} → ${b}`).toEqual([1, op, fare, "exact", min, stops]);
    }
  });

  it("runs the island loop one way: the tower back to Heart Rock's stop goes round by Sorahashi", () => {
    expect(north.edges.some((x) => x.from === "kouri-ocean-tower-stop" && x.to === "tokei-hama")).toBe(false);
    expect(route(g, "kouri-ocean-tower-stop", "tokei-hama")!.legs.map((l) => l.to.id)).toContain("kouri-sorahashi");
    // Ten minutes riding, and half an hour for the change.
    expect(route(g, "kouri-ocean-tower-stop", "tokei-hama")!.minutes).toBe(40);
  });

  it("says how rarely the Kouri buses run, and when the last ones leave", () => {
    const note = (from: string, to: string) => north.edges.find((x) => x.from === from && x.to === to)!.note!;
    expect(note("kenchomae", "kouri-sorahashi")).toMatch(/two a day[^.]*9:10[^.]*11:00/i);
    expect(note("kouri-sorahashi", "kenchomae")).toMatch(/15:35[^.]*17:05/);
    expect(note("nakijin-village-office", "kouri-sorahashi")).toMatch(/weekends/);
    expect(note("kouri-sorahashi", "nakijin-village-office")).toMatch(/18:10[^.]*too late[^.]*16:30/);
    expect(note("kenchomae", "kouri-sorahashi")).toMatch(/¥1,800/);
  });

  it("Naha to Motobu is the bus from Kenchomae, and back", () => {
    for (const [a, b, min] of [["naha", "motobu", 130], ["motobu", "naha", 137]] as const) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.legs.map((l) => l.mode), r.minutes, r.fareJpy], `${a} → ${b}`).toEqual([["bus"], min, 1900]);
    }
  });

  it("says where to board only on the way out, and names the last bus as Yanbaru Express's own", () => {
    const note = (from: string, to: string) => north.edges.find((x) => x.from === from && x.to === to)!.note!;
    expect(note("kenchomae", "kinen-koen-mae")).toMatch(/Board at Kencho-kitaguchi/);
    expect(note("naha-airport", "kinen-koen-mae")).toMatch(/stop 1/);
    for (const to of ["kenchomae", "naha-airport"]) {
      expect(note("kinen-koen-mae", to)).toMatch(/last Yanbaru Express bus[^.]*17:15/);
      expect(note("nakijin-castle-entrance", to)).toMatch(/last Yanbaru Express bus[^.]*16:58/);
      for (const from of ["kinen-koen-mae", "nakijin-castle-entrance"]) expect(note(from, to)).not.toMatch(/Kencho-kitaguchi|stop 1\b/);
    }
  });

  it("changes no journey between other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "motobu");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Motobu's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const traveller = { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1];
  const closedOn = (id: string, date: string) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }), traveller, {
    date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set(),
  } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("has ten, each at a Motobu stop but Junglia", () => {
    const mine = allPlaces.filter((x) => x.city === "motobu");
    expect(mine.map((x) => x.id).sort()).toEqual(["mtb-bise-fukugi", "mtb-churaumi-aquarium", "mtb-dream-center", "mtb-junglia", "mtb-kouri-beach", "mtb-kouri-heart-rock", "mtb-kouri-ocean-tower", "mtb-nakijin-castle", "mtb-oceanic-culture-museum", "mtb-okichan-theater"]);
    const ids = new Set(north.stations.map((s) => s.id));
    for (const x of mine) if (x.id !== "mtb-junglia") expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the official pages", () => {
    const aq = p("mtb-churaumi-aquarium");
    expect([aq.cost, aq.opens, aq.closes, aq.hoursVary, aq.station, aq.walk]).toEqual([2180, "08:30", "18:30", true, "kinen-koen-mae", 10]);
    expect(aq.tip).toMatch(/17:30/);
    expect(aq.tip).toMatch(/17:15/);
    const castle = p("mtb-nakijin-castle");
    expect([castle.cost, castle.opens, castle.closes, castle.hoursVary, castle.station]).toEqual([1000, "08:00", "18:00", true, "nakijin-castle-entrance"]);
    expect(castle.tip).toMatch(/17:30/);
    expect(castle.tip).toMatch(/last Yanbaru Express bus[^.]*16:58/);
    const bise = p("mtb-bise-fukugi");
    expect([bise.cost, bise.opens, bise.station]).toEqual([0, undefined, "kinen-koen-mae"]);
  });

  it("keeps the facts read for Ocean Expo Park and Kouri", () => {
    const facts = (id: string) => [p(id).cost, p(id).opens, p(id).closes, p(id).station];
    expect(facts("mtb-dream-center")).toEqual([760, "08:30", "17:30", "kinen-koen-mae"]);
    expect(facts("mtb-oceanic-culture-museum")).toEqual([190, "08:30", "17:30", "kinen-koen-mae"]);
    expect(facts("mtb-okichan-theater")).toEqual([0, "08:30", "17:30", "kinen-koen-mae"]);
    expect(facts("mtb-kouri-ocean-tower")).toEqual([1000, "10:00", "18:00", "kouri-ocean-tower-stop"]);
    expect(facts("mtb-kouri-beach")).toEqual([0, undefined, undefined, "kouri-sorahashi"]);
    expect(facts("mtb-kouri-heart-rock")).toEqual([0, undefined, undefined, "tokei-hama"]);
  });

  it("shuts the garden and the museum on Wednesdays, the aquarium never", () => {
    // 6 January and 5 May 2027 are Wednesdays, the second a holiday, so the
    // next weekday shuts too.
    for (const id of ["mtb-dream-center", "mtb-oceanic-culture-museum"]) {
      expect(["2027-01-06", "2027-05-06", "2027-01-07"].map((d) => closedOn(id, d)), id).toEqual([true, true, false]);
    }
    expect(closedOn("mtb-churaumi-aquarium", "2027-01-06")).toBe(false);
  });

  it("keeps the facts read for Junglia, with no bus to it from Motobu", () => {
    const j = p("mtb-junglia");
    expect([j.cost, j.opens, j.closes, j.hoursVary, j.station]).toEqual([8800, "10:00", "17:00", true, null]);
    expect(j.tip).toMatch(/¥4,950 from 13:00/);
    expect(j.tip).toMatch(/residents pay ¥6,930 with proof of address/);
    expect(j.tip).toMatch(/car or taxi/);
    // The planner knows no ride to it, so the tip has to say how to get home.
    expect(j.tip).toMatch(/On a day trip from Naha, take the direct buses both ways/);
    // As "popculture" it was picked for packed days, then dropped with others.
    expect(j.tags).toEqual(["nature"]);
    expect(j.tip).toMatch(/last two back leave 30 and 90 minutes after the usual 17:00[^.]*can fill up/);
  });

  it("shuts Junglia on the Mondays its calendar names, not on the ones it opens", () => {
    for (const d of ["2027-01-18", "2027-01-25", "2027-02-01", "2027-02-08", "2027-03-01", "2027-03-08", "2027-03-15", "2027-04-05", "2027-04-12", "2027-04-19", "2027-04-26"]) expect(closedOn("mtb-junglia", d), d).toBe(true);
    for (const d of ["2027-01-04", "2027-01-11", "2027-02-15", "2027-02-22", "2027-03-22", "2027-03-29", "2027-01-19", "2027-05-03"]) expect(closedOn("mtb-junglia", d), d).toBe(false);
    // Not published yet: shut by the park's own rule, a Monday that is no holiday.
    for (const d of ["2027-05-10", "2027-05-31", "2027-06-28"]) expect(closedOn("mtb-junglia", d), d).toBe(true);
  });

  it("leaves the dolphin show out while it is off, 4 to 9 January 2027", () => {
    expect(["2027-01-03", "2027-01-04", "2027-01-09", "2027-01-10"].map((d) => closedOn("mtb-okichan-theater", d))).toEqual([false, true, true, false]);
  });

  it("none of the others is closed on an ordinary day or over New Year", () => {
    for (const id of ["mtb-churaumi-aquarium", "mtb-nakijin-castle", "mtb-bise-fukugi", "mtb-kouri-ocean-tower", "mtb-kouri-beach", "mtb-kouri-heart-rock"]) {
      for (const d of ["2027-01-01", "2027-01-06", "2027-03-17"]) expect(closedOn(id, d), `${id} ${d}`).toBe(false);
    }
  });
});

describe("a day trip to Motobu from Naha", () => {
  const places = allPlaces.filter((x) => x.city === "motobu").map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
  const route2 = [{ cityId: "naha", nights: 3 }, { cityId: "motobu", nights: 0 }];
  const move = travelDayMoves("2027-05-10", "2027-05-13", route2, cityTrainMinutes(g))("2027-05-11", "motobu")!;
  const travel = travelFromGraph(g);
  // The same bus: 16:58 at the castle's entrance stop, 17:15 at the hub.
  // From Kouri, the last connection anywhere: 16:30 at Sorahashi, 16:15 at
  // the tower, 16:10 at Tokei-hama.
  const LAST: Record<string, number> = { "mtb-nakijin-castle": 16 * 60 + 58, "mtb-kouri-beach": 16 * 60 + 30, "mtb-kouri-ocean-tower": 16 * 60 + 15, "mtb-kouri-heart-rock": 16 * 60 + 10 };
  const busAt = (id: string) => LAST[id] ?? 17 * 60 + 15;
  it("knows the last useful bus from each stop, for a day trip and for someone staying in Motobu", () => {
    for (const id of Object.keys(LAST)) {
      const at = (leaveBy?: number) => lastRideAt(leaveBy, places.find((x) => x.id === id)!, "2027-01-20");
      // The castle has later local buses (65, 66) for someone staying.
      expect([at(17 * 60 + 15), at()], id).toEqual([LAST[id], id === "mtb-nakijin-castle" ? Infinity : LAST[id]]);
    }
    expect(lastRideAt(undefined, places.find((x) => x.id === "mtb-churaumi-aquarium")!, "2027-01-20")).toBe(Infinity);
  });

  it("strands nobody who stays in Motobu, planned or saved", () => {
    const traveller = { pace: "relaxed", interestTags: [], energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, excludes: [], mobility: [], budgetBand: null } as const;
    const far = places.filter((x) => x.id.startsWith("mtb-kouri-"));
    for (const dayStartMin of [undefined, 13 * 60, 15 * 60]) {
      const d = planDay({ date: "2027-05-11", cityId: "motobu", places: far, travel, traveller: { ...traveller, excludes: [], mobility: [], interestTags: [] }, ...(dayStartMin == null ? {} : { dayStartMin, startNamed: true }) });
      for (const i of d.items) expect(i.endMin + walk(i.placeId), `${dayStartMin} ${i.placeId}`).toBeLessThanOrEqual(busAt(i.placeId));
    }
    const tower = places.find((x) => x.id === "mtb-kouri-ocean-tower")!;
    const saved = savedDayProblems({ date: "2027-05-11", places: new Map([[tower.id, tower]]), traveller: { ...traveller, excludes: [], mobility: [], interestTags: [] }, items: [{ placeId: tower.id, startMin: 16 * 60, durationMin: 60 }] });
    expect(saved[0]).toContain(copy.plan.fit.missesLastRide("16:15"));
    // Pinned late: kept, with the warning.
    const pinned = planDay({ date: "2027-05-11", cityId: "motobu", places: far, travel, traveller: { ...traveller, excludes: [], mobility: [], interestTags: [] }, locked: [{ placeId: tower.id, startMin: 16 * 60 }] });
    expect(pinned.warnings).toContain(copy.plan.warnings.missesLastRide(tower.name, "16:15"));
  });
  const walk = (id: string) => places.find((x) => x.id === id)!.stationWalkMin!;
  const day = (pace: "relaxed" | "standard" | "packed", crowdTolerance: number, extra: object = {}) => planDay({ date: "2027-05-11", cityId: "motobu", places, travel, move,
    traveller: { pace, interestTags: [], energy: 0.5, crowdTolerance, discovery: 0.5, excludes: [], mobility: [], budgetBand: null }, ...extra });

  it("knows the last bus back", () => {
    expect(move.leaveByMin).toBe(17 * 60 + 15);
  });

  it("chooses no stop that misses the last bus, whichever stop it leaves from", () => {
    for (const pace of ["relaxed", "standard", "packed"] as const) for (const crowd of [0.15, 0.5, 0.8]) for (const dayStartMin of [undefined, 13 * 60]) {
      const d = day(pace, crowd, dayStartMin == null ? {} : { dayStartMin, startNamed: true });
      expect(d.items.length, `${pace} ${crowd} ${dayStartMin}`).toBeGreaterThan(0);
      for (const i of d.items) expect(i.endMin + walk(i.placeId), `${pace} ${crowd} ${dayStartMin} ${i.placeId}`).toBeLessThanOrEqual(busAt(i.placeId));
    }
  });

  it("warns when a pinned castle visit misses it, though the hub's bus is later, planned or saved", () => {
    const p = places.find((x) => x.id === "mtb-nakijin-castle")!;
    // Ends 16:50; with the 15-minute walk, 17:05: after the castle stop's
    // 16:58, before the hub's 17:15.
    const d = day("packed", 0.5, { locked: [{ placeId: p.id, startMin: 16 * 60 + 20, durationMin: 30 }] });
    expect(d.warnings).toContain(copy.plan.warnings.missesLastRide(p.name, "16:58"));
    const saved = savedDayProblems({ date: "2027-05-11", places: new Map([[p.id, p]]), traveller: { pace: "packed", interestTags: [], energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, excludes: [], mobility: [], budgetBand: null }, leaveByMin: move.leaveByMin,
      items: [{ placeId: p.id, startMin: 16 * 60 + 20, durationMin: 30 }] });
    expect(saved[0]).toContain(copy.plan.fit.missesLastRide("16:58"));
  });
});
