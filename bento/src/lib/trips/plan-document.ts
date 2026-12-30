/** The whole trip as one document, for the download (/trips/[id]/print).
 *
 *  Pure: the accepted plan, the trip's bookings and the places' facts in;
 *  every day in order out, with its bookings and stops merged by time.
 *  Nothing here chooses or moves anything — it reads what the trip page
 *  shows. Never a booking reference: the download leaves Bento, and a
 *  reference plus a surname can cancel a booking. */
import { fullyClosedOn, hoursOn } from "@/lib/engine/hours";
import type { Prefs, TripState } from "@/lib/bento-man/store";
import { dayStats } from "@/lib/engine/day-stats";
import type { PlaceInput } from "@/lib/engine/types";
import { bookingDates, bookingSlot, canPlanOn, clashingBookings, type PlannableBooking } from "@/lib/vault/plan-day";
import { clock } from "@/lib/bento-man/diff";
import { copy } from "@/copy";
import { showsMainSights } from "./route-card";
import { isCustomStop } from "@/lib/bento-man/custom-stop";

export interface DocBooking extends PlannableBooking {
  id: string;
  type: string;
  title: string;
  plannedOn: string | null;
}

export type DocEntry =
  /** The lunch break the day box shows (engine/day-stats.ts). */
  | { kind: "lunch"; time: string; end: string; durationMin: number }
  | { kind: "booking"; time: string | null; end: string | null; title: string; type: string; part: "starts" | "ends" | "all-day" }
  | {
      kind: "stop";
      time: string | null;
      end: string | null;
      name: string;
      durationMin: number | null;
      /** How to get here from the stop before. */
      getThere: string | null;
      getThereMin: number | null;
      /** The nearest station or stop by name (not its id). Some are bus
       *  stops or piers, so the name is shown as the graph gives it. */
      station: string | null;
      stationWalkMin: number | null;
      /** `varies`: seasonal, and these are the shortest hours of the year.
       *  `thatDay`: the date's own hours (0046), not the usual ones. */
      hours: { opens: string; closes: string; varies: boolean; thatDay: boolean } | null;
      crowdNote: string | null;
      tip: string | null;
      why: string | null;
      /** A free-text stop (0036): nothing about it was checked. */
      unchecked: boolean;
      /** Planned bookings this stop runs into, as the day box flags them. */
      clashesWith: string[];
      /** What's off about it as saved, in the day box's words
       *  (`savedStopWarnings`); none when the caller has none to give. */
      problems: string[];
    };

export interface DocDay {
  date: string;
  /** 1-based, in trip order. */
  number: number;
  city: string;
  /** Planned in a city Bento knows by its main sights only: the sheet
   *  prints `copy.mainSightsDay` under it, as the day box does. Read from
   *  the day list's coverage, the day's own city's. */
  mainSights: boolean;
  /** The day's journey can't be made from any start (`noStartLine`):
   *  printed under the day, planned or not. Absent otherwise. */
  journey?: string;
  entries: DocEntry[];
}

export interface PlanDocument {
  route: { city: string; nights: number }[];
  days: DocDay[];
  /** Every booking, earliest first; ones without a date last. Times are
   *  null when only a date was given. */
  bookings: { title: string; type: string; first: string | null; last: string | null; startTime: string | null; endTime: string | null }[];
}

