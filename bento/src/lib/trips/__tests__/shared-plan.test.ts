import { describe, expect, it } from "vitest";
import { buildTripView } from "@/lib/bento-man/trip-view";
import { DEFAULT_PREFS } from "@/lib/bento-man/store";
import { planDocument } from "../plan-document";
import { sharedPlanFromJson } from "../shared-plan";

// What shared_trip() (0020) returns for a two-night Kyoto trip.
const json = {
  trip: { id: "t1", title: "Kyoto autumn", start_date: "2026-11-20", end_date: "2026-11-22", party_size: 2, status: "planning" },
  pace: "relaxed",
  cities: [{ city_id: "kyoto-city", name: "Kyoto", tier: "deep", nights: 2, sort_order: 0, arrive_date: "2026-11-20", depart_date: "2026-11-22" }],
  days: [
    {
      id: "d1", date: "2026-11-21", city_id: "kyoto-city",
      items: [
        { id: "i2", place_id: "kyt-kodaiji", sort_order: 1, start_time: "10:00:00", duration_min: 60, reason: null, arrive_mode: "walk", arrive_minutes: 12, arrive_detail: "Walk" },
        { id: "i1", place_id: "kyt-kiyomizu", sort_order: 0, start_time: "07:00:00", duration_min: 120, reason: "quiet at opening", arrive_mode: null, arrive_minutes: null, arrive_detail: null },
      ],
    },
  ],
  places: [
    { id: "kyt-kiyomizu", name: "Kiyomizu-dera", nearest_station: "kiyomizu-gojo", station_walk_min: 15, opens_at: "06:00:00", closes_at: "18:00:00", crowd_note: "Quiet before 08:00", local_tip: null },
    { id: "kyt-kodaiji", name: "Kodai-ji", nearest_station: null, station_walk_min: null, opens_at: null, closes_at: null, crowd_note: null, local_tip: null },
  ],
  stations: [{ id: "kiyomizu-gojo", name: "Kiyomizu-Gojo" }],
  bookings: [
    { id: "b1", type: "activity", title: "Tea ceremony", starts_at: "2026-11-21T08:30:00+00:00", ends_at: "2026-11-21T09:30:00+00:00", starts_time_known: true, ends_time_known: true, planned_on: "2026-11-21" },
    { id: "b2", type: "accommodation", title: "Hotel Kanra", starts_at: "2026-11-20T00:00:00+00:00", ends_at: null, starts_time_known: false, ends_time_known: null, planned_on: null },
  ],
};

describe("sharedPlanFromJson", () => {
  it("reads what shared_trip returns into the download's inputs", () => {
    const plan = sharedPlanFromJson(json)!;
    expect(plan.state.trip).toEqual({ id: "t1", title: "Kyoto autumn", startDate: "2026-11-20", endDate: "2026-11-22", partySize: 2, status: "planning" });
    expect(plan.state.days[0].items.map((i) => [i.name, i.startMin])).toEqual([["Kodai-ji", 600], ["Kiyomizu-dera", 420]]);
    expect(plan.places.get("kyt-kiyomizu")).toMatchObject({ name: "Kiyomizu-dera", opensAt: "06:00", closesAt: "18:00", nearestStation: "kiyomizu-gojo", crowdNote: "Quiet before 08:00" });
    expect(plan.bookings[1]).toMatchObject({ title: "Hotel Kanra", startTimeKnown: false, endTimeKnown: true });
  });

  it("takes the traveller's pace and nothing else of their preferences", () => {
    expect(sharedPlanFromJson(json)!.state.prefs).toEqual({ ...DEFAULT_PREFS, pace: "relaxed" });
    expect(sharedPlanFromJson({ ...json, pace: null })!.state.prefs.pace).toBe(DEFAULT_PREFS.pace);
  });

  it("makes the same sheet the download would", () => {
    const plan = sharedPlanFromJson(json)!;
    const doc = planDocument(plan.state, buildTripView(plan.state, null).dayList, plan.bookings, plan.places, plan.stations);
    expect(doc.days.map((d) => d.city)).toEqual(["Kyoto", "Kyoto", "Kyoto"]);
    expect(doc.days[1].entries.map((e) => `${e.time} ${e.kind === "stop" ? e.name : e.kind === "booking" ? e.title : "Lunch"}`)).toEqual([
      "07:00 Kiyomizu-dera", "08:30 Tea ceremony", "10:00 Kodai-ji",
    ]);
    expect(doc.days[1].entries[0]).toMatchObject({ station: "Kiyomizu-Gojo", stationWalkMin: 15, clashesWith: ["Tea ceremony"] });
  });

  it("refuses anything that isn't the expected shape, rather than showing part of it", () => {
    expect(sharedPlanFromJson(null)).toBeNull();
    expect(sharedPlanFromJson({ ...json, days: "none" })).toBeNull();
    expect(sharedPlanFromJson({ ...json, trip: { ...json.trip, status: "secret" } })).toBeNull();
  });
});

