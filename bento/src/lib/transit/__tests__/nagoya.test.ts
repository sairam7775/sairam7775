import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import { bandFare } from "../fares";
import { hubFor, routeBetweenCities } from "@/lib/engine/route";
import { planDay } from "@/lib/engine/schedule";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes, travelAround, travelAsMove } from "@/lib/engine/travel-day";
import { closedYearlyOn } from "@/lib/engine/closures";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";

const g = buildGraph(stations, edges);
const mine = allPlaces.filter((x) => x.city === "nagoya");
const p = (id: string) => mine.find((x) => x.id === id)!;
const inputs = mine.map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
const trav = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [] };
const closedOn = (id: string, date: string) => {
  const x = p(id);
  return (x.closedWeekdays ?? []).includes(new Date(`${date}T00:00:00Z`).getUTCDay()) || (x.closedDates ?? []).includes(date) || closedYearlyOn(x, date) != null;
};

describe("nagoya.ts", () => {
  it("is registered, with Nagoya's two terminals in the city and the JR one its hub", () => {
    expect(networks.map((n) => n.file)).toContain("nagoya.ts");
    expect(["nagoya", "meitetsu-nagoya"].map((id) => g.stations.get(id)!.cityId)).toEqual(["nagoya", "nagoya"]);
    expect(hubFor("nagoya", g)).toBe("nagoya");
  });

  it("matches Ekitan's fares and times from Nagoya station, both ways", () => {
    // [to, yen, minutes shown, trains]
    for (const [to, yen, minutes, rides] of [
      ["nagoya-sakae", 210, 4, 1], ["nagoyajo", 240, 12, 2], ["higashiyama-koen", 270, 17, 1], ["fujigaoka", 310, 27, 1], ["osu-kannon", 210, 9, 2],
      ["kamejima", 210, 2, 1], ["kinjo-futo", 360, 24, 1], ["ozone", 210, 12, 1], ["atsuta-jingu-nishi", 390, 12, 2], ["nagoyako", 420, 21, 2], ["ai-chikyuhaku-kinen-koen", 710, 45, 2],
    ] as const) for (const [a, b] of [["nagoya", to], [to, "nagoya"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.filter((l) => l.mode !== "walk").length], `${a} → ${b}`).toEqual([yen, minutes, rides]);
    }
  });

  it("charges the subway by the shortest way, whatever way it rides", () => {
    const sub = edges.filter((e) => e.operator === "nagoya-subway");
    const ids = [...new Set(sub.map((e) => e.from))];
    const km = new Map(ids.map((a) => [a, new Map(ids.map((b) => [b, a === b ? 0 : Infinity]))]));
    for (const e of sub) km.get(e.from)!.set(e.to, Math.min(km.get(e.from)!.get(e.to)!, e.km!));
    // The loop's south side, Motoyama to Temma-cho, which Bento doesn't seed:
    // the loop's 26.4 km less the 17.1 seeded.
    for (const [a, b] of [["motoyama", "atsuta-jingu-temmacho"], ["atsuta-jingu-temmacho", "motoyama"]]) km.get(a)!.set(b, 9.3);
    for (const k of ids) for (const a of ids) for (const b of ids) km.get(a)!.set(b, Math.min(km.get(a)!.get(b)!, km.get(a)!.get(k)! + km.get(k)!.get(b)!));
    const only = buildGraph(stations, sub);
    for (const a of ids) for (const b of ids) if (a !== b) expect(route(only, a, b)!.fareJpy, `${a} → ${b}`).toBe(bandFare("nagoya-subway", Math.round(km.get(a)!.get(b)! * 10) / 10));
  });

  it("is reached from the big cities by one Shinkansen", () => {
    for (const [from, yen] of [["tokyo-city", 10_560], ["kyoto-city", 5_170]] as const) expect(routeBetweenCities(from, "nagoya", g)!.fareJpy).toBe(yen);
  });
});

describe("Nagoya's places", () => {
  it("has 11, each at a seeded station in the city", () => {
    expect(mine).toHaveLength(11);
    for (const x of mine) expect(g.stations.get(x.station!)?.cityId, x.id).toBe("nagoya");
  });

  it("is shut on the days the operators publish", () => {
    for (const [id, date, shut] of [
      ["ngy-castle", "2027-01-01", true], ["ngy-castle", "2027-01-02", false],
      ["ngy-tokugawa-museum", "2027-01-04", true], ["ngy-tokugawa-museum", "2027-01-05", false],
      // Tuesdays the railway museum opens, and a Wednesday it shuts.
      ["ngy-scmaglev", "2027-04-27", false], ["ngy-scmaglev", "2027-08-10", false], ["ngy-scmaglev", "2027-09-21", false], ["ngy-scmaglev", "2027-02-24", true], ["ngy-scmaglev", "2028-03-28", true], ["ngy-scmaglev", "2026-12-30", true],
      ["ngy-ghibli-park", "2027-06-18", true], ["ngy-ghibli-park", "2027-05-06", true], ["ngy-ghibli-park", "2027-01-04", false],
      ["ngy-zoo", "2027-01-12", true], ["ngy-toyota-museum", "2027-01-12", true],
      // This winter's maintenance days and New Year, from the calendars.
      ["ngy-aquarium", "2027-01-20", true], ["ngy-aquarium", "2026-12-31", false], ["ngy-toyota-museum", "2026-12-30", true], ["ngy-toyota-museum", "2027-01-05", false], ["ngy-toyota-museum", "2027-02-03", true], ["ngy-mirai-tower", "2027-01-26", true],
    ] as const) expect(closedOn(id, date), `${id} ${date}`).toBe(shut);
  });

  it("opens a day trip and a stay with the castle, and leaves Ghibli Park to those with a ticket", () => {
    const trains = cityTrainMinutes(g);
    const day = (bed: string, pace: "relaxed" | "standard" | "packed", booked: string[] = []) => planDay({
      date: "2027-01-20", cityId: "nagoya", places: inputs, travel: travelFromGraph(g), locked: [], bookedPlaceIds: booked,
      ...(bed === "nagoya" ? {} : { move: travelAsMove(travelAround(bed, null, "nagoya", trains), "nagoya", trains)!, onlyDay: true }),
      traveller: { ...trav, pace, interestTags: [] },
    });
    for (const bed of ["nagoya", "kyoto-city", "tokyo-city"]) for (const pace of ["relaxed", "standard", "packed"] as const) {
      const items = day(bed, pace).items, ids = items.map((i) => i.placeId);
      expect(ids, `${bed} ${pace}`).toContain("ngy-castle");
      expect(ids).not.toContain("ngy-ghibli-park");
      const castle = items.find((i) => i.placeId === "ngy-castle")!;
      expect(castle.startMin! + castle.durationMin!, `${bed} ${pace}`).toBeLessThanOrEqual(16 * 60 + 30);
    }
  });
});
