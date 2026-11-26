/** A booking for a stop that is now planned on another date (two days
 *  swapped, a stop moved by hand): worked out from the data on every read,
 *  never stored, so it goes once the plan matches the booking again. */
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { detectGaps, movedBookingNotes, type BookingRow, type GapInput, type GapPlace } from "../gaps";

const g = copy.plan.gaps;
const longDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(copy.locale, { day: "numeric", month: "long", timeZone: "UTC" });

const ticket = (over: Partial<BookingRow> = {}): BookingRow => ({
  id: "bk-1", type: "activity", title: "Kiyomizu-dera evening ticket", startsOn: "2026-11-24", endsOn: null, cityId: "kyoto-city", toCityId: null, placeId: null, ...over,
});
const kiyomizu = (date: string, bookingReq: GapPlace["bookingReq"] = "none"): GapPlace => ({ placeId: "kyt-kiyomizu", name: "Kiyomizu-dera", date, bookingReq, bookingLeadDays: null });

const base = (over: Partial<GapInput> = {}): GapInput => ({
  startDate: "2026-11-22",
  endDate: "2026-11-27",
  cities: [{ cityId: "kyoto-city", name: "Kyoto", nights: 5, sortOrder: 0, arriveDate: "2026-11-22", departDate: "2026-11-27" }],
  bookings: [],
  places: [],
  today: "2026-09-16",
  dismissed: new Set<string>(),
  ...over,
});

const moved = (r: ReturnType<typeof detectGaps>) => [...r.gaps, ...r.dismissed].filter((x) => x.key.startsWith("booking-moved:"));

describe("a booking that no longer matches the plan", () => {
  it("says the booking's date and the stop's new date, and marks the booking", () => {
    const r = detectGaps(base({ bookings: [ticket()], places: [kiyomizu("2026-11-26")] }));
    const [gap] = moved(r);
    expect(gap).toMatchObject({
      key: "booking-moved:bk-1:kyt-kiyomizu:2026-11-26",
      severity: "worth_knowing",
      title: g.bookingMoved("Kiyomizu-dera evening ticket", longDate("2026-11-24"), "Kiyomizu-dera", longDate("2026-11-26")),
      detail: g.bookingMovedDetail,
      date: "2026-11-24",
      bookingId: "bk-1",
      movedTo: "2026-11-26",
      stopName: "Kiyomizu-dera",
    });
    expect(gap.actions).toEqual([{ label: g.askBentoMan, kind: "ask_bento_man", hint: g.askBookingMoved("Kiyomizu-dera evening ticket", longDate("2026-11-24"), "Kiyomizu-dera", longDate("2026-11-26")) }]);
  });

  it("matches a booking linked to the place by id too", () => {
    const r = detectGaps(base({ bookings: [ticket({ title: "Temple entry", placeId: "kyt-kiyomizu" })], places: [kiyomizu("2026-11-26")] }));
    expect(moved(r).map((x) => x.key)).toEqual(["booking-moved:bk-1:kyt-kiyomizu:2026-11-26"]);
  });

  // Codex finding 6: one blocking card per problem. A place that needs its
  // ticket and has none for the new date already gets the blocking "needs a
  // ticket" card; this one says why, and never blocks on its own.
  it("leaves the blocking to the ticket card when the moved visit has no ticket", () => {
    const r = detectGaps(base({ bookings: [ticket()], places: [kiyomizu("2026-11-26", "required")] }));
    expect(moved(r)[0].severity).toBe("worth_knowing");
    const blocking = r.gaps.filter((x) => x.severity === "blocking" && x.date === "2026-11-26");
    expect(blocking.map((x) => x.key)).toEqual(["ticket:kyt-kiyomizu:2026-11-26"]);
  });

  it("blocks nothing when a replacement ticket covers the new date", () => {
    const replacement = ticket({ id: "bk-2", startsOn: "2026-11-26" });
    const r = detectGaps(base({ bookings: [ticket(), replacement], places: [kiyomizu("2026-11-26", "required")] }));
    expect(moved(r).map((x) => [x.key, x.severity])).toEqual([["booking-moved:bk-1:kyt-kiyomizu:2026-11-26", "worth_knowing"]]);
    // (The test trip has no stay booked, so its "nowhere to sleep" card blocks.)
    expect(r.gaps.filter((x) => x.severity === "blocking").map((x) => x.key.split(":")[0])).not.toContain("ticket");
    expect(r.gaps.filter((x) => x.severity === "blocking").map((x) => x.key.split(":")[0])).not.toContain("booking-moved");
  });

  // Codex finding 5: a title matching two places, one still on the booking's date.
  it("judges each place a booking matches on its own", () => {
    const both = ticket({ title: "Kiyomizu-dera and Kodai-ji pass" });
    const kodaiji: GapPlace = { placeId: "kyt-kodaiji", name: "Kodai-ji", date: "2026-11-24", bookingReq: "none", bookingLeadDays: null };
    const r = detectGaps(base({ bookings: [both], places: [kiyomizu("2026-11-26"), kodaiji] }));
    expect(moved(r).map((x) => x.key)).toEqual(["booking-moved:bk-1:kyt-kiyomizu:2026-11-26"]);
  });

  it("keeps its key across runs, so a dismissal sticks", () => {
    const once = moved(detectGaps(base({ bookings: [ticket()], places: [kiyomizu("2026-11-26")] })))[0].key;
    const r = detectGaps(base({ bookings: [ticket()], places: [kiyomizu("2026-11-26")], dismissed: new Set([once]) }));
    expect(r.gaps.some((x) => x.key === once)).toBe(false);
    expect(r.dismissed.map((x) => x.key)).toContain(once);
  });

  it("disappears when the days are swapped back", () => {
    const r = detectGaps(base({ bookings: [ticket()], places: [kiyomizu("2026-11-24")] }));
    expect(moved(r)).toEqual([]);
  });

  it("nothing when the stop is on the booking's date as well, or not planned at all", () => {
    expect(moved(detectGaps(base({ bookings: [ticket()], places: [kiyomizu("2026-11-24"), kiyomizu("2026-11-26")] })))).toEqual([]);
    expect(moved(detectGaps(base({ bookings: [ticket()], places: [] })))).toEqual([]);
  });

  it("nothing for a booking with no date, a stay, or a ticket for another place", () => {
    expect(moved(detectGaps(base({ bookings: [ticket({ startsOn: null })], places: [kiyomizu("2026-11-26")] })))).toEqual([]);
    expect(moved(detectGaps(base({ bookings: [ticket({ type: "accommodation", title: "Kiyomizu-dera inn", endsOn: "2026-11-25" })], places: [kiyomizu("2026-11-26")] })))).toEqual([]);
    expect(moved(detectGaps(base({ bookings: [ticket({ title: "Gion dinner" })], places: [kiyomizu("2026-11-26")] })))).toEqual([]);
  });
});

describe("movedBookingNotes: the day box's note", () => {
  it("on the booking's date and on the stop's new date, keyed by booking", () => {
    const r = detectGaps(base({ bookings: [ticket()], places: [kiyomizu("2026-11-26")] }));
    const note = copy.bookings.notMatching("24 Nov", "Kiyomizu-dera", "26 Nov");
    expect(movedBookingNotes([...r.gaps, ...r.dismissed], "2026-11-24")).toEqual(new Map([["bk-1", note]]));
    expect(movedBookingNotes([...r.gaps, ...r.dismissed], "2026-11-26")).toEqual(new Map([["bk-1", note]]));
    expect(movedBookingNotes([...r.gaps, ...r.dismissed], "2026-11-25")).toEqual(new Map());
  });
});
