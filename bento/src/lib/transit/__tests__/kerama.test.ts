import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kerama from "../seed/kerama";
import { CITY_HUBS, hubFor, LAST_DEPARTURE_MIN, routeBetweenCities, STOP_LAST_RIDE_MIN } from "@/lib/engine/route";
import { DEPARTURES } from "@/lib/engine/timed-rides";
import { planTrip } from "@/lib/engine/trip";
import { planDay } from "@/lib/engine/schedule";
import { travelFromGraph } from "@/lib/engine/travel";
import { arrivalMin, cityTrainMinutes, lastRideEndBy, travelAround, travelAsMove, travelDayMoves } from "@/lib/engine/travel-day";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { MAINLAND } from "./whole-network";

const g = buildGraph(stations, edges);
const without = networks.filter((n) => n.file !== "kerama.ts");
const old = buildGraph(without.flatMap((n) => n.stations), without.flatMap((n) => n.edges));
const trains = cityTrainMinutes(g);
const hm = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);
const NINE = hm("9:00");
const places = (city: string) => allPlaces.filter((p) => p.city === city).map((p) => seedToPlaceInput(p, { tier: "deep", status: "verified" }));
const dayTrip = (city: string, date?: string) => travelAsMove(travelAround("naha", null, city, trains, date), city, trains)!;
const traveller = { interestTags: [], energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, excludes: [], mobility: [], budgetBand: null };

describe("kerama.ts", () => {
  it("is registered, with a hub at each island's port", () => {
    expect(networks.map((n) => n.file)).toContain("kerama.ts");
    expect([hubFor("zamami", g), CITY_HUBS.zamami, hubFor("tokashiki", g), CITY_HUBS.tokashiki]).toEqual(["zamami-port", "zamami-port", "tokashiki-port", "tokashiki-port"]);
    expect(kerama.stations.map((s) => [s.id, s.cityId])).toEqual([
      ["tomari-north", "naha"], ["zamami-port", "zamami"], ["furuzamami-bus", "zamami"], ["ama-bus", "zamami"], ["tokashiki-port", "tokashiki"], ["aharen-bus", "tokashiki"],
    ]);
  });

  it("each ride is one leg at the village's fare and time, both ways", () => {
    const rides: [string, string, number, number][] = [
      ["tomari-north", "zamami-port", 3950, 70],
      ["tomari-north", "tokashiki-port", 3300, 40],
      ["zamami-port", "furuzamami-bus", 300, 10],
      ["tokashiki-port", "aharen-bus", 400, 15],
    ];
    for (const [a, b, fare, min] of rides) for (const [x, y] of [[a, b], [b, a]]) {
      const r = route(g, x, y)!;
      expect([r.legs.length, r.fareJpy, r.fareKind, r.minutes], `${x} → ${y}`).toEqual([1, fare, "exact", min]);
    }
  });

  it("Naha to each island is the monorail, the walk to the quay and the fast boat", () => {
    for (const city of ["zamami", "tokashiki"]) {
      expect(routeBetweenCities("naha", city, g)!.legs.map((l) => l.mode), city).toHaveLength(3);
      expect(routeBetweenCities("naha", city, g)!.legs.slice(1).map((l) => l.mode), city).toEqual(["walk", "ferry"]);
      expect(routeBetweenCities(city, "naha", g)!.legs.map((l) => l.mode)[0], city).toBe("ferry");
    }
  });

  it("says what the fare and the time leave out", () => {
    const note = (from: string, to: string) => kerama.edges.find((e) => e.from === from && e.to === to)!.note!;
    for (const to of ["zamami-port", "tokashiki-port"]) for (const n of [note("tomari-north", to), note(to, "tomari-north")]) {
      expect(n).toMatch(/¥100 island tax/);
      expect(n).toMatch(/[Bb]ook/);
      expect(n).toMatch(/8:00/);
    }
    expect(note("tokashiki-port", "tomari-north")).toMatch(/6 February 2027/);
    expect(note("zamami-port", "tomari-north")).toMatch(/16:20/);
  });

  it("changes no journey between other cities", () => {
    const sign = (graph: typeof g, a: string, b: string) => { const r = routeBetweenCities(a, b, graph); return r && [r.minutes, r.fareJpy, r.legs.map((l) => l.line)]; };
    for (const a of ["tokyo-city", "osaka-city", ...MAINLAND.slice(0, 2)]) for (const b of ["naha", "motobu", "ishigaki", "miyakojima", "fukuoka-city"]) {
      expect(sign(g, a, b), `${a} ${b}`).toEqual(sign(old, a, b));
      expect(sign(g, b, a), `${b} ${a}`).toEqual(sign(old, b, a));
    }
  });
});

