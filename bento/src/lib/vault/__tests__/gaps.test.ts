import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { detectGaps, nightsOf, type BookingRow, type GapCity, type GapInput, type GapPlace } from "../gaps";

const cities: GapCity[] = [
  { cityId: "osaka-city", name: "Osaka", nights: 2, sortOrder: 0, arriveDate: "2026-11-20", departDate: "2026-11-22" },
  { cityId: "kyoto-city", name: "Kyoto", nights: 5, sortOrder: 1, arriveDate: "2026-11-22", departDate: "2026-11-27" },
  { cityId: "hiroshima-city", name: "Hiroshima", nights: 2, sortOrder: 2, arriveDate: "2026-11-27", departDate: "2026-11-29" },
];

const hotel = (title: string, from: string, to: string, cityId: string): BookingRow => ({
  id: title, type: "accommodation", title, startsOn: from, endsOn: to, cityId, toCityId: null, placeId: null,
});

const base = (over: Partial<GapInput> = {}): GapInput => ({
  startDate: "2026-11-20",
  endDate: "2026-11-29",
  cities,
  bookings: [],
  places: [],
  today: "2026-09-16",
  dismissed: new Set<string>(),
  ...over,
});

describe("nightsOf", () => {
  it("counts nights, not days — the last date is a departure", () => {
    expect(nightsOf("2026-11-20", "2026-11-29")).toHaveLength(9);
    expect(nightsOf("2026-11-20", "2026-11-21")).toEqual(["2026-11-20"]);
    expect(nightsOf("2026-11-20", "2026-11-20")).toEqual([]);
    expect(nightsOf(null, "2026-11-29")).toEqual([]);
  });
});

describe("detectGaps — a bed for every night", () => {
  it("marks a same-day trip, and only that", () => {
    const day = detectGaps(base({ startDate: "2026-11-20", endDate: "2026-11-20" }));
    expect(day.totalNights).toBe(0);
    expect(day.sameDay).toBe(true);
    expect(detectGaps(base({ startDate: null, endDate: null })).sameDay).toBe(false);
    expect(detectGaps(base({ startDate: "2026-11-20", endDate: null })).sameDay).toBe(false);
    expect(detectGaps(base()).sameDay).toBe(false);
  });

  it("marks a trip with an arrival date and no leaving date yet, and only that", () => {
    const open = detectGaps(base({ startDate: "2026-11-20", endDate: null }));
    expect(open.totalNights).toBe(0);
    expect(open.arrivalOnly).toBe(true);
    expect(open.sameDay).toBe(false);
    expect(detectGaps(base({ startDate: null, endDate: null })).arrivalOnly).toBe(false);
    expect(detectGaps(base({ startDate: "2026-11-20", endDate: "2026-11-20" })).arrivalOnly).toBe(false);
    expect(detectGaps(base()).arrivalOnly).toBe(false);
  });

  it("names the night, where it is, and what it sits between", () => {
    const r = detectGaps(base({
      bookings: [
        hotel("Hotel Kanra", "2026-11-20", "2026-11-22", "osaka-city"),
        hotel("Kyoto Machiya", "2026-11-22", "2026-11-26", "kyoto-city"),
        hotel("Miyajima ryokan", "2026-11-27", "2026-11-29", "hiroshima-city"),
      ],
    }));
    const bed = r.gaps.find((g) => g.key.startsWith("bed:"))!;
    expect(bed.severity).toBe("blocking");
    expect(bed.title).toBe("You have nowhere to sleep on the night of 26 November in Kyoto.");
    expect(bed.detail).toMatch(/Kyoto Machiya runs through the 25 Nov/);
    expect(bed.detail).toMatch(/Miyajima ryokan starts on the 27 Nov/);
    expect(r.coveredNights).toBe(8);
    expect(r.totalNights).toBe(9);
    expect(r.blocking).toBe(1);
  });

  it("runs consecutive uncovered nights in one city together as one sentence", () => {
    const r = detectGaps(base({
      bookings: [hotel("Hotel Kanra", "2026-11-20", "2026-11-22", "osaka-city"), hotel("Miyajima ryokan", "2026-11-27", "2026-11-29", "hiroshima-city")],
    }));
    const beds = r.gaps.filter((g) => g.key.startsWith("bed:"));
    expect(beds).toHaveLength(1);
    expect(beds[0].title).toBe("You have nowhere to sleep on 5 nights, 22 November to 26 November in Kyoto.");
  });

  it("splits a run that crosses cities, so each city names its own nights", () => {
    const r = detectGaps(base({ bookings: [hotel("Hotel Kanra", "2026-11-20", "2026-11-22", "osaka-city")] }));
    const beds = r.gaps.filter((g) => g.key.startsWith("bed:")).map((g) => g.title);
    expect(beds).toEqual([
      "You have nowhere to sleep on 5 nights, 22 November to 26 November in Kyoto.",
      "You have nowhere to sleep on 2 nights, 27 November to 28 November in Hiroshima.",
    ]);
  });

  it("is quiet when every night has a bed", () => {
    const r = detectGaps(base({
      bookings: [
        hotel("Hotel Kanra", "2026-11-20", "2026-11-22", "osaka-city"),
        hotel("Kyoto Machiya", "2026-11-22", "2026-11-27", "kyoto-city"),
        hotel("Miyajima ryokan", "2026-11-27", "2026-11-29", "hiroshima-city"),
      ],
    }));
    expect(r.gaps.filter((g) => g.key.startsWith("bed:"))).toEqual([]);
    expect(r.coveredNights).toBe(9);
    expect(r.blocking).toBe(0);
  });

  it("has no nights at all without dates, and raises nothing about beds", () => {
    const r = detectGaps(base({ startDate: null, endDate: null }));
    expect(r.nights).toEqual([]);
    expect(r.gaps.filter((g) => g.key.startsWith("bed:"))).toEqual([]);
  });
});

