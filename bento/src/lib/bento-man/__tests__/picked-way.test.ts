/** Bento Man hears which way the traveller picked, and both ways where one of
 *  them is a flight. Trips with neither read as before. */
import { describe, expect, it } from "vitest";
import { buildContext } from "../context";
import { flown } from "../evals/flown";
import { MemoryStore, type MemorySetup } from "../store.memory";
import { runTool } from "../tools";

const trip = (ridePicks: string[] = [], more: Partial<MemorySetup> = {}) => new MemoryStore({
  wider: flown,
  trip: { startDate: "2027-01-12", endDate: "2027-01-20", ridePicks },
  cities: [{ cityId: "tokyo-city", nights: 4 }, { cityId: "sapporo", nights: 4 }],
  ...more,
});
const between = async (store: MemoryStore, from: string, to: string) => {
  const r = await runTool("route_between", { from, to }, { store, today: "2026-09-15", proposal: null });
  return { raw: r.result, ...JSON.parse(r.result) } as { raw: string; summary: string; legs: string[]; way?: string; picked_by_traveller?: boolean; other_way?: { way: string; summary: string; legs: string[] } };
};

describe("route_between, city to city", () => {
  it("gives the flight and, beside it, the way without one", async () => {
    const r = await between(trip(), "Tokyo", "Sapporo");
    expect(r.summary).toContain("4h 06m");
    expect(r).toMatchObject({ way: "flight", picked_by_traveller: false, other_way: { way: "without flying" } });
    expect(r.other_way!.legs.join(" ")).toContain("Shinkansen");
    expect(r.other_way!.legs.join(" ")).not.toContain("Flight");
  });
  it("goes the way they picked, with the flight beside it", async () => {
    const r = await between(trip(["tokyo-city>sapporo=ground"]), "Tokyo", "Sapporo");
    expect(r).toMatchObject({ way: "without flying", picked_by_traveller: true, other_way: { way: "flight" } });
    expect(r.legs.join(" ")).not.toContain("Flight");
    expect(r.other_way!.summary).toContain("4h 06m");
  });
  it("by id, in lower case or as the city's own station too", async () => {
    const store = trip(["tokyo-city>sapporo=ground"]);
    for (const [from, to] of [["tokyo-city", "sapporo"], ["tokyo", "sapporo"], ["Tokyo", "sapporo"], ["Tokyo Station", "Sapporo Station"]])
      expect(await between(store, from, to), `${from} to ${to}`).toMatchObject({ way: "without flying", picked_by_traveller: true });
    const kansai = trip(["kyoto-city>himeji=cheaper"], { cities: [{ cityId: "kyoto-city", nights: 4 }, { cityId: "himeji", nights: 4 }] });
    expect(await between(kansai, "kyoto-city", "himeji")).toMatchObject({ way: "cheaper", picked_by_traveller: true });
    // A place beside the city's station is a place.
    const place = (await kansai.places("himeji")).find((p) => p.nearestStation === "himeji")!;
    expect((await between(kansai, "kyoto-city", place.id)).way).toBeUndefined();
  });
  it("only for the direction they picked", async () => {
    expect(await between(trip(["tokyo-city>sapporo=ground"]), "Sapporo", "Tokyo")).toMatchObject({ way: "flight", picked_by_traveller: false });
  });
  it("goes the cheaper train they picked", async () => {
    const setup = { cities: [{ cityId: "kyoto-city", nights: 4 }, { cityId: "himeji", nights: 4 }] };
    const r = await between(trip(["kyoto-city>himeji=cheaper"], setup), "Kyoto", "Himeji");
    expect(r).toMatchObject({ way: "cheaper", picked_by_traveller: true, other_way: { way: "fastest" } });
    expect(r.legs.join(" ")).not.toContain("Shinkansen");
  });
  it("reads as before with no pick and no flight, or from a station", async () => {
    for (const [from, to] of [["Kyoto", "Himeji"], ["Tokyo", "Naha"], ["New Chitose Airport", "Sapporo"]]) {
      const r = await between(trip(), from, to);
      expect(r.way, r.raw).toBeUndefined();
      expect(r.other_way).toBeUndefined();
    }
  });
});

describe("the trip state", () => {
  const context = async (store: MemoryStore) => buildContext(await store.state(), await store.cities(), "2026-09-15");
  it("says which way they picked", async () => {
    expect(await context(trip(["tokyo-city>sapporo=ground"]))).toContain("journeys the traveller picked: Tokyo to Sapporo without flying");
    expect(await context(trip(["tokyo-city>sapporo=flight"]))).toContain("Tokyo to Sapporo by the flight");
  });
  it("leaves out a pick for a journey the route no longer has", async () => {
    expect(await context(trip(["kyoto-city>himeji=cheaper", "sapporo>tokyo-city=ground", "nonsense"]))).toBe(await context(trip()));
  });
});
