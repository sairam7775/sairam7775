import { describe, expect, it } from "vitest";
import type { CoverageTier } from "@/lib/types";
import { READY_MADE_CITIES } from "../ready-made/types";
import { readyMadeForNights, shorterNote } from "../ready-made/suggest";

const allPlanned = new Map<string, CoverageTier>(READY_MADE_CITIES.map((id) => [id, "outline"]));
const withStub = (...ids: string[]) => new Map([...allPlanned].map(([id, t]) => [id, ids.includes(id) ? "stub" : t] as [string, CoverageTier]));
const ids = (r: ReturnType<typeof readyMadeForNights>) => r.trips.map((t) => t.id);

describe("readyMadeForNights", () => {
  it("matches N nights to the trips of N + 1 days", () => {
    const r = readyMadeForNights(6, allPlanned);
    expect(ids(r)).toEqual(["classic-7", "tokyo-hakone-kyoto-7", "tokyo-kanazawa-kyoto-7", "osaka-koyasan-kyoto-7", "kansai-hiroshima-7", "kyushu-7"]);
    expect(r.exact).toBe(true);
    expect(ids(readyMadeForNights(4, allPlanned))).toEqual(["tokyo-kamakura-yokohama-5", "osaka-kyoto-nara-5"]);
    expect(ids(readyMadeForNights(13, allPlanned))).toEqual(["all-nine-14"]);
  });

  it("offers exact lengths only unless the shorter fallback is allowed", () => {
    // A trip with dates: a route a night short would be refused by propose_route.
    expect(readyMadeForNights(7, allPlanned).trips).toEqual([]);
    expect(readyMadeForNights(3, allPlanned).trips).toEqual([]);
    expect(readyMadeForNights(6, allPlanned, { allowShorter: true }).exact).toBe(true);
  });

  it("falls back to trips of N days, one night shorter, when no trip has N + 1", () => {
    // "A week" may come in as seven nights.
    const r = readyMadeForNights(7, allPlanned, { allowShorter: true });
    expect(ids(r)).toEqual(["classic-7", "tokyo-hakone-kyoto-7", "tokyo-kanazawa-kyoto-7", "osaka-koyasan-kyoto-7", "kansai-hiroshima-7", "kyushu-7"]);
    expect(r.exact).toBe(false);
    expect(ids(readyMadeForNights(14, allPlanned, { allowShorter: true }))).toEqual(["all-nine-14"]);
  });

  it("prefers a trip of N + 1 days over one of N days", () => {
    // Four nights: the 5-day trips, not the 3-day ones (nor any 4-day one).
    expect(readyMadeForNights(4, allPlanned).trips.every((t) => t.days === 5)).toBe(true);
    // Two nights: 3-day trips exist, so the 2-day ones aren't offered.
    expect(readyMadeForNights(2, allPlanned).trips.every((t) => t.days === 3)).toBe(true);
  });

  it("offers nothing for a length with no trip either way", () => {
    expect(readyMadeForNights(8, allPlanned).trips).toEqual([]);
    expect(readyMadeForNights(20, allPlanned).trips).toEqual([]);
  });

  it("never offers a trip through a city that isn't planned, day trips included", () => {
    expect(ids(readyMadeForNights(6, withStub("tokyo-city")))).toEqual(["osaka-koyasan-kyoto-7", "kansai-hiroshima-7", "kyushu-7"]);
    // Himeji is only a day trip on the Kansai week.
    expect(ids(readyMadeForNights(6, withStub("tokyo-city", "himeji")))).toEqual(["osaka-koyasan-kyoto-7", "kyushu-7"]);
    expect(ids(readyMadeForNights(13, withStub("kamakura")))).toEqual([]);
    // A city the store doesn't list counts as not planned.
    const missing = new Map(allPlanned);
    missing.delete("nara-city");
    expect(ids(readyMadeForNights(4, missing))).toEqual(["tokyo-kamakura-yokohama-5"]);
  });

  it("words a shorter match with the right plurals", () => {
    expect(shorterNote(2)).toBe("1 night, one fewer than the 2 nights asked for");
    expect(shorterNote(1)).toBe("0 nights, one fewer than the 1 night asked for");
    expect(shorterNote(7)).toBe("6 nights, one fewer than the 7 nights asked for");
  });

  it("falls back only among the trips that may be offered", () => {
    expect(ids(readyMadeForNights(7, withStub("tokyo-city"), { allowShorter: true }))).toEqual(["osaka-koyasan-kyoto-7", "kansai-hiroshima-7", "kyushu-7"]);
    // Three nights: no 4-day trip, so the 3-day ones, one night shorter.
    const r = readyMadeForNights(3, withStub("tokyo-city"), { allowShorter: true });
    expect(ids(r)).toEqual(["kanazawa-shirakawago-3", "kyoto-nara-3", "osaka-kobe-3", "fukuoka-dazaifu-3"]);
    expect(r.exact).toBe(false);
  });
});
