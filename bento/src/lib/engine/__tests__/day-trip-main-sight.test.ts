import { describe, expect, it } from "vitest";
import { buildGraph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import type { TravelPace } from "@/lib/types";
import { planDay } from "../schedule";
import { planTrip } from "../trip";
import { travelFromGraph } from "../travel";
import { cityTrainMinutes, travelDayMoves } from "../travel-day";
import type { DayInput, TravellerInput } from "../types";

const graph = buildGraph(stations, edges);
const travel = travelFromGraph(graph);
const minutes = cityTrainMinutes(graph);
const date = "2027-05-12"; // a Wednesday
const inputs = (city: string) => allPlaces.filter((p) => p.city === city).map((p) => seedToPlaceInput(p, { tier: "deep", status: "verified" }));
const who = (pace: TravelPace, extra: Partial<TravellerInput> = {}): TravellerInput => ({ pace, interestTags: [], energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, excludes: [], mobility: [], budgetBand: null, ...extra });
const moveTo = (city: string, bed: string) => travelDayMoves("2027-05-10", "2027-05-14", [{ cityId: bed, nights: 4 }, { cityId: city, nights: 0 }], minutes)(date, city)!;
const trip = (city: string, bed: string, traveller: TravellerInput, extra: Partial<DayInput> = {}) =>
  planDay({ date, cityId: city, places: inputs(city), travel, move: moveTo(city, bed), traveller, ...extra });
const PACES = ["relaxed", "standard", "packed"] as const;

// The planner marked busy places down, so a quieter sight opened the day and
// used up the time: 72 of 252 day trips left out the city's top sight.
describe("a day trip has the city's main sight", () => {
  it("at every pace, whether or not the traveller minds crowds", () => {
    const cases = [["himeji", "kobe", "hmj-castle"], ["nara-city", "kyoto-city", "nra-todaiji"], ["nikko", "tokyo-city", "nko-toshogu"], ["motobu", "naha", "mtb-churaumi-aquarium"]] as const;
    for (const [city, bed, id] of cases) for (const pace of PACES) for (const crowdTolerance of [0.15, 0.5, 0.8]) {
      const day = trip(city, bed, who(pace, { crowdTolerance }));
      expect(day.items[0]?.placeId, `${city} ${pace} ${crowdTolerance}`).toBe(id);
    }
  });

  it("with a shorter visit when the full one is too long for the day", () => {
    // A relaxed visit to the aquarium is 180 minutes; the bus leaves 93.
    const day = trip("motobu", "naha", who("relaxed"));
    const visit = day.items.find((i) => i.placeId === "mtb-churaumi-aquarium")!;
    expect(visit.endMin - visit.startMin).toBe(60);
    // Where the usual visit fits, it is kept.
    const castle = trip("himeji", "kobe", who("standard")).items[0];
    expect(castle.endMin - castle.startMin).toBe(120);
  });

  it("never one that needs a ticket they don't have, is closed, or was seen already", () => {
    for (const pace of PACES) {
      expect(trip("naoshima", "takamatsu", who(pace)).items.map((i) => i.placeId)).not.toContain("nao-chichu");
      expect(trip("himeji", "kobe", who(pace), { usedPlaceIds: ["hmj-castle"] }).items.map((i) => i.placeId)).not.toContain("hmj-castle");
      const shut = inputs("himeji").map((p) => (p.id === "hmj-castle" ? { ...p, closedWeekdays: [3] } : p));
      const day = trip("himeji", "kobe", who(pace), { places: shut });
      expect(day.items.map((i) => i.placeId)).not.toContain("hmj-castle");
      expect(day.items.length).toBeGreaterThan(0);
    }
  });

  it("not when the start is too late to see it before closing", () => {
    const day = trip("himeji", "kobe", who("standard"), { dayStartMin: 16 * 60 + 30, startNamed: true });
    expect(day.items.map((i) => i.placeId)).not.toContain("hmj-castle");
  });

  // Senior tester, 24 Dec 2026: Dotonbori opened every Osaka day trip by morning.
  it("never opens by day with a sight whose best time is the evening: the next daytime one goes first", () => {
    for (const pace of PACES) for (const crowdTolerance of [0.15, 0.5, 0.8]) {
      expect(trip("osaka-city", "kobe", who(pace, { crowdTolerance })).items[0].placeId, pace).toBe("osk-osaka-castle");
      expect(["hkd-goryokaku-tower", "hkd-morning-market"]).toContain(trip("hakodate", "aomori-city", who(pace, { crowdTolerance })).items[0].placeId);
    }
  });

  it("counts lunch when it picks the length, so a late start gets a shorter visit, not none", () => {
    const day = trip("himeji", "osaka-city", who("relaxed"), { dayStartMin: 13 * 60 + 30, startNamed: true });
    const castle = day.items.find((x) => x.placeId === "hmj-castle")!;
    expect(castle.endMin - castle.startMin).toBe(120);
    expect(castle.endMin).toBeLessThanOrEqual(17 * 60);
  });

  it("starts the day at opening for an early riser who would wait over an hour, unless they named the start", () => {
    const early = who("standard", { crowdTolerance: 0.15 });
    const day = trip("uji", "kyoto-city", early);
    expect([day.items[0].placeId, day.items[0].startMin, day.dayStartMin]).toEqual(["uji-byodoin", 8 * 60 + 45, 8 * 60 + 45]);
    expect(day.warnings.join(" ")).not.toContain("waits");
    const named = trip("uji", "kyoto-city", early, { dayStartMin: 7 * 60 + 30, startNamed: true });
    expect(named.dayStartMin).toBe(7 * 60 + 30);
  });

  // Senior tester, round 2: Kinosaki sat empty until its baths' 15:00.
  it("starts later only for an early riser, by three hours at most, and never past a start already set", () => {
    const kinosaki = trip("kinosaki-onsen", "kyoto-city", who("standard"), { date: "2027-01-18" });
    expect(kinosaki.items[0].startMin).toBeLessThan(13 * 60);
    const early = who("standard", { crowdTolerance: 0.15 });
    // At Himeji's gate: the train, then the three-minute least walk.
    const arrive = 7 * 60 + moveTo("himeji", "kobe").beforeMin! + 3;
    const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const opening = (m: number) => trip("himeji", "kobe", early, { places: inputs("himeji").filter((p) => p.id === "hmj-castle").map((p) => ({ ...p, id: "gate", opensAt: clock(m), nearestStation: "himeji", stationWalkMin: 0, lat: null, lon: null })) }).warnings.join(" ");
    expect(opening(arrive + 180)).not.toContain("the day waits");
    expect(opening(arrive + 181)).toContain("the day waits 181 min");
    // A start kept from the saved day, though not named again.
    expect(trip("uji", "kyoto-city", early, { dayStartMin: 7 * 60 + 34 }).dayStartMin).toBe(7 * 60 + 34);
    // With a pin, the day keeps its start.
    expect(trip("uji", "kyoto-city", early, { locked: [{ placeId: "uji-ujigami", startMin: 12 * 60 }] }).dayStartMin).toBeLessThan(8 * 60);
  });

  it("tries a shorter visit before a pin that already runs late, rather than losing the sight", () => {
    const ohara = inputs("kurashiki").find((p) => p.id.includes("ohara"))!;
    const day = trip("kurashiki", "okayama-city", who("relaxed", { crowdTolerance: 0.6 }), { locked: [{ placeId: ohara.id, startMin: 13 * 60 }] });
    expect(day.items.map((x) => x.placeId)).toContain("krs-bikan");
    expect(day.items.find((x) => x.placeId === ohara.id)!.startMin).toBe(13 * 60);
  });

  // Senior tester, round 3: the day filled up before the sight, which was then
  // reached too late to see and dropped instead of a smaller stop.
  it("drops a smaller stop, not the main sight, when a pin set for too early pushes the day on", () => {
    const cases = [["kagoshima-city", "kumamoto-city", "kgs-reimeikan", "kgs-senganen"], ["kyoto-city", "takamatsu", "kyt-ninenzaka", "kyt-kiyomizu"]] as const;
    for (const [city, bed, pin, main] of cases) {
      const day = trip(city, bed, who("packed", { crowdTolerance: 0.6 }), { locked: [{ placeId: pin, startMin: 10 * 60 }] });
      const ids = day.items.map((x) => x.placeId);
      expect(ids, city).toEqual(expect.arrayContaining([pin, main]));
      expect(ids.length, city).toBeGreaterThan(3);
      for (const x of day.items) {
        const closes = inputs(city).find((p) => p.id === x.placeId)!.closesAt;
        if (closes && !x.locked) expect(x.endMin, x.placeId).toBeLessThanOrEqual(Number(closes.slice(0, 2)) * 60 + Number(closes.slice(3)));
      }
    }
  });

  // Senior tester, 24 Dec 2026: the second try moved a pin that was on time
  // (Takamatsu), emptied a day until 16:00 (Osaka), and cost Koyasan's Garan
  // and Kongobuji for Okunoin alone.
  it("tries again for the sight only when that costs no pin, no other main sight and no idle hours", () => {
    const at = (d: ReturnType<typeof trip>, id: string) => d.items.find((x) => x.placeId === id)?.startMin;
    const id = (city: string, part: string) => inputs(city).find((p) => p.id.includes(part))!.id;
    const [kitahama, tower] = [id("takamatsu", "kitahama"), id("takamatsu", "symbol")];
    const takamatsu = trip("takamatsu", "kurashiki", who("standard", { crowdTolerance: 0.6 }), { date: "2027-05-15", dayStartMin: 540, startNamed: true,
      locked: [{ placeId: kitahama, startMin: 13 * 60 }, { placeId: tower, startMin: 14 * 60 }] });
    expect([at(takamatsu, kitahama), at(takamatsu, tower)]).toEqual([13 * 60, 14 * 60]);
    // Here the pin check alone decides: without it Yashima slips to 13:24.
    const winter = "2027-01-19";
    const move = travelDayMoves("2027-01-17", "2027-01-21", [{ cityId: "kurashiki", nights: 4 }, { cityId: "takamatsu", nights: 0 }], minutes)(winter, "takamatsu")!;
    const yashima = trip("takamatsu", "kurashiki", who("packed", { crowdTolerance: 0.6 }), { date: winter, move,
      locked: [{ placeId: "tak-yashima", startMin: 11 * 60 }, { placeId: "tak-kagawa-museum", startMin: 11 * 60 }] });
    expect(at(yashima, "tak-yashima")).toBe(11 * 60);
    const osaka = trip("osaka-city", "kobe", who("packed", { crowdTolerance: 0.2 }), {
      locked: [{ placeId: "osk-shitennoji", startMin: 15 * 60 }, { placeId: id("osaka-city", "tenmangu"), startMin: 16 * 60 }, { placeId: "osk-kaiyukan", startMin: 19 * 60 }] });
    const gaps = osaka.items.slice(1).map((x, i) => x.startMin - osaka.items[i].endMin);
    expect(Math.max(...gaps)).toBeLessThan(4 * 60);
    const koyasan = trip("koyasan", "osaka-city", who("packed"), { locked: [{ placeId: id("koyasan", "daishi-kyokai"), startMin: 10 * 60 }] });
    expect(koyasan.items.map((x) => x.placeId)).toEqual(expect.arrayContaining([id("koyasan", "garan"), id("koyasan", "kongobuji")]));
  });

  it("keeps the main sight on a day with a pin it fits around, and the pin where it was", () => {
    const naramachi = trip("nara-city", "kyoto-city", who("standard"), { locked: [{ placeId: "nra-naramachi" }] });
    expect(naramachi.items.map((x) => x.placeId)).toEqual(expect.arrayContaining(["nra-todaiji", "nra-naramachi"]));
    const kokoen = trip("himeji", "osaka-city", who("relaxed"), { locked: [{ placeId: "hmj-kokoen", startMin: 15 * 60 }] });
    expect(kokoen.items.map((x) => x.placeId)).toEqual(expect.arrayContaining(["hmj-castle", "hmj-kokoen"]));
    expect(kokoen.items.find((x) => x.placeId === "hmj-kokoen")!.startMin).toBe(15 * 60);
    // Pins that fill the day leave no room: they win.
    const full = trip("himeji", "fukuoka-city", who("relaxed"), { locked: [{ placeId: "hmj-engyoji", startMin: 11 * 60 }] });
    expect(full.items.map((x) => x.placeId)).toEqual(["hmj-engyoji"]);
  });

  describe("its limits, on two made-up places", () => {
    // One famous sight and one quiet one, both at Himeji Station.
    const base = inputs("himeji").find((p) => p.id === "hmj-castle")!;
    const make = (id: string, extra: Partial<typeof base>): typeof base => ({ ...base, id, name: id, bestWindow: [], conflictsWith: [], closedDates: [], closedYearly: [], closedWeekdays: [], seasons: [], costJpy: 0, opensAt: "09:00", closesAt: "17:00", stationWalkMin: 0, crowdLevel: 1, durationTasteMin: 60, durationTypicalMin: 120, durationFullMin: 180, ...extra });
    const quiet = make("quiet", { signature: 0.3, crowdLevel: 0, category: "garden", durationTasteMin: 30, durationTypicalMin: 30, durationFullMin: 30 });
    const first = (famous: Partial<typeof base>, extra: Partial<DayInput> = {}) =>
      trip("himeji", "kobe", who("standard", { crowdTolerance: 0 }), { places: [make("famous", { signature: 0.9, ...famous }), quiet], dayStartMin: 10 * 60, ...extra }).items[0];

    it("the bar is 0.8, and a tie goes to the better score", () => {
      expect(first({ signature: 0.8 }).placeId).toBe("famous");
      expect(first({ signature: 0.79 }).placeId).toBe("quiet");
      const calm = make("calm", { signature: 0.9, crowdLevel: 0.2 });
      expect(trip("himeji", "kobe", who("standard"), { places: [make("famous", { signature: 0.9 }), calm, quiet], dayStartMin: 600 }).items[0].placeId).toBe("calm");
    });

    it("the visit ends by closing, the last ride and the day's end, shortened if that helps", () => {
      expect([first({ closesAt: "12:00" }).placeId, first({ closesAt: "12:00" }).durationMin]).toEqual(["famous", 120]);
      expect([first({ closesAt: "11:59" }).placeId, first({ closesAt: "11:59" }).durationMin]).toEqual(["famous", 60]);
      expect(first({ closesAt: "10:59" }).placeId).toBe("quiet");
      const move = { ...moveTo("himeji", "kobe"), leaveByMin: 11 * 60 + 30 };
      expect([first({}, { move }).placeId, first({}, { move }).durationMin]).toEqual(["famous", 60]);
      expect(first({}, { move: { ...move, leaveByMin: 10 * 60 + 40 } }).placeId).toBe("quiet");
    });

    it("the visit and the rides from and to the hub fit the day's time", () => {
      const move = { ...moveTo("himeji", "kobe"), minutes: 480 - 100 };
      expect(first({}, { move }).durationMin).toBe(60);
      expect(first({}, { move: { ...move, minutes: 480 - 50 } }).placeId).toBe("quiet");
      const up = inputs("himeji").find((p) => p.id === "hmj-engyoji")!;
      // Far from the hub, the ride there and back comes out of it too
      // (dear, so only this rule would choose it).
      expect(first({ costJpy: 100_000 }, { move }).placeId).toBe("famous");
      // Its own id: rides are remembered by it.
      const far = first({ id: "far", costJpy: 100_000, nearestStation: up.nearestStation, lat: up.lat, lon: up.lon, stationWalkMin: up.stationWalkMin }, { move });
      expect(far.placeId).toBe("quiet");
    });

    it("never makes a pin late, nor joins a pin it can't share a day with", () => {
      const run = (famous: Partial<typeof base>) => trip("himeji", "kobe", who("standard", { crowdTolerance: 0 }), {
        places: [make("famous", { signature: 0.9, ...famous }), quiet], dayStartMin: 600, locked: [{ placeId: "quiet", startMin: 630 }] });
      // It fits only before the pin, which it would push past 10:30.
      const tight = run({ closesAt: "11:15" });
      expect(tight.items.map((x) => [x.placeId, x.startMin])).toEqual([["quiet", 630]]);
      expect(tight.warnings).toEqual([]);
      const roomy = run({}).items;
      expect(roomy.map((x) => x.placeId)).toEqual(["quiet", "famous"]);
      expect(roomy[0].startMin).toBe(630);
      expect(run({ conflictsWith: ["quiet"] }).items.map((x) => x.placeId)).toEqual(["quiet"]);
    });
  });

  it("leaves a day that isn't a day trip to the planner as before", () => {
    // Engyo-ji opens this day; in May 2027 its ropeway is stopped.
    const stay = planDay({ date: "2027-11-10", cityId: "himeji", places: inputs("himeji"), travel, traveller: who("relaxed") });
    expect(stay.items[0].placeId).not.toBe("hmj-castle");
  });
});

// Owner, 25 Dec 2026: the same for a city they sleep in with one day to see
// it. Before, one such plan in six held none of their city's main sights.
describe("a one-day stay has the city's main sight", () => {
  const ids = (d: { items: { placeId: string }[] }) => d.items.map((i) => i.placeId);
  const plan = (days: { date: string; cityId: string; movingFrom?: string; bed?: string }[], traveller: TravellerInput) =>
    planTrip({ days, traveller, budgetByCity: {}, placesByCity: Object.fromEntries(days.map((d) => [d.cityId, inputs(d.cityId)])), travel, trainMinutes: minutes }).days;
  const cases = [["himeji", "osaka-city", "hmj-castle"], ["nikko", "tokyo-city", "nko-toshogu"], ["kumamoto-city", "hakata", "kmm-castle"], ["naha", "motobu", "nah-shuri-castle"]] as const;

  it("on the day they arrive, and on a day with no move, at every pace", () => {
    for (const [cityId, movingFrom, id] of cases) for (const pace of PACES) for (const from of [undefined, movingFrom]) for (const interestTags of [[], ["food"]] as TravellerInput["interestTags"][]) {
      expect(ids(plan([{ date, cityId, movingFrom: from }], who(pace, { interestTags }))[0]), `${cityId} ${pace} ${from} ${interestTags}`).toContain(id);
    }
  });

  it("leaves time for something else: no visit over half the day when a shorter one exists", () => {
    // A relaxed visit to Yokohama's Chinatown is four hours, all an arrival
    // day after a 90-minute ride had.
    const day = planDay({ date, cityId: "yokohama", places: inputs("yokohama"), travel, traveller: who("relaxed"), cityDaysLeft: 1, onlyDay: true, move: { fromCityId: "nagoya", trainMin: 90, minutes: 90 } });
    const visit = day.items.find((i) => i.placeId === "ykh-chinatown")!;
    expect(visit.endMin - visit.startMin).toBeLessThanOrEqual(day.budgetMin / 2);
    expect(day.items.length).toBeGreaterThan(1);
  });

  it("adds none to a day that already has one pinned", () => {
    // Kyoto's east side with Kiyomizu-dera pinned: Fushimi Inari on top sent
    // the day across town and back.
    for (const pace of PACES) {
      const run = (onlyDay: boolean) => ids(planDay({ date, cityId: "kyoto-city", places: inputs("kyoto-city"), travel, traveller: who(pace), cityDaysLeft: 1, onlyDay, locked: [{ placeId: "kyt-kiyomizu" }] }));
      expect(run(true), pace).toEqual(run(false));
    }
  });

  it("never thins a pinned day for it", () => {
    // Minoo Falls at 11:00, packed: ten stops became the castle and the falls.
    for (const pace of PACES) for (const [cityId, pin, startMin] of [["osaka-city", "osk-minoo-falls", 11 * 60], ["kyoto-city", "kyt-kinkakuji", 13 * 60], ["tokyo-city", "tky-ueno-park", 12 * 60]] as const) {
      const run = (onlyDay: boolean) => planDay({ date, cityId, places: inputs(cityId), travel, traveller: who(pace), cityDaysLeft: 1, onlyDay, locked: [{ placeId: pin, startMin }] });
      expect(run(true).items.length, `${cityId} ${pace}`).toBeGreaterThanOrEqual(run(false).items.length - 2);
    }
  });

  it("moves no pin past its closing", () => {
    for (const [cityId, pace, locked] of [
      ["kyoto-city", "relaxed", [{ placeId: "kyt-imperial-palace" }, { placeId: "kyt-shimogamo", startMin: 13 * 60 }]],
      ["kyoto-city", "standard", [{ placeId: "kyt-imperial-palace", startMin: 15 * 60 }, { placeId: "kyt-shimogamo" }]],
      ["osaka-city", "standard", [{ placeId: "osk-kuromon" }, { placeId: "osk-nakanoshima-museum" }, { placeId: "osk-sumiyoshi-taisha", startMin: 13 * 60 + 30 }]],
      ["himeji", "standard", [{ placeId: "hmj-engyoji", startMin: 14 * 60 }, { placeId: "hmj-history-museum" }]],
    ] as const) {
      const run = (onlyDay: boolean) => planDay({ date: "2027-05-13", cityId, places: inputs(cityId), travel, traveller: who(pace, { crowdTolerance: 0.6 }), cityDaysLeft: 1, onlyDay, locked: [...locked] });
      const late = (d: ReturnType<typeof planDay>) => d.warnings.filter((w) => w.includes("before this visit ends"));
      expect(late(run(false)), cityId).toEqual([]);
      expect(late(run(true)), cityId).toEqual([]);
    }
  });

  it("keeps the ordinary plan when that already has the sight", () => {
    // Matsumoto Castle, early: the rule alone moved the start from 7:00 to 10:00.
    for (const pace of PACES) for (const crowdTolerance of [0.2, 0.6]) for (const cityId of ["matsumoto", "himeji", "nikko"]) {
      const run = (onlyDay: boolean) => planDay({ date, cityId, places: inputs(cityId), travel, traveller: who(pace, { crowdTolerance }), cityDaysLeft: 1, onlyDay });
      const top = [...inputs(cityId)].sort((a, b) => b.signature - a.signature)[0].id;
      const usual = run(false);
      if (ids(usual).includes(top) && usual.items.length > 1) expect(run(true).items.map((i) => [i.placeId, i.startMin]), `${cityId} ${pace} ${crowdTolerance}`).toEqual(usual.items.map((i) => [i.placeId, i.startMin]));
    }
  });

  it("starts a one-day stay later for a sight that opens late", () => {
    // Asahiyama Zoo opens at 10:30 in winter, the hours Bento holds all year
    // (9:30 in summer). From a 9:00 start the day didn't wait, and
    // from 7:00 it was half an hour over the limit: Otokoyama took its place.
    for (const pace of PACES) for (const crowdTolerance of [0.2, 0.6]) for (const interestTags of [[], ["food"], ["history"]] as TravellerInput["interestTags"][]) {
      const day = planDay({ date: "2027-05-13", cityId: "asahikawa", places: inputs("asahikawa"), travel, traveller: who(pace, { crowdTolerance, interestTags }), cityDaysLeft: 1, onlyDay: true });
      expect(ids(day), `${pace} ${crowdTolerance} ${interestTags}`).toContain("ash-asahiyama-zoo");
      // A start the traveller named isn't moved.
      expect(planDay({ date: "2027-05-13", cityId: "asahikawa", places: inputs("asahikawa"), travel, traveller: who(pace, { crowdTolerance, interestTags }), cityDaysLeft: 1, onlyDay: true, dayStartMin: 8 * 60, startNamed: true }).dayStartMin).toBe(8 * 60);
    }
  });

  it("fills the time before a sight opens when the start is named or kept", () => {
    // Named 7:00 to 9:00, the day had Otokoyama and no zoo (review of #244).
    for (const pace of PACES) for (const crowdTolerance of [0.2, 0.6]) for (const dayStartMin of [7 * 60, 8 * 60, 9 * 60]) for (const startNamed of [true, false]) {
      const day = planDay({ date: "2027-05-13", cityId: "asahikawa", places: inputs("asahikawa"), travel, traveller: who(pace, { crowdTolerance }), cityDaysLeft: 1, onlyDay: true, dayStartMin, startNamed });
      const label = `${pace} ${crowdTolerance} ${dayStartMin} ${startNamed}: ${ids(day)}`;
      expect(ids(day), label).toContain("ash-asahiyama-zoo");
      expect(day.dayStartMin, label).toBe(dayStartMin);
    }
  });

  it("fills it with something short, not a boat tour that runs hours past the opening", () => {
    // Nagasaki from 7:00: Gunkanjima to 10:00 and the museum, nothing else.
    // The boat needs a booking now, so the traveller holds one: without it the
    // tour is never a candidate and this would pass whatever the rule did.
    for (const startNamed of [true, false]) {
      const day = planDay({ date: "2027-05-13", cityId: "nagasaki-city", places: inputs("nagasaki-city"), travel, traveller: who("relaxed"), cityDaysLeft: 1, onlyDay: true, dayStartMin: 7 * 60, startNamed, bookedPlaceIds: ["ngs-gunkanjima"] });
      expect(ids(day)).toContain("ngs-atomic-bomb-museum");
      expect(ids(day)).not.toContain("ngs-gunkanjima");
      expect(day.items.length).toBeGreaterThanOrEqual(4);
    }
  });
});

// Owner, 25 Dec 2026: the same for two days or more. Before, 887 of 9,408
// two-day plans and 446 of 9,408 three-day ones missed the city's top sight.
describe("a longer stay has the city's top sight", () => {
  /** Whole stays in five cities: CI took over the usual five seconds. */
  const SLOW_MS = 60_000;
  const ids = (d: { items: { placeId: string }[] }) => d.items.map((i) => i.placeId);
  const D = ["2027-05-12", "2027-05-13", "2027-05-14"];
  const stay = (cityId: string, days: number, traveller: TravellerInput, places = inputs(cityId), locked: Record<number, string> = {}) =>
    planTrip({ days: D.slice(0, days).map((on, k) => ({ date: on, cityId, ...(locked[k] ? { locked: [{ placeId: locked[k] }] } : {}) })), traveller, budgetByCity: {}, placesByCity: { [cityId]: places }, travel, trainMinutes: minutes }).days;
  const has = (days: { items: { placeId: string }[] }[], tops: readonly string[]) => days.flatMap(ids).some((x) => tops.includes(x));
  const shut = (cityId: string, tops: readonly string[], ...dates: string[]) => inputs(cityId).map((p) => (tops.includes(p.id) ? { ...p, closedDates: [...p.closedDates, ...dates] } : p));
  // Kyoto has two joint top sights: either will do.
  const cases = [["himeji", "hmj-castle"], ["osaka-city", "osk-osaka-castle"], ["nara-city", "nra-todaiji"], ["kyoto-city", "kyt-fushimi-inari", "kyt-kiyomizu"], ["tokyo-city", "tky-sensoji"]] as const;
  const everyone = PACES.flatMap((pace) => ([[], ["nature"]] as TravellerInput["interestTags"][]).map((interestTags) => who(pace, { crowdTolerance: 0.6, interestTags })));

  it("over two days and three, whoever is travelling", () => {
    for (const [cityId, ...tops] of cases) for (const days of [2, 3]) for (const t of everyone)
      expect(has(stay(cityId, days, t), tops), `${cityId} ${days} ${t.pace} ${t.crowdTolerance} ${t.interestTags}`).toBe(true);
  }, SLOW_MS);

  it("on the last day it is open, when it shuts before the stay ends", () => {
    for (const [cityId, ...tops] of cases) for (const t of everyone) {
      expect(has(stay(cityId, 2, t, shut(cityId, tops, D[1])).slice(0, 1), tops), `${cityId} ${t.pace} ${t.crowdTolerance} ${t.interestTags}`).toBe(true);
      expect(has(stay(cityId, 3, t, shut(cityId, tops, D[2])).slice(0, 2), tops), `${cityId} 3`).toBe(true);
    }
  }, SLOW_MS);

  it("changes no day before the last chance, and nothing once it has been seen", () => {
    for (const [cityId, ...tops] of cases) for (const t of everyone) {
      const [first, second] = stay(cityId, 2, t);
      const alone = (on: string, cityDaysLeft: number, usedPlaceIds: string[]) => planDay({ date: on, cityId, places: inputs(cityId), travel, traveller: t, cityDaysLeft, usedPlaceIds });
      expect(ids(first)).toEqual(ids(alone(D[0], 2, [])));
      if (has([first], tops)) expect(ids(second)).toEqual(ids(alone(D[1], 1, ids(first))));
    }
  }, SLOW_MS);

  it("leaves it to the day it is pinned on", () => {
    for (const on of [0, 1]) for (const t of everyone) {
      const days = stay("himeji", 2, t, inputs("himeji"), { [on]: "hmj-castle" }).map(ids);
      expect(days[on]).toContain("hmj-castle");
      expect(days[1 - on]).not.toContain("hmj-castle");
    }
  });

  it("on an earlier day, when the last one is too full or too short for it", () => {
    // Senso-ji, with teamLab Borderless and Zojoji pinned on day two.
    const tokyo = planTrip({
      days: [{ date: "2026-12-28", cityId: "tokyo-city" }, { date: "2026-12-29", cityId: "tokyo-city", locked: [{ placeId: "tky-teamlab-borderless", startMin: 11 * 60 }, { placeId: "tky-zojoji", startMin: 15 * 60 }] }],
      traveller: who("relaxed", { crowdTolerance: 0.1, interestTags: ["nature", "food"] }), budgetByCity: {}, placesByCity: { "tokyo-city": inputs("tokyo-city") }, travel, trainMinutes: minutes, bookedPlaceIds: ["tky-teamlab-borderless"],
    }).days;
    expect(ids(tokyo[0])).toContain("tky-sensoji");
    expect(ids(tokyo[1])).toEqual(expect.arrayContaining(["tky-teamlab-borderless", "tky-zojoji"]));
  });

  it("keeps Asahikawa's zoo on a day it is open", () => {
    // It opens at 10:30: 66 of 135 two-day plans lost it to the sake museum
    // when it was open on one of the days only (review of #244).
    for (const shutOn of [D[0], D[1]]) for (const pace of PACES) for (const crowdTolerance of [0.2, 0.6]) for (const interestTags of [[], ["food"], ["history"]] as TravellerInput["interestTags"][])
      expect(has(stay("asahikawa", 2, who(pace, { crowdTolerance, interestTags }), shut("asahikawa", ["ash-asahiyama-zoo"], shutOn)), ["ash-asahiyama-zoo"]), `${shutOn} ${pace} ${crowdTolerance} ${interestTags}`).toBe(true);
  });

  it("when it can't be seen at all, the next sight down", () => {
    // Todai-ji shut both days.
    const places = shut("nara-city", ["nra-todaiji"], D[0], D[1]);
    const next = Math.max(...places.filter((p) => p.id !== "nra-todaiji").map((p) => p.signature));
    const tops = places.filter((p) => p.id !== "nra-todaiji" && p.signature === next).map((p) => p.id);
    for (const t of everyone) expect(stay("nara-city", 2, t, places).flatMap(ids).some((x) => tops.includes(x)), `${t.pace} ${t.crowdTolerance}`).toBe(true);
  });
});
