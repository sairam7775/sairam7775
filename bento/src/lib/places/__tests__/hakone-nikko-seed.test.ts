import { describe, expect, it } from "vitest";
import { hakone } from "../seed/hakone";
import { placeSeeds } from "../seed";
import { closedYearlyOn } from "@/lib/engine/closures";
import { kawaguchiko } from "../seed/kawaguchiko";
import { kanazawa } from "../seed/kanazawa";
import { shirakawaGo } from "../seed/shirakawa-go";
import { kobe } from "../seed/kobe";
import { koyasan } from "../seed/koyasan";
import { takayama } from "../seed/takayama";
import { nikko } from "../seed/nikko";
import { stations } from "@/lib/transit/seed";

const stationCity = new Map(stations.map((s) => [s.id, s.cityId ?? null]));

describe.each([
  ["hakone.ts", "hakone", "hkn-", hakone],
  ["nikko.ts", "nikko", "nko-", nikko],
  ["kawaguchiko.ts", "kawaguchiko", "kwg-", kawaguchiko],
  ["kanazawa.ts", "kanazawa", "kzw-", kanazawa],
  ["shirakawa-go.ts", "shirakawa-go", "sgo-", shirakawaGo],
  ["koyasan.ts", "koyasan", "koy-", koyasan],
  ["takayama.ts", "takayama", "tkm-", takayama],
  ["kobe.ts", "kobe", "kob-", kobe],
] as const)("%s drafts", (file, city, prefix, places) => {
  const ids = new Set(places.map((p) => p.id));

  it("is registered in the place seed index", () => {
    expect(placeSeeds.map((s) => s.file)).toContain(file);
  });

  it("has 10 to 12 places, all in the city, with the city's prefix", () => {
    expect(places.length).toBeGreaterThanOrEqual(10);
    expect(places.length).toBeLessThanOrEqual(12);
    for (const p of places) {
      expect(p.city, p.id).toBe(city);
      expect(p.id.startsWith(prefix), p.id).toBe(true);
    }
  });

  it("names a station of the same city, or none with the way there in the tip", () => {
    for (const p of places) {
      if (p.station == null) {
        expect(p.tip, p.id).toMatch(/shuttle|bus|walk/i);
      } else {
        expect(stationCity.get(p.station), `${p.id} → ${p.station}`).toBe(city);
      }
    }
  });

  it("links conflicts and pairs only within the batch, never to itself", () => {
    for (const p of places) {
      for (const other of [...(p.conflicts ?? []), ...(p.pairs ?? [])]) {
        expect(ids.has(other), `${p.id} → ${other}`).toBe(true);
        expect(other).not.toBe(p.id);
      }
    }
  });

  it("records a source for every place and keeps the hours same-day", () => {
    for (const p of places) {
      expect(p.sources.length, p.id).toBeGreaterThan(0);
      if (p.opens || p.closes) {
        expect(p.opens && p.closes, p.id).toBeTruthy();
        expect(p.closes! > p.opens!, p.id).toBe(true);
      }
      expect(p.taste, p.id).toBeLessThanOrEqual(p.typical);
      expect(p.typical, p.id).toBeLessThanOrEqual(p.full);
    }
  });

  // A tip outlives its notices: a dated closure goes stale in the seed.
  it("carries no dated notice in any tip", () => {
    expect(places.filter((p) => /\b20\d\d\b/.test(p.tip)).map((p) => p.id)).toEqual([]);
  });
});