describe("seasonal hours on the shared sheet", () => {
  it("says the hours change with the season when shared_trip says so, and not otherwise", () => {
    const seasonal = { ...json, places: json.places.map((p) => (p.id === "kyt-kiyomizu" ? { ...p, hours_vary: true } : p)) };
    const plan = sharedPlanFromJson(seasonal)!;
    expect(plan.places.get("kyt-kiyomizu")?.hoursVary).toBe(true);
    const doc = planDocument(plan.state, buildTripView(plan.state, null).dayList, plan.bookings, plan.places, plan.stations);
    expect(doc.days[1].entries[0]).toMatchObject({ kind: "stop", hours: { opens: "06:00", closes: "18:00", varies: true } });
    // A function from before 0026 sends no hours_vary: the hours read as plain.
    expect(sharedPlanFromJson(json)!.places.get("kyt-kiyomizu")?.hoursVary).toBe(false);
  });
});

// Q16 (open questions): shared_trip() gives coverage only for the route's
// cities, not for a day's own city, so the companions' sheet labels a
// main-sights day only when that city is on the route. Pinned here so the
// fix (shared_trip returning each day's city coverage) changes it on purpose.
describe("the main-sights line on the shared sheet, today", () => {
  const item = (id: string) => ({ id: `i-${id}`, place_id: id, sort_order: 0, start_time: "09:00:00", duration_min: 60, reason: null, arrive_mode: null, arrive_minutes: null, arrive_detail: null });
  const shared = {
    ...json,
    trip: { ...json.trip, start_date: "2026-11-20", end_date: "2026-11-23" },
    cities: [
      { city_id: "hiroshima-city", name: "Hiroshima", tier: "deep", nights: 2, sort_order: 0, arrive_date: "2026-11-20", depart_date: "2026-11-22" },
      { city_id: "miyajima", name: "Miyajima", tier: "outline", nights: 1, sort_order: 1, arrive_date: "2026-11-22", depart_date: "2026-11-23" },
    ],
    days: [
      { id: "d1", date: "2026-11-21", city_id: "himeji", items: [item("hmj-castle")] },
      { id: "d2", date: "2026-11-22", city_id: "miyajima", items: [item("miy-itsukushima")] },
    ],
    places: [], stations: [], bookings: [],
  };
  const doc = () => {
    const plan = sharedPlanFromJson(shared)!;
    return planDocument(plan.state, buildTripView(plan.state, null).dayList, plan.bookings, plan.places, plan.stations);
  };

  it("labels a main-sights day in a city on the route", () => {
    expect(doc().days.find((d) => d.date === "2026-11-22")).toMatchObject({ city: "Miyajima", mainSights: true });
  });

  it("does not yet label an off-route main-sights day trip (Himeji), nor name it", () => {
    expect(doc().days.find((d) => d.date === "2026-11-21")).toMatchObject({ city: "himeji", mainSights: false });
  });
});

