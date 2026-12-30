import { describe, expect, it } from "vitest";
import { edges, stations } from "@/lib/transit/seed";
import { buildGraph } from "@/lib/transit/graph";
import { routeBetweenCities } from "../route";
import { copy } from "@/copy";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { planDay } from "../schedule";
import { travelFromGraph } from "../travel";
import { DEPARTURES, followRides, ridesTaken, setOutBy, timedRidesOf, type TimedRide } from "../timed-rides";
import { arrivalMin, cityTrainMinutes, dayShare, earlyMove, earlySetOut, lateMove, leaveByMin, longWait, missedRide, MOVE_ALLOWANCE_MIN, noStartLine, travelAround, travelAsMove, savedDayStart, travelDayStart } from "../travel-day";

const g = buildGraph(stations, edges);
const trains = cityTrainMinutes(g);
const move = (from: string, to: string, day = to) => travelAsMove(travelAround(to, from, day, trains), day, trains)!;
const hm = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);
const NINE = hm("9:00");
const ride = (readyMin: number, leaves: string[], everyRide = true): TimedRide => ({ fromName: "A", toName: "B", readyMin, leaves: leaves.map(hm), everyRide });

describe("rides that can't be taken at any hour", () => {
  it("are all between stations a ride runs between", () => {
    const runs = new Set(edges.map((e) => `${e.from}>${e.to}`));
    for (const [k, d] of Object.entries(DEPARTURES)) {
      expect(runs.has(k), k).toBe(true);
      const t = "times" in d ? d.times : [d.last];
      expect([...t].sort((a, b) => a - b), k).toEqual(t);
      // Each gets in before the next does, or nobody would take it.
      const inAt = "times" in d ? d.inAt : undefined;
      if (!inAt) continue;
      expect(inAt, k).toHaveLength(t.length);
      inAt.forEach((x, i) => expect(x > t[i] && (i === 0 || x > inAt[i - 1]), `${k} ${i}`).toBe(true));
    }
  });

  it("wait for the next departure, take a frequent one as it comes, and miss one that has gone", () => {
    expect(followRides(NINE, undefined)).toEqual({ waitMin: 0, missed: null });
    expect(followRides(NINE, [ride(60, ["8:00", "11:00"])])).toEqual({ waitMin: 60, missed: null });
    expect(followRides(NINE, [ride(60, ["19:00"], false)])).toEqual({ waitMin: 0, missed: null });
    expect(followRides(NINE, [ride(60, ["10:00"])])).toEqual({ waitMin: 0, missed: null });
    expect(followRides(NINE, [ride(61, ["10:00"])]).missed).toMatchObject({ leavesMin: hm("10:00"), setOutBy: hm("8:59") });
    // The wait for the first can cost the second.
    expect(followRides(NINE, [ride(60, ["8:00", "11:00"]), ride(180, ["12:30"], false)]).missed).toMatchObject({ leavesMin: hm("12:30"), setOutBy: hm("7:00") });
  });

  it("know the latest a journey can set out", () => {
    expect(setOutBy([])).toBeUndefined();
    expect(setOutBy([ride(60, ["8:00", "11:00"])])).toBe(hm("10:00"));
    expect(setOutBy([ride(60, ["8:00", "11:00"]), ride(180, ["12:30"], false)])).toBe(hm("7:00"));
  });

  it("know when no start catches every ride, however early", () => {
    // The only first ride gets in too late for the second: no time to offer.
    const never = [ride(60, ["10:00"]), ride(200, ["12:00"])];
    expect(setOutBy(never)).toBeNull();
    expect(followRides(NINE, never).missed).toMatchObject({ leavesMin: hm("12:00"), setOutBy: null });
    // Nor the 11:00 boat, once boarding is counted, for a 12:30 after it.
    expect(setOutBy([{ ...ride(90, ["11:00"]), boardMin: 30 }, ride(160, ["12:30"])])).toBeNull();
    // A frequent ride is taken before its last, so that one still works.
    expect(setOutBy([ride(60, ["20:35"], false), ride(100, ["10:00"])])).toBe(hm("8:20"));
    // Nine hours to be ready for an 8:00: setting out the evening before is no start that day.
    expect(setOutBy([ride(540, ["8:00"])])).toBeNull();
    expect(followRides(NINE, [ride(540, ["8:00"])]).missed).toMatchObject({ setOutBy: null });
    expect(setOutBy([ride(480, ["8:00"])])).toBe(0);
  });

  it("get in when their own train does, where some are slower", () => {
    // The 10:00 takes as long as the route says; the 11:00, 24 minutes more.
    const train: TimedRide = { ...ride(60, ["10:00", "11:00"]), slowerMin: [0, 24] };
    expect(followRides(NINE, [train])).toEqual({ waitMin: 0, missed: null });
    expect(followRides(NINE + 1, [train])).toEqual({ waitMin: 59 + 24, missed: null });
    // 40 minutes on the route, so in at 12:04 and too late for a 12:00.
    const after = ride(60 + 40, ["12:00", "13:00"]);
    expect(ridesTaken(NINE + 1, [train, after])).toEqual([hm("11:00"), hm("13:00")]);
    expect(setOutBy([train, ride(60 + 40, ["11:50"])])).toBe(hm("9:00"));
    expect(setOutBy([train, ride(60 + 40, ["12:04"])])).toBe(hm("10:00"));
    // The slower ride isn't time spent waiting.
    const slow: TimedRide = { ...ride(60, ["12:50"]), slowerMin: [30] };
    expect(longWait(NINE, { fromCityId: "a", trainMin: 160, minutes: 160, beforeMin: 160, timed: [slow] })).toBeNull();
    expect(longWait(NINE, { fromCityId: "a", trainMin: 160, minutes: 160, beforeMin: 160, timed: [{ ...slow, leaves: [hm("13:05")] }] })).toContain("about 3 hours");
  });

  it("wait for a boat from before they board, and count the time after it", () => {
    // At the quay at 10:00, aboard for the 11:00: an hour's wait, boarding included.
    const boat: TimedRide = { ...ride(90, ["11:00"]), boardMin: 30 };
    expect(followRides(NINE, [boat])).toEqual({ waitMin: 60, missed: null });
    // Too late to board is too late, though the boat hasn't left.
    expect(followRides(NINE + 31, [boat]).missed).toMatchObject({ leavesMin: hm("11:00"), setOutBy: hm("9:30") });
    // What follows is timed from the departure: 40 minutes at sea, then 60 at an airport for the 12:40.
    const after = ride(60 + 40 + 60, ["12:30", "12:40"]);
    expect(followRides(NINE, [boat, after])).toEqual({ waitMin: 60, missed: null });
    expect(ridesTaken(NINE, [boat, after])).toEqual([hm("11:00"), hm("12:40")]);
    // The 11:00 gets there too late for the 12:30, so it's the 10:30.
    expect(setOutBy([{ ...boat, leaves: [hm("10:30"), hm("11:00")] }, ride(160, ["12:30"])])).toBe(hm("9:00"));
  });

  it("name the longer of two waits, a boat's boarding counted in its own", () => {
    // 200 minutes for the boat, then 190 for the flight.
    const boat: TimedRide = { ...ride(90, ["13:20"]), fromName: "Quay", boardMin: 30 };
    const flight: TimedRide = { ...ride(160, ["18:10"]), fromName: "Airport" };
    const line = longWait(NINE, { fromCityId: "a", trainMin: 160, minutes: 160, beforeMin: 160, timed: [boat, flight] });
    expect(line).toContain("Quay");
    expect(line).toContain("13:20");
  });

  it("give boarding time only to the boats that list it", () => {
    const boat = timedRidesOf(routeBetweenCities("naha", "tokashiki", g))[0];
    const r = routeBetweenCities("naha", "tokashiki", g)!;
    expect([boat.boardMin, boat.readyMin]).toEqual([30, r.minutes - 40 + 30]);
    for (const [a, b] of [["ishigaki", "taketomi"], ["osaka-city", "miyakojima"]]) expect(timedRidesOf(routeBetweenCities(a, b, g))[0]).not.toHaveProperty("boardMin");
  });

  it("follow a date with its own times", () => {
    const out = (date?: string) => timedRidesOf(routeBetweenCities("naha", "tokashiki", g), 0, date)[0].leaves;
    expect([out(), out("2027-02-05"), out("2027-02-06")]).toEqual([[hm("9:00"), hm("16:00")], [hm("9:00"), hm("16:00")], [hm("9:00"), hm("15:00")]]);
    // Through the travel day too, by its date.
    const on = (date: string) => arrivalMin(NINE, travelAsMove(travelAround("tokashiki", "ishigaki", "tokashiki", trains, date), "tokashiki", trains)!);
    expect(on("2027-02-05")).toBe(hm("16:40"));
    expect(on("2027-02-06")).not.toBe(hm("16:40"));
  });

  it("are found in a real journey, with the airport's hour", () => {
    const rides = timedRidesOf(routeBetweenCities("osaka-city", "miyakojima", g));
    expect(rides.map((r) => [r.fromName, r.toName, r.leaves])).toEqual([["Kansai Airport", "Miyako Airport", [hm("7:40")]]]);
    expect(rides[0].readyMin).toBeGreaterThan(100);
    expect(timedRidesOf(routeBetweenCities("osaka-city", "kyoto-city", g))).toEqual([]);
    expect(timedRidesOf(null)).toEqual([]);
  });
});

