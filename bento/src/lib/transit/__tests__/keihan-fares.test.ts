/** Keihan's fares since 1 October 2025, and the ¥60 its Sanjo –
 *  Demachiyanagi section adds. */
import { expect, it } from "vitest";
import { bandFare } from "../fares";
import { buildGraph, route } from "../graph";
import { edges, stations } from "../seed/kansai-sanyo";

const g = buildGraph(stations, edges);

it.each([
  ["shichijo", "gion-shijo", 180],
  ["tofukuji", "sanjo", 240],
  ["sanjo", "demachiyanagi", 240],
  ["gion-shijo", "demachiyanagi", 240],
  ["kiyomizu-gojo", "demachiyanagi", 300],
  ["shichijo", "demachiyanagi", 300],
  ["tofukuji", "demachiyanagi", 300],
])("%s – %s is ¥%i, both ways", (a, b, fare) => {
  for (const [from, to] of [[a, b], [b, a]]) {
    const r = route(g, from, to)!;
    expect(r.legs.every((l) => l.operator === "keihan"), `${from} ${to}`).toBe(true);
    expect(r.fareJpy, `${from} ${to}`).toBe(fare);
  }
});

it("follows the published table, a part km as a whole one", () => {
  expect([3, 3.1, 7, 7.2, 12, 17, 22, 28, 34, 40, 46, 52, 54].map((km) => bandFare("keihan", km)))
    .toEqual([180, 240, 240, 320, 320, 360, 400, 420, 440, 460, 480, 490, 500]);
  expect(bandFare("keihan", 54.1)).toBeNull();
});
