import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as koyasan from "../seed/koyasan";
import { hubFor, routeBetweenCities } from "@/lib/engine/route";

const g = buildGraph(stations, edges);

describe("koyasan.ts", () => {
  it("is registered, shares no station id, and only Gokurakubashi is outside Koyasan", () => {
    expect(networks.map((n) => n.file)).toContain("koyasan.ts");
    const others = new Set(networks.filter((n) => n.file !== "koyasan.ts").flatMap((n) => n.stations.map((s) => s.id)));
    expect(koyasan.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(koyasan.stations.filter((s) => s.cityId !== "koyasan").map((s) => s.id)).toEqual(["gokurakubashi"]);
    expect(hubFor("koyasan", g)).toBe("senjuinbashi");
  });

  it("Namba → the temple town and back: train, cable car and bus, ¥1,890", () => {
    for (const [a, b] of [["namba", "senjuinbashi"], ["senjuinbashi", "namba"]]) {
      const r = route(g, a, b)!;
      const lines = r.legs.map((l) => l.line);
      expect(a === "namba" ? lines : lines.reverse()).toEqual(["Nankai Koya Line · Express", "Nankai Koyasan Cable Car", "Nankai Rinkan Bus"]);
      expect([r.fareJpy, r.fareKind]).toEqual([1890, "exact"]);
      expect(r.minutes).toBe(100 + 5 + 10 + 2 * 5);
      expect(r.legs.flatMap((l) => l.notes).join(" ")).toMatch(/nobody may walk/i);
    }
  });

  it("the bus to Okunoin costs ¥610 ridden through, ¥270 from the town centre", () => {
    for (const [a, b, fare, min] of [["koyasan", "okunoin-mae", 610, 20], ["okunoin-mae", "koyasan", 610, 20], ["senjuinbashi", "okunoin-mae", 270, 10]] as const) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes], `${a} → ${b}`).toEqual([fare, min]);
    }
  });

  it("reaches it from Osaka, Kyoto, Nara and Kansai Airport, always by Namba", () => {
    for (const city of ["osaka-city", "kyoto-city", "nara-city", "tokyo-city"]) {
      const r = routeBetweenCities(city, "koyasan", g);
      expect(r?.legs.find((l) => l.line.startsWith("Nankai Koya"))?.from.id, city).toBe("namba");
    }
    expect(route(g, "kansai-airport", "senjuinbashi")!.legs.map((l) => l.line)[0]).toBe("Nankai Rapi:t");
  });

  it("leaves Osaka's own routes as they were", () => {
    expect(route(g, "osaka", "sumiyoshi-taisha")!.legs.some((l) => /Koya/.test(l.line))).toBe(false);
  });
});
