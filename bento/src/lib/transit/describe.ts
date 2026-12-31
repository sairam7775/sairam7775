import type { Route, RouteLeg } from "./types";
import { copy } from "@/copy";
import { softenFrequency } from "./frequency";

const yen = (n: number, kind: Route["fareKind"]) => copy.plan.transit.yen(n.toLocaleString(copy.locale), kind !== "exact");

/** The leg as a traveller can follow it. Not "20 minutes" — which line,
 *  how many stops, what it costs, and the thing that trips people up. */
export function describeLeg(leg: RouteLeg, fareKind: Route["fareKind"]): string {
  // How often it runs is an estimate: softened in place, the same at any
  // hour; the sentence for the hour is added only on display (`frequencyAt`).
  const notes = softenFrequency(leg.notes.join(copy.plan.transit.noteJoin));
  if (leg.mode === "walk") {
    return copy.plan.transit.walk(leg.from.name, leg.to.name, leg.minutes);
  }
  if (leg.mode === "flight") {
    const fare = leg.fareJpy ? yen(leg.fareJpy, "estimate") : "";
    return copy.plan.transit.flight(leg.line, leg.from.name, leg.to.name, dur(leg.minutes), dur(leg.airportMinutes ?? 0), fare, notes);
  }
  const stops = leg.stops === 1 ? copy.plan.transit.nonstop : copy.plan.transit.stops(leg.stops);
  const own = leg.fareJpy ? yen(leg.fareJpy, fareKind) : "";
  const fare = own && leg.rides.some((r) => r.twoTrainFare) ? copy.plan.transit.fareAlone(own) : own;
  return copy.plan.transit.ride(leg.line, leg.from.name, leg.to.name, stops, leg.minutes, fare, notes);
}

/** One line per through fare over two trains the route takes (the legs
 *  show each train's own fare). Empty when there are none. */
export function twoTrainFareLines(r: Route): string[] {
  return (r.twoTrainFares ?? []).map((f) =>
    copy.plan.transit.twoTrainFare(f.fromName, f.toName, yen(f.totalJpy, "exact"), yen(f.savingJpy, "exact")));
}

const dur = (minutes: number) => copy.plan.transit.duration(Math.floor(minutes / 60), minutes % 60);

export function describeRoute(r: Route): { summary: string; lines: string[] } {
  const unpriced = r.unpricedRides ?? 0;
  const missing = copy.plan.transit.faresMissing(unpriced);
  const fare = unpriced
    ? r.fareJpy ? copy.plan.transit.farePlusMissing(yen(r.fareJpy, r.fareKind), missing) : copy.plan.transit.fareMissing
    : r.fareJpy ? yen(r.fareJpy, r.fareKind) : copy.plan.transit.free;
  const changes = copy.plan.transit.changes(r.transfers);
  return {
    summary: copy.plan.transit.summary(r.from.name, r.to.name, dur(r.minutes), fare, changes),
    // A route with a flight marks each leg by its own fare, since the
    // flight's typical fare is an estimate of another kind; a route without
    // one keeps the route-wide mark it always had.
    lines: [
      ...r.legs.map((l) => describeLeg(l, r.legs.some((x) => x.mode === "flight") ? (l.fareExact ? "exact" : "estimate") : r.fareKind)),
      ...twoTrainFareLines(r),
    ],
  };
}
