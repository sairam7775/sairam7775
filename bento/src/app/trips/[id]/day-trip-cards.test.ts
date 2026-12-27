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
const html = (title: string, l = leg()) => renderToStaticMarkup(createElement(DayTripCard, { title, leg: l, tripId: "t1", date: "2027-06-10", cityName: (id: string) => id }));

describe("DayTripCard", () => {
  it("names the ride, with its line, its note and directions", () => {
    const page = html(t.dayTripThere("Matsumoto"));
    expect(page).toContain(`aria-label="${t.dayTripThere("Matsumoto")}"`);
    for (const words of ["Matsumoto to Kamikochi", "Book it both ways.", t.directions]) expect(page).toContain(words);
    expect(page).not.toContain("<button");
  });

  it("explains a ~ only where there is one", () => {
    expect(html(t.dayTripBack("Matsumoto"))).not.toContain("~ before a fare");
    expect(html(t.dayTripBack("Matsumoto"), leg({ fareKind: "estimate" }))).toContain("~ before a fare");
  });

  it("says so where Bento has no train, with no directions to nowhere", () => {
    const page = html(t.dayTripThere("Matsumoto"), leg({ minutes: null, fareJpy: null, lines: [], fromStation: undefined, toStation: undefined, summary: "No train known" }));
    expect(page).toContain("No train known");
    expect(page).not.toContain("google.com/maps");
  });
});
