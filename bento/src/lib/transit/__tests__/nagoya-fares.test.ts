import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, stations } from "../seed";
import { routeBetweenCities } from "@/lib/engine/route";

const g = buildGraph(stations, edges);
const fare = (a: string, b: string) => route(g, a, b)!.fareJpy;

// Published totals for a ticket with unreserved seats: Ekitan, read 26
// December 2026 for 20 January 2027 (the sources are in fares.ts).
describe("the Shinkansen to Nagoya", () => {
  it("costs what a ticket to Nagoya costs, both ways", () => {
    for (const [from, yen] of [["tokyo", 10_560], ["shinagawa", 10_560], ["kyoto", 5_170], ["shin-osaka", 5_940], ["shin-kobe", 7_470], ["himeji", 8_240], ["hiroshima", 13_540], ["okayama", 10_550], ["hakata", 17_830]] as const) {
      expect([fare(from, "nagoya"), fare("nagoya", from)], from).toEqual([yen, yen]);
    }
  });

  it("costs one ticket's fare with a JR train on from there, both ways", () => {
    for (const [from, to, yen] of [
      ["tokyo", "takayama", 15_290], ["shinagawa", "takayama", 15_290], ["kyoto", "takayama", 10_450], ["shin-osaka", "takayama", 11_110], ["shin-kobe", "takayama", 12_530], ["himeji", "takayama", 13_080], ["hiroshima", "takayama", 17_500], ["okayama", "takayama", 15_280], ["hakata", "takayama", 21_240],
      ["kyoto", "matsumoto", 10_470], ["shin-osaka", "matsumoto", 11_130], ["shin-kobe", "matsumoto", 12_550], ["himeji", "matsumoto", 13_320], ["hiroshima", "matsumoto", 17_520], ["okayama", "matsumoto", 15_300], ["hakata", "matsumoto", 21_590],
      ["kyoto", "nagano", 11_620], ["shin-osaka", "nagano", 12_500], ["shin-kobe", "nagano", 13_590], ["himeji", "nagano", 14_470], ["hiroshima", "nagano", 18_450], ["okayama", "nagano", 16_450], ["hakata", "nagano", 22_190],
      ["tokyo", "maibara", 12_100], ["shinagawa", "maibara", 12_100],
    ] as const) {
      // Only the trains through Nagoya, so that no other way is taken.
      const via = buildGraph(stations, edges.filter((e) => [e.from, e.to].includes("nagoya") && e.mode === "rail"));
      for (const [a, b] of [[from, to], [to, from]]) expect(route(via, a, b)!.fareJpy, `${a} → ${b}`).toBe(yen);
    }
    // And on the whole network, where these do go through Nagoya.
    expect([fare("tokyo", "takayama"), fare("kyoto", "takayama"), fare("tokyo", "maibara")]).toEqual([15_290, 10_450, 12_100]);
  });

  it("adds up as two tickets where the train on is Meitetsu's", () => {
    expect(routeBetweenCities("tokyo-city", "inuyama", g)!.fareJpy).toBe(10_560 + 630);
  });
});