describe("a travel day with one of them", () => {
  it("starts when the flight really lands", () => {
    // Out of Fukuoka city at 10:00, on the 12:00, in at 14:30: the port after.
    const m = move("fukuoka-city", "ishigaki");
    expect(arrivalMin(NINE, m)).toBeGreaterThan(hm("14:30") + 20);
    expect(arrivalMin(NINE, m)).toBeLessThan(hm("16:00"));
    // The flight sets it, not the hour they leave.
    expect(arrivalMin(NINE - 30, m)).toBe(arrivalMin(NINE, m));
  });

  it("can't start that day when the only flight has gone", () => {
    const m = move("osaka-city", "miyakojima");
    expect(followRides(NINE, m.timed).missed).toMatchObject({ toName: "Miyako Airport", leavesMin: hm("7:40") });
    expect(arrivalMin(NINE, m)).toBeGreaterThanOrEqual(1440);
    expect(travelDayStart(null, NINE, m)).toBeGreaterThanOrEqual(1440);
    // A day already saved is never moved to midnight for it: it keeps its
    // start, and one with none gets the usual hour.
    expect(travelDayStart(hm("14:00"), NINE, m)).toBe(hm("14:00"));
    expect(savedDayStart(hm("14:00"), NINE, m)).toBe(hm("14:00"));
    expect(savedDayStart(null, NINE, m)).toBe(NINE);
    expect(savedDayStart(null, NINE, move("fukuoka-city", "ishigaki"))).toBe(arrivalMin(NINE, move("fukuoka-city", "ishigaki")));
    // Nor does it take a share of the stay's places.
    expect(dayShare("standard", m, NINE)).toBe(0);
    expect(dayShare("standard", move("fukuoka-city", "ishigaki"), NINE)).toBeGreaterThan(0);
  });

  it("can't reach an island after its last boat", () => {
    // The 14:35 from Haneda lands at 18:10.
    expect(missedRide(NINE, move("matsushima", "taketomi"))).toMatchObject({ fromName: "Ishigaki Port Ferry Terminal", leavesMin: hm("17:30") });
  });

  it("counts a change where it happens, not before the flight", () => {
    // The same flight out of Kansai, whichever island comes after it.
    const ready = (to: string) => move("osaka-city", to).timed![0].readyMin;
    expect(ready("taketomi")).toBe(ready("ishigaki"));
    expect(ready("iriomote")).toBe(ready("ishigaki"));
    // And all of the route's minutes are still there.
    const r = routeBetweenCities("ishigaki", "taketomi", g)!;
    expect(timedRidesOf(r)[0].readyMin).toBeLessThanOrEqual(r.minutes);
  });

  it("leaves Taketomi by its last boat back", () => {
    const m = travelAsMove(travelAround("ishigaki", null, "taketomi", trains), "taketomi", trains)!;
    expect(m.leaveByMin).toBeLessThanOrEqual(hm("17:50"));
    expect(m.leaveByMin).toBeGreaterThan(hm("17:00"));
  });

  it("leaves the day's city in time for them, when the ride on comes after its stops", () => {
    // Kept in Miyakojima, then on to Osaka by the 19:45.
    const m = move("miyakojima", "osaka-city", "miyakojima");
    expect(m.leaveByMin).toBeGreaterThan(hm("16:00"));
    expect(m.leaveByMin).toBeLessThan(hm("18:45"));
    // Naha to Sapporo: the only flight is at 12:15.
    expect(move("naha", "sapporo", "naha").leaveByMin).toBeLessThan(hm("11:00"));
  });

  it("changes nothing for a journey without one", () => {
    for (const [a, b] of [["tokyo-city", "kyoto-city"], ["kyoto-city", "hiroshima-city"], ["tokyo-city", "sapporo"], ["fukuoka-city", "hakodate"]] as const) {
      const m = move(a, b);
      expect(m.timed, `${a} ${b}`).toBeUndefined();
      expect(m.leaveByMin).toBeUndefined();
      expect(arrivalMin(NINE, m)).toBe(NINE + MOVE_ALLOWANCE_MIN + trains(a, b)!);
    }
  });
});