describe("a free-text stop (0036) on the shared sheet and the download", () => {
  const withCustom = {
    ...json,
    days: [{
      ...json.days[0],
      items: [...json.days[0].items, { id: "i3", place_id: null, custom_name: "Ramen Ichiran", sort_order: 2, start_time: "12:00:00", duration_min: 60, reason: null, arrive_mode: "estimate", arrive_minutes: 45, arrive_detail: "Travel time unknown — the day allows 45 min" }],
    }],
  };

  it("names it by the traveller's words and marks it unchecked", () => {
    const plan = sharedPlanFromJson(withCustom)!;
    const item = plan.state.days[0].items.find((i) => i.name === "Ramen Ichiran")!;
    expect(item).toMatchObject({ placeId: "custom:ramen-ichiran", customName: "Ramen Ichiran" });
    const doc = planDocument(plan.state, buildTripView(plan.state, null).dayList, plan.bookings, plan.places, plan.stations);
    const stop = doc.days[1].entries.find((e) => e.kind === "stop" && e.name === "Ramen Ichiran");
    expect(stop).toMatchObject({ unchecked: true, station: null, hours: null });
    expect(doc.days[1].entries.filter((e) => e.kind === "stop" && e.unchecked)).toHaveLength(1);
  });

  it("the trip page's box flags it too", () => {
    const plan = sharedPlanFromJson(withCustom)!;
    const view = buildTripView(plan.state, "2026-11-21");
    expect(view.dayItems!.filter((i) => i.unchecked).map((i) => i.name)).toEqual(["Ramen Ichiran"]);
  });

  it("still reads a stop from before 0036, with no custom_name", () => {
    expect(sharedPlanFromJson(json)).not.toBeNull();
  });
});

// What's off about each stop (`savedDayProblems`) needs facts shared_trip()
// doesn't return: closed days, ticket rules and the bookings' places, a
// place's kind, evening hours, conflicts, durations, the city's coverage,
// the traveller's own limits and a travel day's move. Until a reviewed
// migration returns them, the companions' sheet says only what it can
// (a free-text stop is unchecked). Pinned so that change is made on purpose.
describe("what's off about a stop on the shared sheet, today", () => {
  // Monday 23 November: the museum is closed that day, and the box says so.
  const monday = {
    ...json,
    trip: { ...json.trip, end_date: "2026-11-24" },
    days: [{ id: "d1", date: "2026-11-23", city_id: "kyoto-city", items: [
      { id: "i1", place_id: "kyt-national-museum", sort_order: 0, start_time: "10:00:00", duration_min: 60, reason: null, arrive_mode: null, arrive_minutes: null, arrive_detail: null },
      { id: "i2", place_id: null, custom_name: "Ramen Ichiran", sort_order: 1, start_time: "12:00:00", duration_min: 60, reason: null, arrive_mode: "estimate", arrive_minutes: 45, arrive_detail: "Travel time unknown — the day allows 45 min" },
    ] }],
    places: [{ id: "kyt-national-museum", name: "Kyoto National Museum", nearest_station: null, station_walk_min: null, opens_at: "09:30:00", closes_at: "17:00:00", crowd_note: null, local_tip: null }],
    stations: [], bookings: [],
  };

  it("prints no worked-out lines, and still marks the free-text stop unchecked", () => {
    const plan = sharedPlanFromJson(monday)!;
    const doc = planDocument(plan.state, buildTripView(plan.state, null).dayList, plan.bookings, plan.places, plan.stations);
    const stops = doc.days.flatMap((d) => d.entries).filter((e) => e.kind === "stop");
    expect(stops.map((e) => [e.name, e.unchecked, e.problems])).toEqual([["Kyoto National Museum", false, []], ["Ramen Ichiran", true, []]]);
  });
});
