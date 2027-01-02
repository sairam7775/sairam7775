import { describe, expect, it } from "vitest";
import type { RouteLegAssessment } from "@/lib/engine/route";
import { bentoManTip } from "../bento-man-tip";
import { detectGaps, type BookingRow, type GapCity } from "../gaps";
import { luggageNotes } from "../luggage";
import { edges } from "@/lib/transit/seed";
import { copy } from "@/copy";

const NOZOMI = "Tokaido–Sanyo Shinkansen · Nozomi";
const LOCAL = "JR Kyoto Line · Special Rapid";

/** One leg on these lines; with no lines given, one Bento couldn't work out. */
const leg = (from: string, to: string, ...lines: string[]): RouteLegAssessment => ({
  fromCityId: from, toCityId: to, movingTo: to, minutes: null, fareJpy: null, fareKind: "estimate", summary: "", lines,
  ...(lines.length
    ? { rides: lines.map((line) => ({ operator: null, line, fromStationId: "a", toStationId: "b", fromName: "A", toName: "B", fareJpy: 0, fareExact: true, fareRun: null, unpriced: false })) }
    : {}),
});

const kyoto = (nights = 5): GapCity => ({ cityId: "kyoto-city", name: "Kyoto", nights, sortOrder: 0, arriveDate: "2026-11-22", departDate: "2026-11-27" });
const hiroshima: GapCity = { cityId: "hiroshima-city", name: "Hiroshima", nights: 2, sortOrder: 2, arriveDate: "2026-11-27", departDate: "2026-11-29" };

const notes = (legs: RouteLegAssessment[] | null, over: Partial<Parameters<typeof luggageNotes>[0]> = {}) =>
  luggageNotes({
    cities: [kyoto(), hiroshima],
    travelDays: new Map(legs ? [["2026-11-27", legs]] : []),
    today: "2026-09-16",
    dismissed: new Set<string>(),
    ...over,
  });
const direct = (...lines: string[]) => [leg("kyoto-city", "hiroshima-city", ...lines)];