export function planDocument(
  state: Pick<TripState, "cities" | "days"> & { prefs: Pick<Prefs, "pace"> },
  dayList: [string, { cityName: string; tier?: string }][],
  bookings: DocBooking[],
  places: Map<string, PlaceInput>,
  stations: Map<string, { name: string }>,
  /** What's off about each stop, by date then stop key
   *  (`tripStopWarnings`; `sharedStopWarnings` on the shared sheet). */
  warnings?: Map<string, Map<string, string[]>>,
  /** A line by date for a journey no start makes (`noStartLine`); the
   *  download only, since the shared sheet can't work out journeys. */
  journeys?: Map<string, string>,
): PlanDocument {
  const planned = new Map(state.days.map((d) => [d.date, d]));

  const days = dayList.map(([date, meta], i): DocDay => {
    // As the day box does it: a booking in the plan sits in every day it covers.
    const blocks = bookings
      .filter((b) => b.plannedOn != null && canPlanOn(b, date))
      .map((b) => ({ b, slot: bookingSlot(b, date) }));
    const bookingEntries = blocks.map(({ b, slot }) => ({
      at: slot.startMin,
      entry: { kind: "booking" as const, time: slot.startMin == null ? null : clock(slot.startMin), end: slot.endMin == null ? null : clock(slot.endMin), title: b.title, type: b.type, part: slot.part },
    }));
    const stops = [...(planned.get(date)?.items ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
    const stopEntries: { at: number | null; entry: DocEntry }[] = stops.map((it, n) => {
      // The place with this date's own hours, when it has them (0046).
      const stored = places.get(it.placeId);
      const p = stored && hoursOn(stored, date);
      return {
        at: it.startMin,
        entry: {
          kind: "stop" as const,
          time: it.startMin == null ? null : clock(it.startMin),
          end: it.startMin != null && it.durationMin != null ? clock(it.startMin + it.durationMin) : null,
          // The place record loaded for this page; the stored name is the fallback.
          name: p?.name ?? it.name,
          durationMin: it.durationMin,
          getThere: n > 0 ? it.arriveDetail : null,
          getThereMin: n > 0 ? it.arriveMinutes : null,
          station: p?.nearestStation ? (stations.get(p.nearestStation)?.name ?? null) : null,
          stationWalkMin: p?.nearestStation && stations.has(p.nearestStation) ? (p.stationWalkMin ?? null) : null,
          // No hours on a date it is closed all day: the closure is what holds.
          hours: p?.opensAt && p.closesAt && !fullyClosedOn(p, date) ? { opens: p.opensAt, closes: p.closesAt, varies: p.hoursVary === true, thatDay: p.hoursOnDate === date } : null,
          crowdNote: p?.crowdNote ?? null,
          tip: p?.localTip ?? null,
          why: it.reason,
          unchecked: isCustomStop(it.placeId),
          clashesWith: clashingBookings(it, bookings, date).map((b) => b.title),
          problems: warnings?.get(date)?.get(it.placeId) ?? [],
        },
      };
    });
    // The lunch break, where the day box puts it: before the first stop that
    // starts after it (none after it, no lunch shown).
    const lunch = dayStats(stops, state.prefs.pace).lunch;
    const lunchAt = lunch ? stops.findIndex((it) => it.startMin != null && it.startMin >= lunch.endMin) : -1;
    if (lunch && lunchAt > -1) {
      stopEntries.splice(lunchAt, 0, { at: lunch.startMin, entry: { kind: "lunch", time: clock(lunch.startMin), end: clock(lunch.endMin), durationMin: lunch.endMin - lunch.startMin } });
    }
    // Untimed bookings (all day, or no time given) lead the day; the rest
    // merge with the stops by clock, a booking before a stop at the same time.
    // Stops keep their own order: a stop with no time stays where it is.
    const untimed = bookingEntries.filter((x) => x.at == null).map((x) => x.entry);
    const timed = bookingEntries.filter((x) => x.at != null).sort((a, b) => a.at! - b.at!);
    const merged: DocEntry[] = [...untimed];
    let k = 0;
    for (const s of stopEntries) {
      while (k < timed.length && s.at != null && timed[k].at! <= s.at) merged.push(timed[k++].entry);
      merged.push(s.entry);
    }
    while (k < timed.length) merged.push(timed[k++].entry);
    const journey = journeys?.get(date);
    return { date, number: i + 1, city: meta.cityName, mainSights: showsMainSights(meta.tier, stops.length), ...(journey ? { journey } : {}), entries: merged };
  });

  const listed = bookings
    .map((b) => {
      // A booking can have only an end (a check-out, an arrival): keep its date.
      const endOnly = !b.startsAt && b.endsAt ? b.endsAt.slice(0, 10) : null;
      const r = bookingDates(b) ?? (endOnly ? { first: endOnly, last: endOnly } : null);
      return {
        title: b.title, type: b.type, first: r?.first ?? null, last: r?.last ?? null,
        startTime: b.startsAt && b.startTimeKnown !== false ? b.startsAt.slice(11, 16) : null,
        endTime: b.endsAt && b.endTimeKnown !== false ? b.endsAt.slice(11, 16) : null,
      };
    })
    .sort((a, b) => (a.first == null ? 1 : b.first == null ? -1 : a.first.localeCompare(b.first)));

  return {
    route: [...state.cities].sort((a, b) => a.sortOrder - b.sortOrder).map((c) => ({ city: c.name, nights: c.nights })),
    days,
    bookings: listed,
  };
}

/** A booking's dates, with its times where they were given. */
export function bookingWhen(b: PlanDocument["bookings"][number], longDate: (d: string) => string): string {
  const t = copy.print;
  if (!b.first) return t.noDate;
  const from = b.startTime ? t.at(longDate(b.first), b.startTime) : longDate(b.first);
  if (b.first === b.last) {
    if (b.startTime && b.endTime) return t.at(longDate(b.first), t.timeSpan(b.startTime, b.endTime));
    // A date with no start time can still have a known end.
    return !b.startTime && b.endTime ? t.endsAt(longDate(b.first), b.endTime) : from;
  }
  return copy.bookings.range(from, b.endTime ? t.at(longDate(b.last!), b.endTime) : longDate(b.last!));
}
