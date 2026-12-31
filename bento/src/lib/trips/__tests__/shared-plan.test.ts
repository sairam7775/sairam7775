import { describe, expect, it } from "vitest";
import { buildTripView } from "@/lib/bento-man/trip-view";
import { DEFAULT_PREFS } from "@/lib/bento-man/store";
import { planDocument } from "../plan-document";
import { sharedPlanFromJson } from "../shared-plan";
import { sharedStopWarnings } from "../stop-warnings";
import { copy } from "@/copy";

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

  it("names a place it wasn't sent in words, never by its id", () => {
    const plan = sharedPlanFromJson({ ...json, places: json.places.filter((p) => p.id !== "kyt-kodaiji") })!;
    expect(plan.state.days[0].items.map((i) => i.name)).toEqual([copy.plan.day.savedStop, "Kiyomizu-dera"]);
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

// Q16: 0040's shared_trip() gives each day's own city, so a day trip off the
// route is named, and labelled, as on the traveller's own sheet.
describe("a day's own city on the shared sheet", () => {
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
  const doc = (first: object = {}, second: object = {}) => {
    const plan = sharedPlanFromJson({ ...shared, days: [{ ...shared.days[0], ...first }, { ...shared.days[1], ...second }] })!;
    return planDocument(plan.state, buildTripView(plan.state, null).dayList, plan.bookings, plan.places, plan.stations);
  };

  it("labels a main-sights day in a city on the route", () => {
    expect(doc().days.find((d) => d.date === "2026-11-22")).toMatchObject({ city: "Miyajima", mainSights: true });
  });

  it("names and labels an off-route day trip from the day's own city", () => {
    expect(doc({ city_name: "Himeji", city_tier: "outline" }).days.find((d) => d.date === "2026-11-21")).toMatchObject({ city: "Himeji", mainSights: true });
    expect(doc({ city_name: "Nara", city_tier: "deep" }).days.find((d) => d.date === "2026-11-21")).toMatchObject({ city: "Nara", mainSights: false });
  });

  it("uses the day's own coverage over the route's, as the traveller's sheet does", () => {
    expect(doc({}, { city_name: "Miyajima", city_tier: "deep" }).days.find((d) => d.date === "2026-11-22")).toMatchObject({ city: "Miyajima", mainSights: false });
  });

  it("shows the id, unlabelled, when the day's city wasn't sent (shared_trip before 0040) or isn't known", () => {
    for (const own of [{}, { city_name: null, city_tier: null }]) {
      expect(doc(own).days.find((d) => d.date === "2026-11-21")).toMatchObject({ city: "himeji", mainSights: false });
    }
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

// Q17: 0039's shared_trip() gives each place's own facts, so the sheet says
// what's off about a stop from those alone. Nothing of the traveller's (an
// exclude, a mobility need) and no day's end (it needs a travel day's move).
describe("what's off about a stop on the shared sheet", () => {
  const at = (id: string, place: string, time: string, n: number) => ({ id, place_id: place, sort_order: n, start_time: time, duration_min: 60, reason: null, arrive_mode: null, arrive_minutes: null, arrive_detail: null });
  const facts = {
    category: "museum", coords: null, booking_req: "none", booking_lead_days: null, closed_weekdays: [], closed_dates: [], closed_yearly: [], many_closed_weekdays: [],
    conflicts_with: [], evening_only: false, best_window: [], verification_status: "verified", duration_taste_min: 45, duration_typical_min: 60, duration_full_min: 90,
  };
  const bare = (id: string, name: string) => ({ id, name, nearest_station: null, station_walk_min: null, opens_at: "09:30:00", closes_at: "17:00:00", crowd_note: null, local_tip: null });
  const place = (id: string, name: string, over: object = {}) => ({ ...bare(id, name), ...facts, ...over });
  const anytime = { opens_at: null, closes_at: null };
  // Monday 23 November.
  const monday = (items: object[], places: object[], bookings: object[] = []) => ({
    ...json, trip: { ...json.trip, end_date: "2026-11-24" },
    days: [{ id: "d1", date: "2026-11-23", city_id: "kyoto-city", items }], places, stations: [], bookings,
  });
  const lines = (shared: unknown) => {
    const plan = sharedPlanFromJson(shared)!;
    const doc = planDocument(plan.state, buildTripView(plan.state, null).dayList, plan.bookings, plan.places, plan.stations, sharedStopWarnings(plan));
    return doc.days.flatMap((d) => d.entries).filter((e) => e.kind === "stop").map((e) => e.problems);
  };
  const t = copy.plan;

  it("closed that day, closing during the visit, too early for an evening place, and places that clash", () => {
    expect(lines(monday(
      [at("i1", "a", "10:00:00", 0), at("i2", "b", "16:30:00", 1), at("i3", "c", "12:00:00", 2), at("i4", "d", "13:00:00", 3), at("i5", "e", "14:00:00", 4)],
      [
        place("a", "A", { closed_weekdays: [1] }), place("b", "B"), place("c", "C", { ...anytime, evening_only: true }),
        place("d", "D", { conflicts_with: ["e"] }), place("e", "E"),
      ],
    ))).toEqual([
      [t.leftOut.closed("Monday")],
      [t.warnings.closesDuring("B", "17:00", "17:30")],
      [t.fit.beforeEvening("17:00")],
      [t.leftOut.clash("E")],
      [t.leftOut.clash("D")],
    ]);
  });

  it("closed on that date, or every year around it", () => {
    const one = (over: object) => lines(monday([at("i1", "a", "10:00:00", 0)], [place("a", "A", over)]));
    expect(one({ closed_dates: ["2026-11-23"] })).toEqual([[t.leftOut.closedDate]]);
    expect(one({ closed_yearly: ["11-20..11-25"] })[0]).toHaveLength(1);
    expect(one({ closed_yearly: ["12-20..12-25"] })).toEqual([[]]);
  });

  it("a ticket not held, until a booking for that place on that day holds it", () => {
    const items = [at("i1", "a", "10:00:00", 0)];
    const places = [place("a", "A", { booking_req: "required", booking_lead_days: 7 })];
    const held = (over: object) => [{ id: "b", type: "activity", title: "Tickets", starts_at: "2026-11-23T10:00:00+00:00", ends_at: null, starts_time_known: true, ends_time_known: null, planned_on: null, place_id: "a", ...over }];
    expect(lines(monday(items, places))).toEqual([[t.leftOut.needsTicket(7)]]);
    expect(lines(monday(items, places, held({})))).toEqual([[]]);
    expect(lines(monday(items, places, held({ starts_at: "2026-11-24T10:00:00+00:00" })))).toEqual([[t.leftOut.needsTicket(7)]]);
  });

  it("a booking for a place off the plan ('-', 0039) holds nothing, whatever its title", () => {
    const items = [at("i1", "a", "10:00:00", 0)];
    const places = [place("a", "Alpha Museum", { booking_req: "required", booking_lead_days: 7 })];
    const booking = (place_id: string | null) => [{ id: "b", type: "activity", title: "Alpha Museum", starts_at: "2026-11-23T10:00:00+00:00", ends_at: null, starts_time_known: true, ends_time_known: null, planned_on: null, place_id }];
    expect(lines(monday(items, places, booking("-")))).toEqual([[t.leftOut.needsTicket(7)]]);
    expect(lines(monday(items, places, booking(null)))).toEqual([[]]);
  });

  it("a route city Bento no longer covers, as the owner's download says it", () => {
    const shared = { ...monday([at("i1", "a", "10:00:00", 0)], [place("a", "A")]), cities: [{ ...json.cities[0], tier: "stub", nights: 4, depart_date: "2026-11-24" }] };
    expect(lines(shared)).toEqual([[t.leftOut.notCovered]]);
  });

  it("a day trip's city, off the route, that Bento no longer covers", () => {
    const base = monday([at("i1", "a", "10:00:00", 0)], [place("a", "A")]);
    const trip = (own: object) => ({ ...base, days: [{ ...base.days[0], city_id: "himeji", ...own }] });
    expect(lines(trip({ city_name: "Himeji", city_tier: "stub" }))).toEqual([[t.leftOut.notCovered]]);
    expect(lines(trip({ city_name: "Himeji", city_tier: "outline" }))).toEqual([[]]);
    // Not sent (before 0040): nothing is claimed about it.
    expect(lines(trip({}))).toEqual([[]]);
  });

  it("a hike past its daylight, from its position", () => {
    // A point in Kyoto as the database writes it (EWKB hex).
    const point = Buffer.alloc(16);
    point.writeDoubleLE(135.77, 0);
    point.writeDoubleLE(35.0, 8);
    const coords = "0101000020E6100000" + point.toString("hex");
    const [[line]] = lines(monday([at("i1", "a", "16:00:00", 0)], [place("a", "Trail", { ...anytime, category: "hike", coords })]));
    expect(line).toMatch(/daylight|dark/i);
  });

  it("never says what rests on the traveller's own limits, nor a day's end", () => {
    const late = monday([at("i1", "a", "08:00:00", 0), at("i2", "b", "22:00:00", 1)], [place("a", "A", anytime), place("b", "B", anytime)]);
    const plan = sharedPlanFromJson(late)!;
    expect(plan.state.prefs).toMatchObject({ excludes: [], mobility: [] });
    expect(lines(late)).toEqual([[], []]);
  });

  it("says nothing about a place sent without its facts (shared_trip before 0039), nor a free-text stop", () => {
    const free = { ...at("i2", "x", "16:45:00", 1), place_id: null, custom_name: "Ramen Ichiran" };
    expect(lines(monday([at("i1", "a", "16:30:00", 0), free], [bare("a", "A")]))).toEqual([[], []]);
  });
});

describe("a place's hours on one-off dates, shared (0046)", () => {
  it("reads dated_hours from shared_trip, and prints that day's hours as that day's", () => {
    const dated = { ...json, places: json.places.map((p) => (p.id === "kyt-kiyomizu" ? { ...p, verification_status: "verified", dated_hours: [{ date: "2026-11-21", opens: "06:00", closes: "08:30" }] } : p)) };
    const plan = sharedPlanFromJson(dated)!;
    expect(plan.places.get("kyt-kiyomizu")?.datedHours).toEqual([{ date: "2026-11-21", opens: "06:00", closes: "08:30" }]);
    const doc = planDocument(plan.state, buildTripView(plan.state, null).dayList, plan.bookings, plan.places, plan.stations);
    expect(doc.days[1].entries[0]).toMatchObject({ kind: "stop", hours: { opens: "06:00", closes: "08:30", thatDay: true } });
    // The 07:00 visit of two hours runs past that day's closing: the shared sheet says so.
    expect(sharedStopWarnings(plan).get("2026-11-21")?.get("kyt-kiyomizu")).toContain(copy.plan.warnings.closesDuringDated("Kiyomizu-dera", "08:30", "09:00"));
  });

  it("reads a function from before 0046, with no dated_hours, as none", () => {
    expect(sharedPlanFromJson(json)!.places.get("kyt-kiyomizu")?.datedHours).toEqual([]);
  });
});

// A part of the place shut that day (0055) rests on the place itself, so
// the companions' sheet says it too, from what shared_trip sends.
describe("a part of a place shut that day, shared (0055)", () => {
  const facts = {
    category: "museum", coords: null, booking_req: "none", booking_lead_days: null, closed_weekdays: [], closed_dates: [], closed_yearly: [], many_closed_weekdays: [],
    conflicts_with: [], evening_only: false, best_window: [], verification_status: "verified", duration_taste_min: 45, duration_typical_min: 60, duration_full_min: 90,
  };
  const shared = (over: object) => ({
    ...json, days: [{ id: "d1", date: "2026-11-21", city_id: "kyoto-city", items: [json.days[0].items[1]] }],
    places: [{ ...json.places[0], ...facts, ...over }],
  });

  it("reads part_closures from shared_trip and says so under the stop on that date", () => {
    const plan = sharedPlanFromJson(shared({ part_closures: [{ part: "main hall", dates: ["2026-11-21"] }] }))!;
    expect(sharedStopWarnings(plan).get("2026-11-21")?.get("kyt-kiyomizu")).toEqual([copy.plan.fit.partsShut(["main hall"])]);
    const other = sharedPlanFromJson(shared({ part_closures: [{ part: "main hall", dates: ["2026-11-22"] }] }))!;
    expect(sharedStopWarnings(other).size).toBe(0);
  });

  it("reads a function from before 0055, with no part_closures, as none", () => {
    const plan = sharedPlanFromJson(shared({}))!;
    expect(plan.checkable.get("kyt-kiyomizu")).not.toHaveProperty("partClosures");
    expect(sharedStopWarnings(plan).size).toBe(0);
  });
});

describe("how often a saved ride runs, on the shared sheet and the download", () => {
  const ride = "Walk 5 min to Kyoto, JR Kyoto Line · Special Rapid · Kyoto → Osaka · 3 stops · 29 min · ¥580 — IC card, no reservation. Every 15 minutes., walk 10 min";
  /** The shared trip with the second stop reached by that ride, after the first (two hours long) starts at `firstStarts`. */
  const sharedWith = (firstStarts: string) => sharedPlanFromJson({
    ...json,
    days: [{ ...json.days[0], items: [
      { ...json.days[0].items[0], start_time: "23:45:00", arrive_mode: "rail", arrive_minutes: 49, arrive_detail: ride },
      { ...json.days[0].items[1], start_time: firstStarts },
    ] }],
  })!;
  const getThere = (plan: NonNullable<ReturnType<typeof sharedPlanFromJson>>) =>
    planDocument(plan.state, buildTripView(plan.state, null).dayList, plan.bookings, plan.places, plan.stations).days[1].entries.find((e) => e.kind === "stop" && e.name === "Kodai-ji");

  it("adds the daytime caveat to a ride late in the evening, keeping the note, and the sheet says what the page says", () => {
    const late = sharedWith("21:30:00");
    const page = buildTripView(late.state, "2026-11-21").dayItems!.find((i) => i.name === "Kodai-ji")!;
    expect(page.arriveDetail).toContain(copy.plan.transit.oftenDaytime("train", true));
    expect(page.arriveDetail).toContain("IC card, no reservation. Usually about every 15 minutes.");
    expect(getThere(late)).toMatchObject({ getThere: page.arriveDetail });
  });

  it("raises a ride outside its own note's hours as a problem with the stop, on the shared sheet and the page alike", () => {
    const ropeway = "Walk 1 min to Senkoji ropeway (foot), Senkoji ropeway · Senkoji ropeway (foot) → Senkoji ropeway (top) · nonstop · 3 min · ¥500 — ¥500 one way, ¥700 return, every 15 minutes from 9:00 to 17:15., walk 2 min";
    const plan = sharedPlanFromJson({
      ...json,
      days: [{ ...json.days[0], items: [
        { ...json.days[0].items[0], start_time: "19:00:00", arrive_mode: "rail", arrive_minutes: 6, arrive_detail: ropeway },
        { ...json.days[0].items[1], start_time: "16:30:00" },
      ] }],
      places: json.places.map((p) => ({ ...p, verification_status: "verified" })),
    })!;
    // Boarded after the one-minute walk to the ropeway.
    const line = copy.plan.fit.rideOutsideHours("Senkoji ropeway", "from 09:00 to 17:15", "18:31", false);
    expect(sharedStopWarnings(plan).get("2026-11-21")?.get("kyt-kodaiji")).toContain(line);
    const page = buildTripView(plan.state, "2026-11-21").dayItems!.find((i) => i.name === "Kodai-ji")!;
    // Said once, as the stop's problem: the way-there line keeps the note itself.
    expect(page.arriveDetail).toBe(ropeway.replace("every 15 minutes", "usually about every 15 minutes"));
  });

  it("gives the opening time, not \"go later\", for a ride reached just before it starts, on the shared sheet and the page alike", () => {
    const ropeway = "Walk 1 min to Senkoji ropeway (foot), Senkoji ropeway · Senkoji ropeway (foot) → Senkoji ropeway (top) · nonstop · 3 min · ¥500 — ¥500 one way, ¥700 return, every 15 minutes from 9:00 to 17:15., walk 2 min";
    const plan = sharedPlanFromJson({
      ...json,
      days: [{ ...json.days[0], items: [
        { ...json.days[0].items[0], start_time: "09:10:00", arrive_mode: "rail", arrive_minutes: 6, arrive_detail: ropeway },
        { ...json.days[0].items[1], start_time: "06:49:00" },
      ] }],
      places: json.places.map((p) => ({ ...p, verification_status: "verified" })),
    })!;
    // The first stop ends at 08:49; the ropeway is boarded at 08:50, ten minutes before it starts.
    const said = sharedStopWarnings(plan).get("2026-11-21")?.get("kyt-kodaiji") ?? [];
    expect(said).toContain(copy.plan.fit.rideOpensSoon("Senkoji ropeway", "09:00", "08:50", false));
    expect(said.join(" ")).not.toMatch(/go later/);
  });

  it("softens the figure for a ride by day and adds nothing", () => {
    const day = sharedWith("08:00:00");
    const page = buildTripView(day.state, "2026-11-21").dayItems!.find((i) => i.name === "Kodai-ji")!;
    // Saved before softening, or re-timed into the day: it reads as a day planned now.
    expect(page.arriveDetail).toBe(ride.replace("Every 15 minutes.", "Usually about every 15 minutes."));
    expect(getThere(day)).toMatchObject({ getThere: page.arriveDetail });
  });
});