describe("a day trip to the Kerama Islands", () => {
  it("takes the 9:00 boat, and arrives when it does", () => {
    expect([arrivalMin(NINE, dayTrip("tokashiki")), arrivalMin(NINE, dayTrip("zamami"))]).toEqual([hm("9:40"), hm("10:10")]);
  });

  // Each stop's last bus that meets the last boat Bento plans on.
  const LAST_BUS = { "furuzamami-bus": hm("14:35"), "aharen-bus": hm("16:00") } as const;

  it("counts an outlying beach's last bus from the bus itself", () => {
    const at = (city: string, stop: string) => lastRideEndBy(dayTrip(city).leaveByMin, { nearestStation: stop, stationWalkMin: 0 }, "2027-01-20");
    expect(at("zamami", "furuzamami-bus")).toBe(LAST_BUS["furuzamami-bus"]);
    expect(at("tokashiki", "aharen-bus")).toBe(LAST_BUS["aharen-bus"]);
  });

  it.each([["zamami", "zam-furuzamami-beach"], ["tokashiki", "tok-aharen-beach"]])("%s: goes to its main beach and leaves in time, at every pace", (city, beach) => {
    for (const date of ["2027-01-10", "2027-01-20", "2027-02-06", "2027-02-20", "2027-05-12"]) for (const pace of ["relaxed", "standard", "packed"] as const) {
      const move = dayTrip(city, date);
      const d = planDay({ date, cityId: city, places: places(city), travel: travelFromGraph(g), move, onlyDay: true, traveller: { ...traveller, pace } });
      const why = `${city} ${date} ${pace}`;
      expect(d.items.map((i) => i.placeId), why).toContain(beach);
      for (const i of d.items) {
        const p = places(city).find((x) => x.id === i.placeId)!;
        expect(i.startMin! + i.durationMin!, `${why} ${i.placeId}`).toBeLessThanOrEqual(lastRideEndBy(move.leaveByMin, p, date));
      }
      expect(d.warnings.join(" "), why).not.toMatch(/last of the day|last ride/);
    }
  });
});

describe("the boats and buses nobody may miss", () => {
  it("are the villages' own last ones", () => {
    // Queen Zamami's and the Marine Liner's January and February 2027 times.
    expect(DEPARTURES["zamami-port>tomari-north"]).toMatchObject({ times: [hm("10:00"), hm("16:00")] });
    expect(DEPARTURES["tokashiki-port>tomari-north"]).toMatchObject({ times: [hm("10:00"), hm("17:00")] });
    expect([dayTrip("zamami").leaveByMin, dayTrip("tokashiki").leaveByMin]).toEqual([hm("15:30"), hm("16:30")]);
    expect([LAST_DEPARTURE_MIN.zamami, LAST_DEPARTURE_MIN.tokashiki]).toEqual([undefined, undefined]);
    // For someone sleeping there: the winter timetables' last bus back.
    expect([STOP_LAST_RIDE_MIN["furuzamami-bus"], STOP_LAST_RIDE_MIN["aharen-bus"]]).toEqual([hm("16:45"), hm("16:00")]);
    expect(lastRideEndBy(undefined, { nearestStation: "aharen-bus", stationWalkMin: 0 }, "2027-01-20")).toBe(hm("16:00"));
  });

  it("follow 6 February's own timetable in every planner", () => {
    // The afternoon boat leaves at 15:00 that day, not 16:00.
    for (const [start, on, at] of [["2027-02-04", "2027-02-05", "16:40"], ["2027-02-05", "2027-02-06", "15:40"]]) {
      const cities = [{ cityId: "ishigaki", nights: 1 }, { cityId: "tokashiki", nights: 2 }];
      const move = travelDayMoves(start, null, cities, trains)(on, "tokashiki")!;
      expect(arrivalMin(NINE, move), `travelDayMoves ${on}`).toBe(hm(at));
      // A place that takes a minute, at the port, shows when the day begins.
      const port = { ...places("tokashiki")[0], id: "port", lat: 26.1993, lon: 127.368, nearestStation: "tokashiki-port", stationWalkMin: 0, durationTasteMin: 5, durationTypicalMin: 5, durationFullMin: 5, conflicts: [], pairs: [] };
      const [day] = planTrip({ days: [{ date: on, cityId: "tokashiki", movingFrom: "ishigaki", bed: "tokashiki" }], traveller: { ...traveller, pace: "packed" }, budgetByCity: {}, placesByCity: { tokashiki: [port] }, travel: travelFromGraph(g), trainMinutes: trains }).days;
      expect(day.items.map((i) => i.startMin), `planTrip ${on}`).toEqual([hm(at)]);
    }
  });
});