describe("luggageNotes", () => {
  it("names the Shinkansen and the date to send by", () => {
    expect(notes(direct(NOZOMI))).toEqual({
      live: [{
        key: "luggage:kyoto-city:hiroshima-city",
        date: "2026-11-27",
        title: "Kyoto → Hiroshima, 27 Nov: got a big case?",
        detail: "This trip uses the Tokaido–Sanyo Shinkansen. A case over 160 cm (length + width + height) needs a seat with luggage space, booked ahead at no extra cost. Or send it ahead from your hotel, by 25 Nov.",
      }],
      dismissed: [],
    });
  });

  it("leaves sending ahead out after one night", () => {
    const [n] = notes(direct(NOZOMI), { cities: [kyoto(1), hiroshima] }).live;
    expect(n.detail).toContain("uses the Tokaido–Sanyo Shinkansen");
    expect(n.detail).not.toContain("send");
  });

  it("offers sending ahead after exactly two nights", () => {
    expect(notes(direct(LOCAL), { cities: [kyoto(2), hiroshima] }).live).toHaveLength(1);
  });

  it("offers only sending ahead on an ordinary train", () => {
    const [n] = notes(direct(LOCAL)).live;
    expect(n.title).toBe("Kyoto → Hiroshima, 27 Nov: travel light?");
    expect(n.detail).toBe("You can send your bags ahead from your hotel, by 25 Nov.");
    expect(n.detail).not.toContain("160 cm");
  });

  it("has no card for an ordinary train after one night", () => {
    expect(notes(direct(LOCAL), { cities: [kyoto(1), hiroshima] }).live).toEqual([]);
  });

  it.each([
    ["a leg without rides", direct()],
    ["no entry for the date", null],
    ["an unknown leg beside a known one", [leg("kyoto-city", "himeji", LOCAL), leg("himeji", "hiroshima-city")]],
  ])("says to check when the trains aren't known: %s", (_, legs) => {
    const [n] = notes(legs).live;
    expect(n.title).toBe("Kyoto → Hiroshima, 27 Nov: got a big case?");
    expect(n.detail).toBe("If your train is a Shinkansen, a case over 160 cm (length + width + height) may need a seat with luggage space. Check when you book. Or send it ahead from your hotel, by 25 Nov.");
    expect(n.detail).not.toContain("uses the");
  });

  it.each([
    ["first", "Tokaido–Sanyo Shinkansen · Hikari", LOCAL],
    ["second", LOCAL, "Sanyo Shinkansen · Nozomi"],
  ])("finds the Shinkansen on either leg through a stop: the %s", (_, a, b) => {
    const himeji: GapCity = { cityId: "himeji", name: "Himeji", nights: 0, sortOrder: 1, arriveDate: null, departDate: null };
    const { live } = notes([leg("kyoto-city", "himeji", a), leg("himeji", "hiroshima-city", b)], { cities: [hiroshima, himeji, kyoto()] });
    expect(live).toHaveLength(1);
    expect(live[0].title).toBe("Kyoto → Hiroshima, 27 Nov: got a big case?");
    expect(live[0].detail).toContain("Sanyo Shinkansen");
  });

  it("names a known Shinkansen even when the other leg isn't known", () => {
    const { detail } = notes([leg("kyoto-city", "himeji"), leg("himeji", "hiroshima-city", "Sanyo Shinkansen · Nozomi")]).live[0];
    expect(detail).toContain("uses the Sanyo Shinkansen.");
    expect(detail).not.toContain("Check when you book");
  });

  it("ignores other Shinkansen", () => {
    const [n] = notes(direct("Tohoku Shinkansen · Hayabusa")).live;
    expect(n.title).toMatch(/travel light\?$/);
    expect(n.detail).not.toContain("160 cm");
  });

  it("drops past moves and past send-by dates", () => {
    expect(notes(direct(NOZOMI), { today: "2026-11-28" }).live).toEqual([]);
    expect(notes(direct(NOZOMI), { today: "2026-11-27" }).live).toHaveLength(1);
    const tomorrow = notes(direct(NOZOMI), { today: "2026-11-26" }).live;
    expect(tomorrow).toHaveLength(1);
    expect(tomorrow[0].detail).not.toContain("send");
    expect(notes(direct(NOZOMI), { today: "2026-11-25" }).live[0].detail).toContain("by 25 Nov");
  });

  it("works out send-by across a month end", () => {
    const late = { ...hiroshima, arriveDate: "2026-12-01" };
    const [n] = notes(null, { cities: [kyoto(), late] }).live;
    expect(n.title).toContain("1 Dec");
    expect(n.detail).toContain("by 29 Nov");
  });

  it("returns nothing without dates", () => {
    const undated = [kyoto(), hiroshima].map((c) => ({ ...c, arriveDate: null, departDate: null }));
    expect(notes(null, { cities: undated })).toEqual({ live: [], dismissed: [] });
  });

  it("has no card between two stays in the same city", () => {
    expect(notes(null, { cities: [kyoto(), { ...hiroshima, cityId: "kyoto-city", name: "Kyoto" }] }).live).toEqual([]);
  });

  it("puts dismissed notes aside", () => {
    const r = notes(direct(NOZOMI), { dismissed: new Set(["luggage:kyoto-city:hiroshima-city"]) });
    expect(r.live).toEqual([]);
    expect(r.dismissed.map((n) => n.key)).toEqual(["luggage:kyoto-city:hiroshima-city"]);
  });

  it("sorts by date", () => {
    const osaka: GapCity = { cityId: "osaka-city", name: "Osaka", nights: 2, sortOrder: 3, arriveDate: "2026-11-29", departDate: "2026-12-01" };
    expect(notes(null, { cities: [osaka, hiroshima, kyoto()] }).live.map((n) => n.date)).toEqual(["2026-11-27", "2026-11-29"]);
  });

  it("covers exactly the Shinkansen in Bento's train data that have the rule", () => {
    const named = new Set([...new Set(edges.map((e) => e.line))].filter((line) => line && notes(direct(line)).live[0].detail.includes("uses the")));
    expect([...named].sort()).toEqual([
      "Kyushu Shinkansen · Sakura",
      "Kyushu Shinkansen · Sakura or Tsubame",
      "Nishi Kyushu Shinkansen · Kamome",
      "Sanyo Shinkansen · Nozomi",
      "Sanyo Shinkansen · Sakura",
      "Sanyo Shinkansen · Sakura (Fukuyama–Hiroshima)",
      "Tokaido Shinkansen · Hikari",
      "Tokaido Shinkansen · Hikari (Kyoto–Mishima)",
      "Tokaido Shinkansen · Hikari (Nagoya–Maibara)",
      "Tokaido Shinkansen · Hikari (Nagoya–Mishima)",
      "Tokaido Shinkansen · Hikari (Shin-Osaka–Mishima)",
      "Tokaido Shinkansen · Kodama",
      "Tokaido Shinkansen · Kodama (Kyoto–Atami)",
      "Tokaido Shinkansen · Kodama (Nagoya–Atami)",
      "Tokaido Shinkansen · Kodama (Shin-Osaka–Atami)",
      "Tokaido Shinkansen · Nozomi",
      "Tokaido–Sanyo Shinkansen · Hikari",
      "Tokaido–Sanyo Shinkansen · Nozomi",
    ]);
  });

  it("leaves the gap report alone", () => {
    const booked = (type: BookingRow["type"], title: string, startsOn: string, endsOn: string, cityId: string | null, toCityId: string | null = null): BookingRow =>
      ({ id: title, type, title, startsOn, endsOn, cityId, toCityId, placeId: null });
    const report = (...dismissed: string[]) => detectGaps({
      startDate: "2026-11-22", endDate: "2026-11-29", cities: [kyoto(), hiroshima], places: [], today: "2026-09-16",
      bookings: [
        booked("flight", "Flight in", "2026-11-22", "2026-11-22", null),
        booked("accommodation", "Kyoto hotel", "2026-11-22", "2026-11-27", "kyoto-city"),
        booked("transport", "Train", "2026-11-27", "2026-11-27", "kyoto-city", "hiroshima-city"),
        booked("accommodation", "Hiroshima hotel", "2026-11-27", "2026-11-29", "hiroshima-city"),
      ],
      dismissed: new Set(dismissed),
    });
    const [{ key }] = notes(direct(NOZOMI)).live;
    const plain = report();
    // Fully booked: nothing missing, before and after the note is dismissed.
    expect(plain).toMatchObject({ gaps: [], dismissed: [], blocking: 0, coveredNights: 7, totalNights: 7 });
    expect(report(key)).toEqual(plain);
    expect(bentoManTip(report(key), { calm: false, hasRoute: true })).toEqual(bentoManTip(plain, { calm: false, hasRoute: true }));
    expect(bentoManTip(plain, { calm: false, hasRoute: true }).tip).toBe(copy.vault.bentoMan.allSet);
  });
});