describe("setting out a little earlier for one", () => {
  it("does, from 7:00, and the day starts from there", () => {
    // Sapporo's only flight is at 11:30: out by about 8:50, not 9:00.
    const m = move("sapporo", "naha");
    expect(missedRide(NINE, m)).toBeNull();
    expect(earlySetOut(NINE, m)).toMatchObject({ toName: "Naha Airport", leavesMin: hm("11:30") });
    expect(earlySetOut(NINE, m)!.setOutBy).toBeLessThan(NINE);
    expect(arrivalMin(NINE, m)).toBeGreaterThan(hm("15:40"));
    expect(arrivalMin(NINE, m)).toBeLessThan(hm("17:00"));
    // Someone up early anyway isn't told, and waits for the same flight.
    expect(earlySetOut(hm("7:00"), m)).toBeNull();
    expect(arrivalMin(hm("7:00"), m)).toBe(arrivalMin(NINE, m));
  });
  it("never before 7:00", () => {
    expect(earlySetOut(NINE, move("osaka-city", "miyakojima"))).toBeNull();
    expect(missedRide(NINE, move("osaka-city", "miyakojima"))).not.toBeNull();
  });
  it("isn't stopped by the last airport bus: a taxi covers it", () => {
    // The 19:25 from Naha lands after the last bus.
    expect(missedRide(hm("15:30"), move("naha", "ishigaki"))).toBeNull();
  });
  it("does too where it saves hours of waiting, and says which flight it is for", () => {
    // From 9:00 the next out of Ishigaki is the 19:50; a little sooner, the 10:50.
    const m = move("ishigaki", "osaka-city");
    expect(arrivalMin(NINE, m)).toBeLessThan(hm("14:30"));
    expect(earlySetOut(NINE, m)).toMatchObject({ leavesMin: hm("10:50"), nextMin: hm("19:50") });
    expect(earlyMove(NINE, m)).toMatch(/^Set out by about 0[78]:\d\d for the 10:50 from New Ishigaki Airport to Kansai Airport: setting out around 09:00 you would wait for the 19:50\. This day is timed from it$/);
    // From Taketomi it is still that flight, not the boat to it.
    expect(earlyMove(NINE, move("taketomi", "osaka-city"))).toMatch(/for the 10:50 from New Ishigaki Airport to Kansai Airport: setting out around 09:00 you would wait for the 19:50/);
    expect(arrivalMin(NINE, move("osaka-city", "ishigaki"))).toBeLessThan(hm("14:00"));
    expect(missedRide(NINE, move("osaka-city", "taketomi"))).toBeNull();
    // It is for the flight, though what it saves is the last boat.
    expect(earlySetOut(NINE, move("osaka-city", "taketomi"))).toMatchObject({ toName: "New Ishigaki Airport", leavesMin: hm("9:55") });
    expect(earlyMove(NINE, move("osaka-city", "taketomi"))).toMatch(/for the 09:55 from Kansai Airport to New Ishigaki Airport: setting out around 09:00 you would miss the 17:30 from Ishigaki Port Ferry Terminal to Taketomi Port, the last of the day Bento plans on\. This/);
  });
  it("says so when hours of waiting can't be helped", () => {
    // Miyakojima's only flight to Kansai is at 19:45.
    const m = move("miyakojima", "osaka-city");
    expect(earlySetOut(NINE, m)).toBeNull();
    expect(longWait(NINE, m)).toMatch(/^From a 09:00 start, the next from Miyako Airport to Kansai Airport Bento plans on is at 19:45: about \d+ hours of waiting/);
    expect(longWait(NINE, move("fukuoka-city", "ishigaki"))).toBeNull();
    // In after midnight: that is what is said.
    expect(arrivalMin(NINE, move("miyakojima", "takayama"))).toBeGreaterThanOrEqual(1440);
    expect(longWait(NINE, move("miyakojima", "takayama"))).toBeNull();
    expect(longWait(NINE, move("tokyo-city", "kyoto-city"))).toBeNull();
  });
});

