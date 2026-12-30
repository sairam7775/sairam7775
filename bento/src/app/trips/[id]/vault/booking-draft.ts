import type { BookingKind } from "@/lib/types";
import { canHoldTicket } from "@/lib/vault/match";

/** What is in the "Add a booking" form, and what may change it. Pure, so the
 *  rules can be tested: a pasted confirmation that is still being read fills
 *  the form in only if nothing was changed meanwhile. */

export interface BookingValues {
  title: string;
  provider: string;
  reference: string;
  startsAt: string;
  endsAt: string;
  costAmount: string;
  costCurrency: string;
  notes: string;
}

/** What /api/parse-booking read from a pasted confirmation. */
export type ReadValues = BookingValues & { type: BookingKind };

export interface BookingDraft {
  type: BookingKind;
  from: string;
  to: string;
  values: BookingValues;
  /** The place whose ticket this may be, from its card's "Add a booking". */
  placeId: string | null;
  /** Whether the traveller says it is that place's ticket. */
  linked: boolean;
  paste: string;
  /** Filled in from a pasted confirmation, for analytics. */
  fromPaste: boolean;
  /** The confirmation gave a date but no time, to say so. */
  noTime: { startsAt: boolean; endsAt: boolean };
  /** The reading under way, by its number, or null. */
  reading: number | null;
  readError: string | null;
  /** A change stopped the reading, so nothing was filled in. */
  stopped: boolean;
}

export type DraftAction =
  | { do: "set"; field: keyof BookingValues; value: string }
  | { do: "type"; type: BookingKind }
  | { do: "city"; which: "from" | "to"; id: string }
  | { do: "link"; on: boolean }
  | { do: "paste"; text: string }
  | { do: "read-start"; id: number }
  | { do: "read-done"; id: number; values: ReadValues }
  | { do: "read-failed"; id: number; message: string }
  | { do: "stop-reading" };

export function startDraft(s: { type: BookingKind; from: string; to: string; title: string; startsAt: string; placeId: string | null }): BookingDraft {
  return {
    type: s.type, from: s.from, to: s.to, placeId: s.placeId, linked: s.placeId != null,
    values: { title: s.title, provider: "", reference: "", startsAt: s.startsAt, endsAt: "", costAmount: "", costCurrency: "", notes: "" },
    paste: "", fromPaste: false, noTime: { startsAt: false, endsAt: false }, reading: null, readError: null, stopped: false,
  };
}

const dateOnly = (v: string) => Boolean(v) && !v.includes("T");

export function nextDraft(d: BookingDraft, a: DraftAction): BookingDraft {
  // The traveller's own change: a reading under way was for the form before it.
  const edited = { ...d, reading: null, stopped: d.stopped || d.reading !== null };
  switch (a.do) {
    case "set": return { ...edited, values: { ...d.values, [a.field]: a.value } };
    // A ride is rarely the place's ticket, but a sightseeing train is: they tick it.
    case "type": return { ...edited, type: a.type, linked: d.linked && a.type !== "transport" };
    case "city": return { ...edited, [a.which]: a.id };
    case "link": return { ...edited, linked: a.on };
    case "paste": return { ...edited, paste: a.text };
    case "read-start": return { ...d, reading: a.id, readError: null, stopped: false };
    case "stop-reading": return { ...d, reading: null };
    case "read-failed": return d.reading === a.id ? { ...d, reading: null, readError: a.message } : d;
    case "read-done": {
      if (d.reading !== a.id) return d;
      const { type, ...values } = a.values;
      return {
        ...d, type, values, paste: "", fromPaste: true, reading: null,
        // The confirmation may be for another ride than the card's, or
        // another place: the traveller ticks the place again if it isn't.
        from: "", to: "", linked: false,
        noTime: { startsAt: dateOnly(values.startsAt), endsAt: dateOnly(values.endsAt) },
      };
    }
  }
}

/** The place to save the booking against, or null: never for a bed or a flight. */
export const placeIdToSave = (d: BookingDraft): string | null => (d.linked && canHoldTicket(d.type) ? d.placeId : null);