describe("detectGaps — a bed in the right city", () => {
  const osakaOnly: GapCity[] = [{ cityId: "osaka-city", name: "Osaka", nights: 1, sortOrder: 0, arriveDate: "2026-11-20", departDate: "2026-11-21" }];
  const oneNight = (b: BookingRow) => detectGaps(base({ endDate: "2026-11-21", cities: osakaOnly, bookings: [b] }));

  it("a hotel in another city doesn't cover the night", () => {
    const r = oneNight(hotel("Kyoto Machiya", "2026-11-20", "2026-11-21", "kyoto-city"));
    expect(r.coveredNights).toBe(0);
    expect(r.gaps.some((g) => g.key.startsWith("bed:") && g.severity === "blocking")).toBe(true);
  });
  it("a hotel in the same city does", () => {
    expect(oneNight(hotel("Hotel Kanra", "2026-11-20", "2026-11-21", "osaka-city")).coveredNights).toBe(1);
  });
  it("a hotel with no city is given the benefit of the doubt", () => {
    const noCity = { ...hotel("Somewhere", "2026-11-20", "2026-11-21", "x"), cityId: null };
    expect(oneNight(noCity).coveredNights).toBe(1);
  });
  it("a night the route doesn't place is covered by any hotel that night", () => {
    const r = detectGaps(base({ endDate: "2026-11-21", cities: [], bookings: [hotel("Kyoto Machiya", "2026-11-20", "2026-11-21", "kyoto-city")] }));
    expect(r.coveredNights).toBe(1);
  });
});

