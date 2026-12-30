import { describe, expect, it } from "vitest";
import { hardFilter } from "@/lib/engine/filter";
import { allPlaces } from "./index";
import { afterHoliday, andDayAfter, exceptHolidays, holidaysToNextDay, HOLIDAYS_2027, nthWeekdayIn2027, weekdaysIn2027 } from "./holiday-shift";
import { seedToPlaceInput } from "./to-input";

describe("a closing day that falls on a public holiday", () => {
  it("moves to the next weekday that isn't a holiday", () => {
    expect(afterHoliday([1])).toEqual(["2027-01-12", "2027-03-23", "2027-05-06", "2027-07-20", "2027-09-21", "2027-10-12"]);
    expect(afterHoliday([2])).toEqual(["2027-02-24", "2027-05-06", "2027-11-24"]);
    expect(afterHoliday([3])).toEqual(["2027-05-06", "2027-08-12", "2027-11-04"]);
  });

  it("holds the 17 holidays the Cabinet Office lists for 2027", () => {
    expect(HOLIDAYS_2027.length).toBe(17);
  });

  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const closedOn = (id: string, date: string) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }),
    { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1],
    { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set() } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("keeps the planner away the day after, and no other week", () => {
    const cases: [string, string, string][] = [
      ["kyt-national-museum", "2027-01-12", "2027-01-19"], ["tky-national-museum", "2027-07-20", "2027-07-27"], ["ykh-cup-noodles", "2027-02-24", "2027-02-17"],
      ["kzw-suzuki-museum", "2027-10-12", "2027-10-19"], ["nao-lee-ufan", "2027-03-23", "2027-03-30"], ["inu-urakuen", "2027-08-12", "2027-08-19"],
      ["nah-museum", "2027-09-21", "2027-09-28"], ["nah-fukushuen", "2027-06-24", "2027-07-01"],
      // Its own rules: the day after any holiday; the day before; not in its open weeks.
      ["sen-city-museum", "2027-02-12", "2027-02-19"], ["sgo-minkaen", "2027-02-10", "2027-02-17"], ["nko-tamozawa", "2027-11-24", "2027-05-06"],
    ];
    for (const [id, shut, open] of cases) expect([closedOn(id, shut), closedOn(id, open)], id).toEqual([true, false]);
  });

  // Senior tester, 24 Dec 2026: their own 2027 calendars and rules.
  it("leaves them open where their calendar does", () => {
    const open: [string, string][] = [["nao-chichu", "2027-05-04"], ["tak-shikoku-mura", "2027-05-05"], ["osk-museum-of-history", "2027-05-06"],
      ["tky-imperial-east-garden", "2027-05-06"], ["hir-museum-of-art", "2027-03-23"], ["osk-expo-park", "2027-11-04"], ["hmj-literature-museum", "2027-04-30"], ["sen-city-museum", "2027-04-30"]];
    for (const [id, d] of open) expect(closedOn(id, d), `${id} ${d}`).toBe(false);
    const shut: [string, string][] = [["toy-volcano-museum", "2027-07-20"], ["osk-expo-park", "2027-08-12"], ["nra-harushika", "2027-02-24"], ["kyt-imperial-palace", "2027-01-12"],
      ["tky-shinjuku-gyoen", "2027-03-23"], ["tky-hokusai-museum", "2027-05-06"], ["hmj-history-museum", "2027-10-12"], ["tky-edo-tokyo-museum", "2027-09-21"]];
    for (const [id, d] of shut) expect(closedOn(id, d), `${id} ${d}`).toBe(true);
  });

  it("the sixteen with a calendar or rule of their own hold exactly those dates", () => {
    const own: [string, string][] = [
      ["osk-museum-of-history", "02-24 11-24"],
      ["nra-heijo-palace", "03-23 05-06 07-20 09-21 10-12"],
      ["hir-museum-of-art", "01-12 05-06 07-20 09-21 10-12"],
      ["osk-expo-park", "05-06 08-12"],
      ["tky-imperial-east-garden", "01-12 03-23 07-20 09-21 10-12"],
      ["ykh-hara-railway", "02-07 02-08 02-09 02-10 02-11 02-25 05-06 05-07 08-12 11-04 11-25"],
      ["nko-tamozawa", "02-24 11-24"],
      ["sgo-minkaen", "02-10"],
      ["mtm-kaichi", "02-24"],
      ["krs-mingeikan", "01-12 01-25 01-26 01-27 01-28 01-29 03-23 07-20 09-21 10-12"],
      ["hmj-literature-museum", "01-12 02-12 02-24 03-23 05-06 07-20 09-21 09-24 10-12 11-04 11-24"],
      ["sen-city-museum", "01-12 02-12 02-24 03-23 05-06 07-20 08-12 09-21 09-24 11-04 11-24"],
      ["aom-hakkoda-maru", "01-12 03-23"],
      ["otr-nitori-museum", "11-04"],
      ["ash-city-museum", "01-12 03-23 10-12"],
      ["nah-fukushuen", "05-06 06-24 08-12 11-04"],
    ];
    for (const [id, days] of own) expect((p(id).closedDates ?? []).filter((d) => d > "2027-01-04").map((d) => d.slice(5)).join(" "), id).toBe(days);
  });

  it("a tip that says what happens on a holiday has every date the rule gives, or is listed with its own", () => {
    // Its own dates, beside its seed: a calendar, open weeks, or another rule.
    const own = new Set(["ykh-hara-railway", "nko-tamozawa", "sgo-minkaen", "sen-city-museum", "hmj-literature-museum", "krs-mingeikan"]);
    // Shut on the holiday itself, or open with no day off instead.
    const none = new Set(["tky-toyosu-market", "sgo-kanda", "krs-ohara", "mty-bansuiso", "onm-museum", "sen-asaichi", "ish-yaeyama-museum"]);
    const says = (tip: string) => tip.split(/(?<=\.)\s/).some((x) => /clos/i.test(x) && /holiday/i.test(x));
    const told = allPlaces.filter((x) => x.closedWeekdays?.length && says(x.tip ?? ""));
    expect(told.length).toBeGreaterThan(15);
    for (const x of told) {
      if (none.has(x.id)) continue;
      const dates = x.closedDates ?? [];
      if (own.has(x.id)) expect(dates.filter((d) => d > "2027-01-04").length, x.id).toBeGreaterThan(0);
      else expect(dates, x.id).toEqual(expect.arrayContaining(afterHoliday(x.closedWeekdays!)));
    }
  });
});

// Rules on a place's own page turned into 2027's dates (part closures).
describe("weekday rules for 2027", () => {
  it("finds every given weekday in the given months, and the nth of each month", () => {
    expect(weekdaysIn2027(2, [1])).toEqual(["2027-01-05", "2027-01-12", "2027-01-19", "2027-01-26"]);
    expect(nthWeekdayIn2027(3, 1).slice(0, 3)).toEqual(["2027-01-18", "2027-02-15", "2027-03-15"]);
    expect(nthWeekdayIn2027(3, 1)).toHaveLength(12);
  });

  it("moves a holiday to the day after, or drops it, as the page says", () => {
    // Monday 11 January is Coming of Age Day.
    expect(holidaysToNextDay(["2027-01-04", "2027-01-11"])).toEqual(["2027-01-04", "2027-01-12"]);
    expect(exceptHolidays(andDayAfter(["2027-01-11", "2027-07-19"]))).toEqual(["2027-01-12", "2027-07-20"]);
  });
});
