/** Which of Japan's three busy seasons a trip falls in
 *  (docs/bento/60-direction/busy-seasons.md). */
import { describe, expect, it } from "vitest";
import { detectGaps } from "@/lib/vault/gaps";
import { bentoManTip } from "@/lib/vault/bento-man-tip";
import { busyInDays, busyInMonth, busyNotes, busySeasons } from "../busy-seasons";

const ids = (start: string, end = start) => busySeasons(start, end).map((s) => s.id);

describe("busySeasons", () => {
  it.each([
    ["golden-week", "2027-04-24", "2027-05-06", "2027-04-23", "2027-05-07"],
    ["obon", "2027-08-07", "2027-08-16", "2027-08-06", "2027-08-17"],
    ["new-year", "2026-12-25", "2027-01-05", "2026-12-24", "2027-01-06"],
  ])("%s counts its first and last day, and no other", (id, first, last, before, after) => {
    expect(ids(first)).toEqual([id]);
    expect(ids(last)).toEqual([id]);
    expect(ids(before)).toEqual([]);
    expect(ids(after)).toEqual([]);
  });

  it("counts the trip's own first and last day", () => {
    expect(ids("2027-04-14", "2027-04-24")).toEqual(["golden-week"]);
    expect(ids("2027-04-14", "2027-04-23")).toEqual([]);
    expect(ids("2027-05-06", "2027-05-20")).toEqual(["golden-week"]);
  });

  it("knows a season the trip wraps round", () => {
    expect(ids("2027-04-01", "2027-05-31")).toEqual(["golden-week"]);
  });

  it("gives New Year the year it starts, from either side", () => {
    for (const day of ["2026-12-31", "2027-01-02"]) {
      expect(busySeasons(day, day)).toEqual([{ id: "new-year", key: "busy:new-year:2026", start: "2026-12-25", end: "2027-01-05" }]);
    }
  });

  it("gives every time round a season comes, in order", () => {
    expect(ids("2027-05-01", "2027-08-10")).toEqual(["golden-week", "obon"]);
    expect(busySeasons("2027-01-01", "2027-12-31").map((s) => s.key))
      .toEqual(["busy:new-year:2026", "busy:golden-week:2027", "busy:obon:2027", "busy:new-year:2027"]);
  });

  it("gives none for a range longer than a trip can be", () => {
    expect(ids("2027-01-01", "2028-01-02")).toHaveLength(4); // 366 nights, the most
    expect(ids("2027-01-01", "2028-01-03")).toEqual([]);
    // A year half typed into the field.
    expect(ids("0002-05-01", "2027-05-01")).toEqual([]);
  });

  it("gives none for dates that aren't a range", () => {
    expect(ids("2027-05-10", "2027-05-01")).toEqual([]);
    expect(ids("", "")).toEqual([]);
    expect(ids("soon", "later")).toEqual([]);
  });
});

describe("busyInMonth", () => {
  it.each([
    ["2027-04", ["golden-week"]],
    ["2027-05", ["golden-week"]],
    ["2027-08", ["obon"]],
    ["2026-12", ["new-year"]],
    ["2027-01", ["new-year"]],
    ["2027-02", []],
    ["2027-11", []],
    ["", []],
  ])("%s", (month, expected) => {
    expect(busyInMonth(month).map((s) => s.id)).toEqual(expected);
  });
});

describe("busyInDays", () => {
  const ids = (start: string, days: number) => busyInDays(start, days).map((s) => s.id);
  it("counts the first day as one of them", () => {
    expect(ids("2027-04-20", 4)).toEqual([]);
    expect(ids("2027-04-20", 5)).toEqual(["golden-week"]);
    expect(ids("2027-08-16", 1)).toEqual(["obon"]);
  });
  it("gives none, and doesn't throw, for a date still being typed", () => {
    for (const start of ["", "20271-04-24", "275760-12-31"]) expect(ids(start, 5)).toEqual([]);
  });
});

describe("busyNotes", () => {
  const trip = { start: "2026-12-28", end: "2027-01-08", today: "2026-12-11", dismissed: new Set<string>() };

  it("says the season, its dates and what to do", () => {
    const { live, dismissed } = busyNotes(trip);
    expect(dismissed).toEqual([]);
    expect(live).toHaveLength(1);
    expect(live[0].key).toBe("busy:new-year:2026");
    expect(live[0].title).toBe("Your trip overlaps New Year (about 25 Dec to 5 Jan).");
    expect(live[0].detail).toContain("close for several days");
    expect(live[0].detail).toContain("Book your hotels and train seats early");
  });

  it("puts a dismissed one aside, for that year only", () => {
    const set = busyNotes({ ...trip, dismissed: new Set(["busy:new-year:2026"]) });
    expect(set.live).toEqual([]);
    expect(set.dismissed.map((n) => n.key)).toEqual(["busy:new-year:2026"]);
    expect(busyNotes({ ...trip, start: "2027-12-28", end: "2028-01-03", dismissed: new Set(["busy:new-year:2026"]) }).live).toHaveLength(1);
  });

  it("still says the second New Year of a long trip, with the first over or dismissed", () => {
    const long = { start: "2027-01-01", end: "2027-12-31" };
    const keys = (over: object) => busyNotes({ ...trip, ...long, ...over }).live.map((n) => n.key);
    expect(keys({ today: "2027-09-01" })).toEqual(["busy:new-year:2027"]);
    expect(keys({ dismissed: new Set(["busy:new-year:2026"]) })).toContain("busy:new-year:2027");
  });

  it("stays through the season's last day, then goes", () => {
    expect(busyNotes({ ...trip, today: "2027-01-05" }).live).toHaveLength(1);
    expect(busyNotes({ ...trip, today: "2027-01-06" }).live).toEqual([]);
  });

  it("goes when the trip is over, though the season isn't", () => {
    expect(busyNotes({ ...trip, end: "2027-01-02", today: "2027-01-03" }).live).toEqual([]);
  });

  it("says nothing without both dates", () => {
    expect(busyNotes({ ...trip, start: null })).toEqual({ live: [], dismissed: [] });
    expect(busyNotes({ ...trip, end: null })).toEqual({ live: [], dismissed: [] });
  });

  it("leaves the gap report alone", () => {
    const input = { startDate: trip.start, endDate: trip.end, cities: [], days: [], bookings: [], places: new Map(), today: trip.today };
    const report = (dismissed: Set<string>) => detectGaps({ ...input, dismissed } as unknown as Parameters<typeof detectGaps>[0]);
    const plain = report(new Set());
    const marked = report(new Set(["busy:new-year:2026"]));
    expect(marked).toEqual(plain);
    expect(bentoManTip(marked, { calm: false, hasRoute: true })).toEqual(bentoManTip(plain, { calm: false, hasRoute: true }));
  });
});
