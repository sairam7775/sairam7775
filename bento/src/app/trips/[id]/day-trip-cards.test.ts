/** A saved day trip's two cards: the ride there above the stops, the ride
 *  back below them. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import type { RouteLegAssessment } from "@/lib/engine/route";

vi.mock("./ride-actions", () => ({ chooseRide: vi.fn(), retimeForRide: vi.fn() }));
const { DayTripCard } = await import("./train-list");

const t = copy.trip.travelDay;
const leg = (patch: Partial<RouteLegAssessment> = {}): RouteLegAssessment => ({
  fromCityId: "matsumoto", toCityId: "kamikochi", movingTo: null, minutes: 105, fareJpy: 3810, fareKind: "exact",
  summary: "Matsumoto to Kamikochi", lines: ["The bus. Book it both ways."],
  fromStation: { name: "Matsumoto", lat: 36.2, lon: 137.9 }, toStation: { name: "Kamikochi", lat: 36.2, lon: 137.6 }, ...patch,
});
const html = (way: "there" | "back", l = leg()) => renderToStaticMarkup(createElement(DayTripCard, { way, leg: l, tripId: "t1", date: "2027-06-10", cityName: (id: string) => (id === "matsumoto" ? "Matsumoto" : id) }));

describe("DayTripCard", () => {
  it("names the ride, with its line, its note and directions", () => {
    const page = html("there");
    expect(page).toMatch(new RegExp(`<section aria-labelledby="([^"]+)".*<h3 id="\\1"[^>]*>${t.dayTripThere("Matsumoto")}</h3>`));
    for (const words of ["Matsumoto to Kamikochi", "Book it both ways.", t.directions]) expect(page).toContain(words);
    expect(page).not.toContain("<button");
  });

  it("names the ride back for where it ends, under a heading of its own", () => {
    const page = html("back", leg({ fromCityId: "kamikochi", toCityId: "matsumoto" }));
    expect(page).toContain(`>${t.dayTripBack("Matsumoto")}</h3>`);
    expect(page.match(/id="([^"]+)"/)![1]).not.toBe(html("there").match(/id="([^"]+)"/)![1]);
  });

  it("explains the ~ of a fare with a part missing, which has no figure of its own", () => {
    expect(html("there", leg({ fareJpy: null, fareKind: "estimate", summary: "Tokyo → Tobu-Nikko · 2h · ~¥803 + 1 fare missing" }))).toContain("“~” before a fare");
  });

  it("explains a ~ only where there is one", () => {
    expect(html("back")).not.toContain("“~” before a fare");
    expect(html("back", leg({ fareKind: "estimate" }))).toContain("“~” before a fare");
  });

  it("says so where Bento has no train, with no directions to nowhere", () => {
    const page = html("there", leg({ minutes: null, fareJpy: null, lines: [], fromStation: undefined, toStation: undefined, summary: "No train known" }));
    expect(page).toContain("No train known");
    expect(page).not.toContain("google.com/maps");
  });
});