describe("detectGaps — tickets", () => {
  const teamlab: GapPlace = { placeId: "osk-teamlab-botanical", name: "teamLab Botanical Garden", date: "2026-11-21", bookingReq: "required", bookingLeadDays: 14 };

  it("a required ticket with none recorded blocks, and says the planner will leave it out", () => {
    const r = detectGaps(base({ places: [teamlab] }));
    const g = r.gaps.find((x) => x.key.startsWith("ticket:"))!;
    expect(g.severity).toBe("blocking");
    expect(g.title).toMatch(/teamLab Botanical Garden needs a ticket/);
    expect(g.detail).toMatch(/leave it out of the day until a booking exists/);
  });

  it("stays blocking once the lead window is in reach — and says how close", () => {
    const r = detectGaps(base({ places: [teamlab], today: "2026-11-10" }));
    const g = r.gaps.find((x) => x.key.startsWith("ticket:"))!;
    expect(g.severity).toBe("blocking");
    expect(g.daysLeft).toBe(11);
    expect(g.detail).toMatch(/11 days from closing/);
  });

  it("a window that has passed is the most urgent, not the least", () => {
    const r = detectGaps(base({ places: [teamlab], today: "2026-11-21" }));
    const g = r.gaps.find((x) => x.key.startsWith("ticket:"))!;
    expect(g.severity).toBe("blocking");
    expect(g.detail).toMatch(/window is gone/);
  });

  it("one ticket does not hold every ticketed place that day", () => {
    const ghibli: GapPlace = { placeId: "ghibli", name: "Ghibli Museum (Mitaka)", date: "2026-11-21", bookingReq: "required", bookingLeadDays: 30 };
    const r = detectGaps(base({
      places: [teamlab, ghibli],
      bookings: [{ id: "b1", type: "activity", title: "teamLab Botanical Garden 19:00", startsOn: "2026-11-21", endsOn: null, cityId: null, toCityId: null, placeId: null }],
    }));
    expect(r.gaps.filter((g) => g.key.startsWith("ticket:")).map((g) => g.key)).toEqual(["ticket:ghibli:2026-11-21"]);
  });

  it("the Add a booking action carries the place, so the booking links to it", () => {
    const g = detectGaps(base({ places: [teamlab] })).gaps.find((x) => x.key.startsWith("ticket:"))!;
    expect(g.actions[0]).toMatchObject({ kind: "add_booking", placeId: "osk-teamlab-botanical", title: "teamLab Botanical Garden" });
  });

  it("a place that needs no booking is never a gap", () => {
    const r = detectGaps(base({
      places: [{ placeId: "kyt-fushimi-inari", name: "Fushimi Inari", date: "2026-11-23", bookingReq: "none", bookingLeadDays: null }],
    }));
    expect(r.gaps.filter((g) => g.key.startsWith("ticket"))).toEqual([]);
  });

  it("a recommended booking is raised only while there is time to act", () => {
    const rec: GapPlace = { placeId: "osk-kaiyukan", name: "Kaiyukan", date: "2026-11-21", bookingReq: "recommended", bookingLeadDays: 7 };
    expect(detectGaps(base({ places: [rec] })).gaps.filter((g) => g.key.startsWith("ticket-soon"))).toEqual([]);
    const near = detectGaps(base({ places: [rec], today: "2026-11-18" }));
    expect(near.gaps.find((g) => g.key.startsWith("ticket-soon"))!.severity).toBe("closing");
  });

  it("a held ticket closes the gap", () => {
    const r = detectGaps(base({
      places: [teamlab],
      bookings: [{ id: "b1", type: "activity", title: "teamLab", startsOn: "2026-11-21", endsOn: null, cityId: "osaka-city", toCityId: null, placeId: "osk-teamlab-botanical" }],
    }));
    expect(r.gaps.filter((g) => g.key.startsWith("ticket"))).toEqual([]);
  });
});