describe("a stay on the Kerama Islands", () => {
  it.each(["zamami", "tokashiki"])("%s: arriving by the afternoon boat, nobody is sent up a hill in the dark", (city) => {
    for (const from of ["naha", "ishigaki", "motobu", "miyakojima", "tokyo-city", "osaka-city"]) for (const date of ["2027-01-20", "2027-02-06"]) for (const pace of ["relaxed", "standard", "packed"] as const) {
      const move = travelAsMove(travelAround(city, from, city, trains, date), city, trains)!;
      const d = planDay({ date, cityId: city, places: places(city), travel: travelFromGraph(g), move, traveller: { ...traveller, pace } });
      for (const i of d.items) {
        const back = places(city).find((x) => x.id === i.placeId)!.stationWalkMin!;
        // Sunset is about 18:00 in January.
        expect(i.startMin! + i.durationMin! + back, `${from} ${date} ${pace} ${i.placeId}`).toBeLessThanOrEqual(hm("17:00"));
      }
    }
  });

  it.each([["zamami", "zam-furuzamami-beach"], ["tokashiki", "tok-aharen-beach"]])("%s: the day they arrive has its main beach, at every pace", (city, beach) => {
    const move = travelAsMove(travelAround(city, "naha", city, trains, "2027-01-20"), city, trains)!;
    for (const pace of ["relaxed", "standard", "packed"] as const) {
      const d = planDay({ date: "2027-01-20", cityId: city, places: places(city), travel: travelFromGraph(g), move, traveller: { ...traveller, pace } });
      expect(d.items.map((i) => i.placeId), pace).toContain(beach);
    }
  });
});

describe("the Kerama Islands' places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;

  it("are at seeded stops of their own island", () => {
    for (const [city, n] of [["zamami", 4], ["tokashiki", 3]] as const) {
      const mine = allPlaces.filter((x) => x.city === city);
      expect(mine.length, city).toBe(n);
      const ids = kerama.stations.filter((s) => s.cityId === city).map((s) => s.id);
      for (const x of mine) expect(ids, x.id).toContain(x.station);
    }
  });

  it("say where a lifeguard is, and how to get back", () => {
    for (const id of ["zam-furuzamami-beach", "zam-ama-beach", "tok-aharen-beach", "tok-tokashiku-beach"]) expect(p(id).tip, id).toMatch(/lifeguard/i);
    expect(p("tok-aharen-beach").tip).toMatch(/14:30 and 16:00/);
    expect(p("zam-furuzamami-beach").tip).toMatch(/14:35/);
    expect(p("tok-tokashiku-beach").tip).toMatch(/no bus/i);
  });

  it("never puts Tokashiki's two bays in one day", () => {
    for (const id of ["tok-aharen-beach", "tok-kubandaki"]) {
      expect(p(id).conflicts).toContain("tok-tokashiku-beach");
      expect(p("tok-tokashiku-beach").conflicts).toContain(id);
    }
  });
});