describe("what the plan says about it", () => {
  const w = copy.plan.warnings;
  const plan = (from: string, to: string, day = to, dayStartMin?: number) => planDay({
    date: "2027-05-12", cityId: day, places: allPlaces.filter((p) => p.city === day).map((p) => seedToPlaceInput(p, { tier: "deep", status: "verified" })), travel: travelFromGraph(g), move: move(from, to, day), dayStartMin,
    traveller: { pace: "standard", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null },
  });

  it("plans nothing on a day the only flight can't be caught, and says why", () => {
    const d = plan("osaka-city", "miyakojima");
    expect(d.items).toEqual([]);
    expect(d.warnings).toContain(w.missedRide("Kansai Airport", "Miyako Airport", "07:40", "09:00", null));
  });
  it("says when to set out where that would do", () => {
    const d = plan("kyoto-city", "taketomi");
    expect(d.items).toEqual([]);
    expect(d.warnings.join(" ")).toMatch(/is the last of the day Bento plans on, and setting out around 09:00 you would miss it\. (Set out by about 0[56]:|Break)/);
    // Nothing is left out for a time that isn't one.
    expect(d.considered.map((r) => r.detail).join(" ")).not.toMatch(/arrive at 2[4-9]:|run past 0[0-9]:/);
  });
  it("says so when a journey with nothing to miss arrives after midnight", () => {
    const d = plan("biei", "naha");
    expect(d.items).toEqual([]);
    expect(d.warnings.length).toBeGreaterThan(0);
  });
  it("warns on a day kept before a flight nobody can catch after it", () => {
    expect(plan("osaka-city", "miyakojima", "osaka-city").warnings).toContain(w.missedRide("Kansai Airport", "Miyako Airport", "07:40", "09:00", null));
  });
  it("doesn't say an empty kept day is timed from the flight after it", () => {
    const d = plan("sapporo", "naha", "sapporo");
    expect(d.warnings.join(" ")).toContain("Set out by about 08:");
    expect(d.warnings.join(" ")).not.toContain("timed from it");
  });
  it("doesn't put a pinned stop at midnight on a day nobody arrives", () => {
    const at = (locked: { placeId: string; startMin: number | null }[]) => planDay({
      date: "2027-05-12", cityId: "miyakojima", places: allPlaces.filter((p) => p.city === "miyakojima").map((p) => seedToPlaceInput(p, { tier: "deep", status: "verified" })), travel: travelFromGraph(g), move: move("osaka-city", "miyakojima"), locked,
      traveller: { pace: "standard", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null },
    });
    const [a, b] = ["myk-maehama-beach", "myk-painagama-beach"];
    // Pinned times stay: the day is told, not moved.
    const kept = at([{ placeId: a, startMin: hm("14:00") }, { placeId: b, startMin: hm("17:00") }]);
    expect(kept.items.find((i) => i.placeId === a)!.startMin).toBe(hm("14:00"));
    // And nothing is planned round them.
    expect(kept.items.map((i) => i.placeId)).toEqual([a, b]);
    const island = (more: Partial<Parameters<typeof planDay>[0]> = {}) => planDay({
      date: "2027-05-12", cityId: "taketomi", places: allPlaces.filter((p) => p.city === "taketomi").map((p) => seedToPlaceInput(p, { tier: "deep", status: "verified" })), travel: travelFromGraph(g), move: move("kyoto-city", "taketomi"), locked: [{ placeId: "tkt-kaiji-beach", startMin: hm("15:00") }],
      traveller: { pace: "packed", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null },
      ...more,
    });
    expect(island().items.map((i) => [i.placeId, i.startMin])).toEqual([["tkt-kaiji-beach", hm("15:00")]]);
    // Nor the city's main sight, on the only day there.
    const only = planDay({
      date: "2027-05-12", cityId: "miyakojima", places: allPlaces.filter((p) => p.city === "miyakojima").map((p) => seedToPlaceInput(p, { tier: "deep", status: "verified" })), travel: travelFromGraph(g), move: move("osaka-city", "miyakojima"), locked: [{ placeId: "myk-yukishio-museum", startMin: hm("15:00") }], onlyDay: true,
      traveller: { pace: "standard", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null },
    });
    expect(only.items.map((i) => [i.placeId, i.startMin])).toEqual([["myk-yukishio-museum", hm("15:00")]]);
    // Nor one more for a pin Bento no longer has.
    expect(island({ locked: [{ placeId: "tkt-kaiji-beach", startMin: hm("15:00") }, { placeId: "gone", startMin: null }] }).items).toHaveLength(1);
    // Nor one in its place, when it was the only pin; the day still says why.
    const lost = island({ locked: [{ placeId: "gone", startMin: hm("15:00") }] });
    expect(lost.items).toEqual([]);
    expect(lost.warnings.join(" ")).toContain("you would miss it");
    expect(kept.warnings.join(" ")).toContain("you would miss it");
    // One with no time isn't put on it at all.
    const added = at([{ placeId: a, startMin: null }]);
    expect(added.items).toEqual([]);
    expect(added.considered).toContainEqual(expect.objectContaining({ placeId: a, detail: copy.plan.leftOut.noArrival }));
  });
  it("never says to leave a place before they can arrive in it", () => {
    // In at about 15:20; the last flight back is at 15:20.
    const m = travelAsMove(travelAround("fukuoka-city", null, "ishigaki", trains), "ishigaki", trains)!;
    expect(lateMove(NINE, m)).toMatch(/It can't be done as a day trip$/);
  });
  it("says a day trip can't be one, not to break the journey", () => {
    const m = travelAsMove(travelAround("osaka-city", null, "miyakojima", trains), "miyakojima", trains)!;
    const line = planDay({ date: "2027-05-12", cityId: "miyakojima", places: [], travel: travelFromGraph(g), move: m, traveller: { pace: "standard", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null } }).warnings.join(" ");
    expect(line).toContain("or give it a night of its own");
    expect(w.missedRide("A", "B", "07:40", "09:00", null, true)).toContain("It can't be done as a day trip");
    expect(line).not.toContain("night on the way");
  });
  it("offers no time to set out when none would catch every ride", () => {
    // Sapporo's only flight to Naha lands too late for Tokashiki's last boat,
    // however early they set out.
    const date = "2027-01-10";
    const there = travelAsMove(travelAround("tokashiki", "sapporo", "tokashiki", trains, date), "tokashiki", trains)!;
    expect(setOutBy(there.timed)).toBeNull();
    expect(lateMove(NINE, there)).toBe(w.missedRideAllDay("Tomari Port north quay", "Tokashiki Port", "16:00"));
    expect(lateMove(NINE, there)).not.toContain("Set out by");
    // A day kept in Sapporo before it has no time to leave by either.
    const kept = travelAsMove(travelAround("tokashiki", "sapporo", "sapporo", trains, date), "sapporo", trains)!;
    expect(kept.leaveByMin).toBeUndefined();
    expect(lateMove(NINE, kept)).toBe(w.missedRideAllDay("Tomari Port north quay", "Tokashiki Port", "16:00"));
    // Nor from the city's own last ride out, when no start makes the move on.
    const never = [ride(60, ["10:00"]), ride(200, ["12:00"])];
    expect(leaveByMin({ bed: "naha", origin: "motobu", beforeMin: 0, afterMin: 200, dayTrip: false, thereMin: null, backMin: null, guessed: false, timed: [], timedAfter: never }, "motobu")).toBeUndefined();
    expect(leaveByMin({ bed: "naha", origin: "motobu", beforeMin: 0, afterMin: 200, dayTrip: false, thereMin: null, backMin: null, guessed: false, timed: [], timedAfter: [] }, "motobu")).toBe(hm("17:15"));
    // That move takes no time from the day, at any pace: it is planned, and still told.
    for (const pace of ["relaxed", "standard", "packed"] as const) {
      const d = planDay({
        date, cityId: "sapporo", places: allPlaces.filter((p) => p.city === "sapporo").map((p) => seedToPlaceInput(p, { tier: "deep", status: "verified" })), travel: travelFromGraph(g), move: kept,
        traveller: { pace, interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null },
      });
      expect(d.items.length, pace).toBeGreaterThan(0);
      expect(d.warnings, pace).toContain(w.missedRideAllDay("Tomari Port north quay", "Tokashiki Port", "16:00"));
    }
    expect(kept.minutes).toBe(0);
    // The download carries that line, and only that one.
    expect(noStartLine(NINE, there)).toBe(lateMove(NINE, there));
    expect(noStartLine(NINE, kept)).toBe(lateMove(NINE, kept));
    expect(noStartLine(NINE, move("kyoto-city", "taketomi"))).toBeNull();
    expect(noStartLine(NINE, move("osaka-city", "miyakojima"))).toBeNull();
    expect(noStartLine(NINE, move("sapporo", "naha"))).toBeNull();
    expect(noStartLine(NINE, undefined)).toBeNull();
    // As a day trip, it says it can't be one.
    expect(w.missedRideAllDay("A", "B", "11:30", true)).toContain("so this can't be done as a day trip");
    // It names the ride no start reaches (not the flight an earlier start catches), says nothing of
    // when they would set out, and says what to do without naming a town the data doesn't hold.
    expect(lateMove(NINE, there)).toBe("No start that day reaches the 16:00 from Tomari Port north quay to Tokashiki Port, the last of the day Bento plans on. Break the journey with a night on the way, and take it the next day");
    // A journey that can be made still says when.
    expect(lateMove(NINE, move("kyoto-city", "taketomi"))).toMatch(/Set out by about 0[56]:\d\d, or break the journey with a night on the way$/);
  });
  it("keeps a day trip's way back that no start makes in its day", () => {
    // The way back from y can't be made; the way out has no timed ride.
    const t = (() => 100) as unknown as Parameters<typeof travelAround>[3];
    t.timed = (_a, b, _dayTrip, before) => (b === "bed" ? [ride(before + 60, ["10:00"]), ride(before + 200, ["12:00"])] : []);
    const trip = travelAround("bed", null, "y", t);
    expect([trip.dayTrip, trip.afterMin, trip.timedAfter.length]).toEqual([true, 100, 2]);
    // The same ride on after a move, not a day trip, takes no time from the day.
    const moved = travelAround("bed", "x", "y", t);
    expect([moved.dayTrip, moved.afterMin, moved.timedAfter.length]).toEqual([false, 0, 2]);
  });
  it("says to set out earlier, and still plans the day", () => {
    const d = plan("sapporo", "naha");
    expect(d.warnings.join(" ")).toMatch(/^Set out by about 08:\d\d for the 11:30 from New Chitose Airport to Naha Airport, the last of the day Bento plans on\. This day is timed from it/);
  });
  it("starts after the flight, and says nothing, where it can be caught", () => {
    const d = plan("fukuoka-city", "ishigaki");
    expect(d.items[0].startMin).toBeGreaterThan(hm("15:00"));
    expect(d.warnings.join(" ")).not.toMatch(/last of the day|midnight/);
  });
});
