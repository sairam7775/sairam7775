"use client";

import { apiErrorMessage } from "@/lib/maintenance/api-error";
import { startTransition, useActionState, useReducer, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { BookingKind } from "@/lib/types";
import { ErrorNote } from "@/app/(auth)/ui";
import { canHoldTicket } from "@/lib/vault/match";
import { saveBooking, type SaveBookingState } from "./actions";
import { nextDraft, placeIdToSave, startDraft, type BookingValues } from "./booking-draft";
import { sendBooking } from "./send-booking";
import { DateInput, TimeInput } from "@/components/form-controls";
import { fieldInput, fieldLabel } from "@/components/form-styles";
import { copy } from "@/copy";
import { reasonOf, track } from "@/lib/analytics/client";

const t = copy.vault.form;

// Shown in this order; the words are in copy.vault.form.kinds.
const KINDS: { id: BookingKind; label: string; hint: string }[] = (
  ["accommodation", "flight", "transport", "activity", "restaurant", "other"] as const
).map((id) => ({ id, ...t.kinds[id] }));

export interface CityOption {
  id: string;
  name: string;
}

const Label = ({ children, htmlFor }: { children: ReactNode; htmlFor: string }) => (
  <label htmlFor={htmlFor} className={fieldLabel}>{children}</label>
);

const field = fieldInput;

/** A date, and a time if there is one. The value is "YYYY-MM-DD" or
 *  "YYYY-MM-DDTHH:MM", sent as one field (`name`); a date with no time is
 *  saved as a date alone and never shown as midnight. A pasted confirmation
 *  that gave no time leaves the time empty and says so. */
function WhenField({ name, label, value, onChange, minDate, timeHint }: {
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  minDate?: string;
  timeHint?: string;
}) {
  const [date, time = ""] = value.split("T");
  const join = (d: string, tm: string) => (d ? (tm ? `${d}T${tm}` : d) : "");
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`${name}-date`}>{label}</Label>
      {/* The time drops under the date when the field is too narrow for both,
          so the date is never cut short (min-w: a full date and its icon).
          The widths sit on each field's box, which holds its iPhone hint. */}
      <div className="flex flex-wrap gap-2">
        <DateInput id={`${name}-date`} min={minDate || undefined} value={date ?? ""} onChange={(e) => onChange(join(e.target.value, time))} className={field} boxClassName="min-w-[10rem] flex-1" />
        <TimeInput
          id={`${name}-time`}
          aria-label={t.timeLabel(label)}
          value={time}
          disabled={!date}
          onChange={(e) => onChange(join(date, e.target.value))}
          className={`${field} disabled:opacity-50`}
          boxClassName="w-[7.5rem] shrink-0"
        />
      </div>
      {date && !time && <span className="text-[0.76rem] text-ink-3">{timeHint ?? t.noTime}</span>}
      <input type="hidden" name={name} value={value} />
    </div>
  );
}

/** Add a booking by typing it, or paste the confirmation and let it fill
 *  the form in. The paste never saves anything: every field is reviewed.
 *  What the form holds, and what a slow reading may change: booking-draft.ts. */
/** `defaultPlaceId` / `defaultTitle` come from a ticket gap's "Add a booking":
 *  the booking is saved linked to that place while its box is ticked, so the gap detector and the
 *  planner both see the ticket as held (lib/vault/match.ts). `heading` is
 *  the section's title, with "Add a booking" beside it and the form below. */