describe("detectGaps — moves and dismissals", () => {
  it("raises an unbooked city change as worth knowing, not blocking", () => {
    const r = detectGaps(base());
    const moves = r.gaps.filter((g) => g.key.startsWith("move:"));
    expect(moves).toHaveLength(2);
    expect(moves.every((m) => m.severity === "worth_knowing")).toBe(true);
    expect(moves[0].detail).toMatch(/Local trains need no booking/);
  });

  it("asks for a flight where the move is by air, and says to book it early", () => {
    const r = detectGaps(base({ flyingDates: new Set(["2026-11-27"]) }));
    const [train, air] = ["move:osaka-city:kyoto-city", "move:kyoto-city:hiroshima-city"].map((k) => r.gaps.find((g) => g.key === k)!);
    expect(train).toMatchObject({ bookingType: "transport", detail: copy.plan.gaps.noMoveDetail });
    expect(air).toMatchObject({ severity: "worth_knowing", bookingType: "flight", detail: copy.plan.gaps.noFlightDetail });
    expect(air.actions[0]).toMatchObject({ kind: "add_booking", hint: "flight" });
    expect(air.detail).not.toMatch(/IC card|usually fine/);
  });

  it("a flight between two of the trip's cities is not the flight to Japan", () => {
    const flight = (over: Partial<BookingRow>): BookingRow => ({ id: "f1", type: "flight", title: "NH683", startsOn: "2026-11-27", endsOn: null, cityId: "kyoto-city", toCityId: "hiroshima-city", placeId: null, ...over });
    const keys = (...bookings: BookingRow[]) => detectGaps(base({ bookings, flyingDates: new Set(["2026-11-27"]) })).gaps.map((g) => g.key).filter((k) => k === "flight:none" || k === "move:kyoto-city:hiroshima-city");
    expect(keys(flight({}))).toEqual(["flight:none"]);
    // Saved with only where it goes, on the day of the move.
    expect(keys(flight({ cityId: null }))).toEqual(["flight:none"]);
    // Landing in Japan, or going home, named with a trip city or none.
    expect(keys(flight({}), flight({ id: "f2", startsOn: "2026-11-20", cityId: null, toCityId: "osaka-city" }))).toEqual([]);
    expect(keys(flight({ startsOn: "2026-11-29", cityId: "hiroshima-city", toCityId: null }))).toEqual(["move:kyoto-city:hiroshima-city"]);
    expect(keys(flight({ startsOn: "2026-11-20", cityId: null, toCityId: null }))).toEqual(["move:kyoto-city:hiroshima-city"]);
  });

  it("a flight on the trip's first or last day is the one to or from Japan, whatever cities it names", () => {
    const reminded = (over: Partial<BookingRow>) => detectGaps(base({ bookings: [{ id: "f1", type: "flight", title: "NH1", startsOn: null, endsOn: null, cityId: "osaka-city", toCityId: "hiroshima-city", placeId: null, ...over }] })).gaps.some((g) => g.key === "flight:none");
    // One ticket with a connection, or an open jaw saved as one booking.
    for (const startsOn of ["2026-11-19", "2026-11-20", "2026-11-29", "2026-11-30"]) expect(reminded({ startsOn }), startsOn).toBe(false);
    // Not a day in between, nor an old one left behind when the trip's dates moved.
    for (const startsOn of ["2026-11-21", "2026-11-28", "2026-11-15", "2026-12-05", null]) expect(reminded({ startsOn }), String(startsOn)).toBe(true);
    // Out of the Americas in the evening: in Japan two dates later.
    expect(reminded({ startsOn: "2026-11-18", endsOn: "2026-11-20" })).toBe(false);
    expect(reminded({ startsOn: "2026-11-18", endsOn: "2026-11-18" })).toBe(true);
    // To a city taken off the route: still inside Japan.
    expect(reminded({ startsOn: "2026-11-25", toCityId: "fukuoka-city" })).toBe(true);
  });

  it("never says a move by train needs no reservation: some trains are reserved seats only", () => {
    const { detail } = detectGaps(base()).gaps.find((g) => g.key === "move:kyoto-city:hiroshima-city")!;
    expect(detail).not.toMatch(/no reservation/);
    expect(detail).toMatch(/reserved seats only, so check the train or bus/);
  });

  it("sends a move's cities to the booking form", () => {
    const move = detectGaps(base()).gaps.find((g) => g.key === "move:kyoto-city:hiroshima-city")!;
    expect(move.actions[0]).toMatchObject({ kind: "add_booking", fromCityId: "kyoto-city", toCityId: "hiroshima-city" });
  });

  it("a booked move stops being a gap", () => {
    const r = detectGaps(base({
      bookings: [{ id: "t1", type: "transport", title: "Nozomi", startsOn: "2026-11-27", endsOn: null, cityId: "kyoto-city", toCityId: "hiroshima-city", placeId: null }],
    }));
    expect(r.gaps.filter((g) => g.key === "move:kyoto-city:hiroshima-city")).toEqual([]);
  });

  it("a dismissed gap moves out of the live list but is kept", () => {
    const live = detectGaps(base());
    const key = live.gaps[0].key;
    const after = detectGaps(base({ dismissed: new Set([key]) }));
    expect(after.gaps.map((g) => g.key)).not.toContain(key);
    expect(after.dismissed.map((g) => g.key)).toContain(key);
  });

  it("sorts blocking first, then closing, then worth knowing", () => {
    const r = detectGaps(base({
      places: [{ placeId: "p", name: "teamLab", date: "2026-11-21", bookingReq: "required", bookingLeadDays: null }],
    }));
    const sev = r.gaps.map((g) => g.severity);
    expect(sev.indexOf("blocking")).toBeLessThan(sev.lastIndexOf("worth_knowing"));
  });
});
