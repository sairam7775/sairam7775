import { describe, expect, it } from "vitest";
import { hardFilter } from "@/lib/engine/filter";
import { allPlaces } from "./index";
import { afterHoliday, HOLIDAYS_2027 } from "./holiday-shift";
import { seedToPlaceInput } from "./to-input";

describe("a closing day that falls on a public holiday", () => {
  it("moves to the next weekday that isn't a holiday", () => {
    expect(afterHoliday([1], "next weekday")).toEqual(["2027-01-12", "2027-03-23", "2027-05-06", "2027-07-20", "2027-09-21", "2027-10-12"]);
    expect(afterHoliday([2], "next weekday")).toEqual(["2027-02-24", "2027-05-06", "2027-11-24"]);
    expect(afterHoliday([3], "next weekday")).toEqual(["2027-05-06", "2027-08-12", "2027-11-04"]);
  });

  it("blocks both readings of \"the next day\" when that is a holiday too (3 and 4 May)", () => {
    expect(afterHoliday([1], "next day")).toEqual(["2027-01-12", "2027-03-23", "2027-05-04", "2027-05-06", "2027-07-20", "2027-09-21", "2027-10-12"]);
    expect(afterHoliday([2], "next day")).toEqual(["2027-02-24", "2027-05-05", "2027-05-06", "2027-11-24"]);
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

  it("no place whose tip says it closes the day after a holiday is left without 2027's dates", () => {
    const says = /clos[^.]*(next|following) (open )?(day|weekday)|clos[^.]*day after|(next|following) (open )?(day|weekday)[^.]*holiday/i;
    // Closed on the holiday itself, or open with no day off instead.
    const none = new Set(["sgo-kanda", "krs-ohara", "mty-bansuiso"]);
    const missing = allPlaces.filter((x) => x.closedWeekdays?.length && says.test(x.tip ?? "") && !none.has(x.id) && !x.closedDates?.some((d) => d.startsWith("2027"))).map((x) => x.id);
    expect(missing).toEqual([]);
  });
});