export function BookingForm({ heading, tripId, cities, defaultType, defaultDate, defaultPlaceId, defaultTitle, defaultFromCityId, defaultToCityId }: { heading: ReactNode; tripId: string; cities: CityOption[]; defaultType?: string; defaultDate?: string; defaultPlaceId?: string; defaultTitle?: string; defaultFromCityId?: string; defaultToCityId?: string }) {
  // A move's "Add a booking" names its cities; the address is only trusted
  // for ones on this trip.
  const known = (cityId?: string) => (cities.some((c) => c.id === cityId) ? cityId! : "");
  const [draft, change] = useReducer(nextDraft, null, () => startDraft({
    type: KINDS.find((k) => k.id === defaultType)?.id ?? "accommodation",
    from: known(defaultFromCityId), to: known(defaultToCityId),
    title: defaultTitle ?? "", startsAt: defaultDate ? `${defaultDate}T15:00` : "",
    // Without its name the box can't be shown, so there is nothing to link.
    placeId: (defaultTitle && defaultPlaceId) || null,
  }));
  const { type, from, to, values, paste, fromPaste, noTime } = draft;
  const placeId = placeIdToSave(draft);
  const reading = draft.reading !== null;
  const reads = useRef(0);
  const [open, setOpen] = useState(Boolean(defaultType));
  const [state, save, saving] = useActionState<SaveBookingState, FormData>((prev, form) => sendBooking(saveBooking, prev, form), null);
  const set = (field: keyof BookingValues, value: string) => change({ do: "set", field, value });

  async function read(e: FormEvent) {
    e.preventDefault();
    if (!paste.trim() || reading) return;
    const id = ++reads.current;
    change({ do: "read-start", id });
    try {
      const res = await fetch("/api/parse-booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: paste }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(apiErrorMessage(body, t.readFailed));
      change({ do: "read-done", id, values: body.values });
      track("confirmation_read", { ok: true, type: body.values.type, has_time: Boolean(body.values.startsAt?.includes("T")) });
    } catch (err) {
      change({ do: "read-failed", id, message: err instanceof Error ? err.message : t.readFailed });
      track("confirmation_read", { ok: false, reason: err instanceof Error ? reasonOf(err.message, copy.server) : "other" });
    }
  }

  // Sent by hand, not left to the form's action: React empties the selects
  // after an action, and a refused save must keep what was chosen.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || reading) return;
    const form = new FormData(e.currentTarget);
    track("booking_save_submitted", { type, from_paste: fromPaste });
    startTransition(() => save(form));
  }

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">{heading}</div>
      {!open && (
        <button onClick={() => setOpen(true)} className="min-h-10 rounded-full bg-accent px-5 text-[0.88rem] font-medium text-on-accent hover:bg-accent-deep">
          {t.open}
        </button>
      )}
    </div>
  );
  if (!open) return header;

  const needsRoute = type === "transport" || type === "flight";

  return (
    <>
      {header}
      <div className="tile up mt-4 w-full p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="disp text-[1.15rem] font-bold">{t.title}</h3>
          <button onClick={() => { change({ do: "stop-reading" }); setOpen(false); }} className="-mr-2 min-h-9 rounded-full px-3 text-[0.84rem] text-ink-2 hover:bg-sunk">{t.close}</button>
        </div>

        {/* What it is comes first: it is the one choice every booking needs,
            it names the fields below, and a kind chosen for the traveller
            (the chat's "Add a booking" opens on a flight) is seen at once. */}
        <div className="mt-4 flex flex-col gap-1.5">
          <Label htmlFor="type">{t.kind}</Label>
          <div className="flex flex-wrap gap-1.5">
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => change({ do: "type", type: k.id })}
                title={k.hint}
                aria-pressed={type === k.id}
                className={`min-h-9 rounded-full px-3.5 text-[0.84rem] font-medium ${type === k.id ? "bg-lacquer text-rice" : "border border-rule bg-paper text-ink-2"}`}
              >
                {k.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 rounded-xl bg-sunk p-3.5">
          <Label htmlFor="paste">{t.paste}</Label>
          <textarea
            id="paste"
            rows={3}
            value={paste}
            onChange={(e) => change({ do: "paste", text: e.target.value })}
            placeholder={t.pastePlaceholder}
            className={`${field} mt-1.5 w-full resize-y`}
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button onClick={read} disabled={reading || !paste.trim()} aria-describedby="read-note" className="min-h-9 rounded-full bg-lacquer px-4 text-[0.84rem] font-medium text-rice disabled:opacity-50">
              {reading ? t.reading : t.read}
            </button>
            <span id="read-note" className="text-[0.78rem] leading-snug text-ink-3">{t.readNote}</span>
          </div>
          {(draft.readError || draft.stopped) && <p role="status" className="mt-2 border-l-[3px] border-ume bg-ume-soft px-3 py-2 text-[0.82rem] text-ink-2">{draft.readError ?? t.readStopped}</p>}
        </div>

        <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
          <input type="hidden" name="tripId" value={tripId} />
          {fromPaste && <input type="hidden" name="fromPaste" value="1" />}
          {placeId && <input type="hidden" name="placeId" value={placeId} />}

          <input type="hidden" id="type" name="type" value={type} />

          {draft.placeId && defaultTitle && canHoldTicket(type) && (
            <label className="flex min-h-9 items-start gap-2.5 text-[0.88rem] text-ink-2">
              <input type="checkbox" checked={draft.linked} onChange={(e) => change({ do: "link", on: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-accent" />
              {t.ticketFor(defaultTitle)}
            </label>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="title">{t.name}</Label>
              <input id="title" name="title" required value={values.title} onChange={(e) => set("title", e.target.value)} placeholder={t.namePlaceholder} className={field} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="provider">{t.provider}</Label>
              <input id="provider" name="provider" value={values.provider} onChange={(e) => set("provider", e.target.value)} placeholder={t.providerPlaceholder} className={field} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <WhenField
              name="startsAt"
              label={type === "accommodation" ? t.checkIn : t.starts}
              value={values.startsAt}
              onChange={(v) => set("startsAt", v)}
              timeHint={noTime.startsAt ? t.noTimeFromPaste : undefined}
            />
            <WhenField
              name="endsAt"
              label={type === "accommodation" ? t.checkOut : t.ends}
              value={values.endsAt}
              onChange={(v) => set("endsAt", v)}
              minDate={values.startsAt.slice(0, 10)}
              timeHint={noTime.endsAt ? t.noTimeFromPaste : undefined}
            />
          </div>

          {cities.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cityId">{needsRoute ? t.from : t.where}</Label>
                <select id="cityId" name="cityId" value={from} onChange={(e) => change({ do: "city", which: "from", id: e.target.value })} className={field}>
                  <option value="">{t.noCity}</option>
                  {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              {needsRoute && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="toCityId">{t.to}</Label>
                  <select id="toCityId" name="toCityId" value={to} onChange={(e) => change({ do: "city", which: "to", id: e.target.value })} className={field}>
                    <option value="">{copy.time.none}</option>
                    {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-[1fr_6.5rem] gap-3 sm:grid-cols-[2fr_1fr_6.5rem]">
            <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
              <Label htmlFor="reference">{t.reference}</Label>
              <input id="reference" name="reference" value={values.reference} onChange={(e) => set("reference", e.target.value)} placeholder={t.referencePlaceholder} autoComplete="off" className={field} />
              <span className="text-[0.78rem] leading-snug text-ink-3">{t.referenceNote}</span>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="costAmount">{t.cost}</Label>
              <input id="costAmount" name="costAmount" inputMode="decimal" value={values.costAmount} onChange={(e) => set("costAmount", e.target.value)} className={field} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="costCurrency">{t.currency}</Label>
              <input id="costCurrency" name="costCurrency" maxLength={3} value={values.costCurrency} onChange={(e) => set("costCurrency", e.target.value.toUpperCase())} placeholder={t.currencyPlaceholder} className={`${field} uppercase`} />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="notes">{t.notes}</Label>
            <input id="notes" name="notes" value={values.notes} onChange={(e) => set("notes", e.target.value)} placeholder={t.notesPlaceholder} className={field} />
          </div>

          {state?.error && !saving && <div className="-mb-6"><ErrorNote message={state.error} /></div>}
          {/* Not `disabled` while saving: that drops the keyboard's place on the page. */}
          <button type="submit" disabled={reading} aria-disabled={saving} className="mt-1 min-h-10 self-start rounded-full bg-accent px-5 text-[0.88rem] font-medium text-on-accent hover:bg-accent-deep disabled:opacity-50 aria-disabled:opacity-50">
            {saving ? t.saving : t.save}
          </button>
        </form>
      </div>
    </>
  );
}