describe("facts read from the places' own pages", () => {
  const byId = new Map([...hakone, ...nikko, ...kawaguchiko, ...kanazawa, ...shirakawaGo, ...koyasan, ...takayama, ...kobe].map((p) => [p.id, p]));
  const get = (id: string) => {
    const p = byId.get(id);
    if (!p) throw new Error(`no place ${id}`);
    return p;
  };

  it("keeps Toshogu's winter hours and fee", () => {
    const p = get("nko-toshogu");
    expect([p.opens, p.closes, p.hoursVary, p.cost, p.station]).toEqual(["09:00", "16:00", true, 1600, "shinkyo"]);
  });

  it("closes the Tamozawa villa on Tuesdays", () => {
    const p = get("nko-tamozawa");
    expect([p.closedWeekdays, p.cost, p.station, p.walk]).toEqual([[2], 600, "tamozawa", 1]);
  });

  it("keeps the Hakone Open-Air Museum's hours, counter price and 2-minute walk", () => {
    const p = get("hkn-open-air-museum");
    expect([p.opens, p.closes, p.cost, p.station, p.walk]).toEqual(["09:00", "17:00", 2000, "chokoku-no-mori", 2]);
  });

  it("puts the Pola Museum on the free shuttle from Gora, not a station", () => {
    const p = get("hkn-pola-museum");
    expect(p.station).toBeNull();
    expect(p.tip).toContain("free shuttle");
    expect(p.cost).toBe(2200);
  });

  it("keeps the Lake Ashi cruise to the winter timetable, the shorter of the year", () => {
    const p = get("hkn-lake-ashi-cruise");
    expect([p.opens, p.closes, p.hoursVary]).toEqual(["10:00", "16:40", true]);
  });

  it("keeps Kanazawa's shortest hours, closing days and the one booking", () => {
    const hours = (id: string) => [get(id).opens, get(id).closes, get(id).hoursVary ?? false];
    expect(hours("kzw-kenrokuen")).toEqual(["08:00", "17:00", true]);
    expect(hours("kzw-castle")).toEqual(["08:00", "17:00", true]);
    expect(hours("kzw-shima")).toEqual(["09:30", "17:00", true]);
    expect(hours("kzw-nomura")).toEqual(["08:30", "16:30", true]);
    expect(get("kzw-suzuki-museum").closedWeekdays).toEqual([1]);
    expect(["2026-12-25", "2026-12-26", "2027-01-02", "2027-01-03"].map((d) => closedYearlyOn(get("kzw-nomura"), d) != null)).toEqual([false, true, true, false]);
    expect(["2026-12-28", "2026-12-29", "2027-01-03", "2027-01-04"].map((d) => closedYearlyOn(get("kzw-suzuki-museum"), d) != null)).toEqual([false, true, true, false]);
    expect(get("kzw-myoryuji").booking).toBe("required");
  });

  it("keeps Takayama's shortest hours and closing days", () => {
    const hours = (id: string) => [get(id).opens, get(id).closes, get(id).hoursVary ?? false];
    expect(hours("tkm-jinya")).toEqual(["08:45", "16:30", true]);
    expect(hours("tkm-miyagawa-market")).toEqual(["08:00", "12:00", true]);
    expect(hours("tkm-yatai-kaikan")).toEqual(["09:00", "16:30", true]);
    expect(get("tkm-kusakabe").closedWeekdays).toEqual([2]);
    expect(["2026-12-28", "2026-12-29", "2027-01-03", "2027-01-04", "2027-01-26"].map((d) => closedYearlyOn(get("tkm-jinya"), d) != null)).toEqual([false, true, true, false, true]);
  });

  it("keeps Kobe's shortest hours, closing days and last entries", () => {
    const hours = (id: string) => [get(id).opens, get(id).closes, get(id).hoursVary ?? false];
    expect(hours("kob-herb-gardens")).toEqual(["10:00", "17:00", true]);
    expect(hours("kob-hakutsuru")).toEqual(["09:30", "16:30", false]);
    expect(get("kob-earthquake-museum").closedWeekdays).toEqual([1]);
    expect(get("kob-arima").closedWeekdays).toEqual([2]);
    expect(["2027-01-21", "2027-01-22", "2027-02-19", "2027-02-20"].map((d) => closedYearlyOn(get("kob-herb-gardens"), d) != null)).toEqual([false, true, true, false]);
    // Last entry is this long before closing, so no visit is shorter.
    for (const [id, min] of [["kob-herb-gardens", 45], ["kob-hakutsuru", 30], ["kob-port-tower", 30], ["kob-earthquake-museum", 60]] as const) expect(get(id).taste, id).toBeGreaterThanOrEqual(min);
  });

  // Its old address was taken over by a gambling site.
  it("never sends anyone to the folk village's old address", () => {
    expect(JSON.stringify(takayama)).not.toContain("hidanosato-tpo");
  });

  it("keeps Koyasan's hours and the museum's year-end break", () => {
    const hours = (id: string) => [get(id).opens, get(id).closes];
    expect(hours("koy-kongobuji")).toEqual(["08:30", "17:00"]);
    expect(hours("koy-reihokan")).toEqual(["09:00", "17:00"]);
    expect(hours("koy-tokugawa")).toEqual(["09:00", "16:30"]);
    // Kongobuji's year-end notice: these three shut.
    for (const id of ["koy-reihokan", "koy-tokugawa", "koy-nyonindo"])
      expect(["2026-12-25", "2026-12-26", "2027-01-04", "2027-01-05"].map((d) => closedYearlyOn(get(id), d) != null), id).toEqual([false, true, true, false]);
    // Last entry is 20 minutes before closing, so no visit is shorter.
    for (const id of ["koy-tokugawa", "koy-nyonindo"]) expect(get(id).taste, id).toBeGreaterThanOrEqual(20);
    expect(get("koy-daishi-kyokai").taste).toBeGreaterThanOrEqual(30); // last entry is 30 minutes before
    // Its ceremony runs at set times and not at New Year, so the stop is the
    // hall itself, free, and the ceremony an extra.
    expect([get("koy-daishi-kyokai").cost, get("koy-daishi-kyokai").closedYearly]).toEqual([0, undefined]);
  });

  it("keeps Shirakawa-go's shortest hours and closing days", () => {
    const hours = (id: string) => [get(id).opens, get(id).closes, get(id).hoursVary ?? false];
    expect(hours("sgo-minkaen")).toEqual(["09:00", "16:00", true]);
    expect(hours("sgo-kanda")).toEqual(["10:00", "16:00", false]);
    expect(hours("sgo-myozenji")).toEqual(["09:00", "16:00", true]);
    expect(get("sgo-minkaen").closedWeekdays).toEqual([4]);
    expect(get("sgo-kanda").closedWeekdays).toEqual([3]);
    expect(get("sgo-yu").closedWeekdays).toEqual([3, 4]);
    // People live there: day visitors only from 8:00 to 17:00.
    for (const id of ["sgo-ogimachi", "sgo-hachiman", "sgo-deai-bridge"]) expect(hours(id), id).toEqual(["08:00", "17:00", false]);
    // The hours one of the two lookouts keeps all year, winter included.
    expect(hours("sgo-viewpoint")).toEqual(["09:30", "15:30", true]);
    // "Can't share a day" tells a traveller they are across town.
    expect(shirakawaGo.flatMap((p) => p.conflicts ?? [])).toEqual([]);
  });

  // It shuts from 6 May 2027 to March 2028 for building work.
  it("leaves out the 21st Century Museum", () => {
    expect(kanazawa.filter((p) => /21st/.test(p.name))).toEqual([]);
  });

  it("keeps Kawaguchiko's shortest hours and the two museums' closing days", () => {
    const hours = (id: string) => [get(id).opens, get(id).closes, get(id).hoursVary];
    expect(hours("kwg-panoramic-ropeway")).toEqual(["09:30", "16:40", true]);
    expect(hours("kwg-lake-cruise")).toEqual(["09:30", "15:50", true]);
    expect(hours("kwg-iyashi-no-sato")).toEqual(["09:30", "16:30", true]);
    expect(hours("kwg-wind-cave")).toEqual(["09:00", "16:00", true]);
    expect(get("kwg-kubota-museum").closedWeekdays).toEqual([2, 3]);
    expect(get("kwg-music-forest").closedWeekdays).toEqual([2, 3]);
    expect(["2027-02-28", "2027-03-01", "2027-03-10", "2027-03-11"].map((d) => closedYearlyOn(get("kwg-music-forest"), d) != null)).toEqual([false, true, true, false]);
  });

  it("keeps the Hakone Checkpoint's winter closing and Gora Park's winter hours", () => {
    expect([get("hkn-checkpoint").closes, get("hkn-checkpoint").cost]).toEqual(["16:30", 500]);
    expect([get("hkn-gora-park").opens, get("hkn-gora-park").closes, get("hkn-gora-park").cost]).toEqual(["09:30", "16:30", 650]);
  });
});
