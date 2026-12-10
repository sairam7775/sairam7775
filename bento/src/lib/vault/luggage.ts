/** Luggage notes: for each change of city, whether the train needs a
 *  booked seat for a big case, and when bags can be sent ahead. Pure, like
 *  the gap detector, but never a gap: a note doesn't mean something is
 *  missing. See docs/bento/60-direction/luggage.md. */
import type { RouteLegAssessment } from "@/lib/engine/route";
import { copy } from "@/copy";
import { addDays, shortDate, type GapCity } from "./gaps";

export interface LuggageNote {
  /** Stable through a date change, so a dismissal lasts. */
  key: string;
  /** The day the traveller arrives. */
  date: string;
  title: string;
  detail: string;
}

/** The Shinkansen with the big-case rule (Tokaido, Sanyo, Kyushu and Nishi
 *  Kyushu), matched in a ride's line name before its " · ". */
const BIG_CASE_LINE = /\b(Tokaido|Sanyo|Kyushu)\b[^·]*Shinkansen/;

export function luggageNotes(input: {
  cities: GapCity[];
  /** Each travel day's trains, by arrival date (`tripTravelDays`). */
  travelDays: Map<string, RouteLegAssessment[]>;
  /** "YYYY-MM-DD" */
  today: string;
  dismissed: Set<string>;
}): { live: LuggageNote[]; dismissed: LuggageNote[] } {
  const t = copy.plan.luggage;
  const all: LuggageNote[] = [];
  const staying = input.cities.filter((c) => c.nights > 0).sort((a, b) => a.sortOrder - b.sortOrder);
  for (let i = 0; i + 1 < staying.length; i++) {
    const from = staying[i];
    const to = staying[i + 1];
    const date = to.arriveDate;
    if (from.cityId === to.cityId || !date || date < input.today) continue;

    const legs = input.travelDays.get(date) ?? [];
    const bigCaseRide = legs.flatMap((l) => l.rides ?? []).find((r) => BIG_CASE_LINE.test(r.line));
    // A leg with no rides is one Bento couldn't work out: say to check,
    // never that there is no Shinkansen.
    const unknown = !legs.length || legs.some((l) => !l.rides?.length);
    const seat = bigCaseRide ? t.bigCase(bigCaseRide.line.split(" · ")[0]) : unknown ? t.check : null;

    const sendBy = addDays(date, -2);
    const canSend = from.nights >= 2 && sendBy >= input.today;
    const send = canSend ? (seat ? t.orSend : t.send)(shortDate(sendBy)) : null;
    if (!seat && !send) continue;

    all.push({
      key: `luggage:${from.cityId}:${to.cityId}`,
      date,
      title: (seat ? t.bigCaseTitle : t.sendTitle)(from.name, to.name, shortDate(date)),
      detail: [seat, send].filter(Boolean).join(" "),
    });
  }
  all.sort((a, b) => a.date.localeCompare(b.date));
  return {
    live: all.filter((n) => !input.dismissed.has(n.key)),
    dismissed: all.filter((n) => input.dismissed.has(n.key)),
  };
}
