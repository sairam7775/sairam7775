"use client";

import { useCallback, useEffect, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { copy } from "@/copy";
import { busySeasons } from "@/lib/trips/busy-seasons";
import { summariseDateRange } from "@/lib/trips/date-range-summary";
import { BusyNote } from "./busy-note";
import { confirmSubmit } from "./confirm-submit";

/** Opens the browser's calendar on a click anywhere in the field, not just
 *  on the small icon (Chrome only opens it from the icon). */
function openPicker(e: MouseEvent<HTMLInputElement>) {
  try {
    e.currentTarget.showPicker?.();
  } catch {
    // showPicker throws without a user gesture or in a cross-origin frame;
    // the field still works by typing.
  }
}

type PickerProps = Omit<ComponentProps<"input">, "type"> & {
  /** Layout classes for the box around the field (flex-1, a width); the
   *  field's own look stays in className. */
  boxClassName?: string;
};

/** A date or time field in a box that can hold its hint. With the browser's
 *  own look gone (globals.css), Safari on iPhone draws an empty one as a
 *  blank box, so an empty field carries a hint ("Date", "Time") over it.
 *  globals.css shows the hint only on iPhone and iPad; elsewhere the browser
 *  fills an empty field itself (see there). The hint is hidden from screen readers;
 *  the field's label (or aria-label) stays its name. */
function PickerField({ type, hint, boxClassName, onChange, ref: callerRef, ...props }: PickerProps & { type: "date" | "datetime-local" | "time"; hint: string }) {
  const ref = useRef<HTMLInputElement>(null);
  // A caller's own ref gets the field too, without replacing ours, which
  // the reset and restore reading below needs.
  const setRef = useCallback((node: HTMLInputElement | null) => {
    ref.current = node;
    if (typeof callerRef === "function") callerRef(node);
    else if (callerRef) callerRef.current = node;
  }, [callerRef]);
  const [typed, setTyped] = useState(() => String(props.defaultValue ?? ""));
  const value = props.value !== undefined ? String(props.value ?? "") : typed;
  useEffect(() => {
    const field = ref.current;
    if (!field) return;
    // A value the browser put back (a restored page), or a form reset,
    // arrives without a change event: read the field itself.
    const read = () => setTyped(field.value);
    const frame = requestAnimationFrame(read);
    const reset = () => requestAnimationFrame(read);
    field.form?.addEventListener("reset", reset);
    return () => {
      cancelAnimationFrame(frame);
      field.form?.removeEventListener("reset", reset);
    };
  }, []);
  return (
    <span className={boxClassName ? `field-box ${boxClassName}` : "field-box"}>
      <input type={type} {...props} ref={setRef} onChange={(e) => { setTyped(e.currentTarget.value); onChange?.(e); }} />
      {!value && <span aria-hidden="true" className="field-hint">{hint}</span>}
    </span>
  );
}

export function DateInput({ type = "date", ...props }: PickerProps & { type?: "date" | "datetime-local" }) {
  return (
    <PickerField
      type={type}
      hint={type === "date" ? copy.form.dateHint : copy.form.dateTimeHint}
      {...props}
      onClick={(e) => { openPicker(e); props.onClick?.(e); }}
    />
  );
}

export function TimeInput(props: PickerProps) {
  return <PickerField type="time" hint={copy.form.timeHint} {...props} />;
}

/** Arrive and leave, where leave can't be picked before arrive. */
export function DateRangeInputs({
  startName = "startDate",
  endName = "endDate",
  startLabel,
  endLabel,
  defaultStart,
  defaultEnd,
  labelClass,
  inputClass,
  idPrefix = "",
}: {
  startName?: string;
  endName?: string;
  startLabel: ReactNode;
  endLabel: ReactNode;
  defaultStart?: string | null;
  defaultEnd?: string | null;
  labelClass: string;
  inputClass: string;
  /** Keeps the ids apart when two of these share a page; the names stay. */
  idPrefix?: string;
}) {
  const [start, setStart] = useState(defaultStart ?? "");
  const [end, setEnd] = useState(defaultEnd ?? "");
  const summary = summariseDateRange(start, end);
  const startId = `${idPrefix}${startName}`;
  const endId = `${idPrefix}${endName}`;
  const summaryId = `${startId}-date-words`;
  const summaryText = summary?.kind === "arrival"
    ? copy.trips.new.datesInWords.arrival(formatDateInWords(summary.date))
    : summary?.kind === "departure"
      ? copy.trips.new.datesInWords.departure(formatDateInWords(summary.date))
      : summary?.kind === "range"
        ? copy.trips.new.datesInWords.range(
          formatDateInWords(summary.start),
          formatDateInWords(summary.end),
          summary.nights,
        )
        : summary?.kind === "endBeforeStart"
          ? copy.trips.errors.endBeforeStart
          : "";
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={startId} className={labelClass}>{startLabel}</label>
        <DateInput
          id={startId}
          name={startName}
          value={start}
          aria-describedby={summaryId}
          onChange={(e) => {
            setStart(e.target.value);
            // A later arrival carries the departure with it, so the range is
            // never backwards; the warning below is only for a typed date.
            if (end && e.target.value && end < e.target.value) setEnd(e.target.value);
          }}
          className={inputClass}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={endId} className={labelClass}>{endLabel}</label>
        <DateInput id={endId} name={endName} value={end} min={start || undefined} aria-describedby={summaryId} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
      </div>
      <p
        id={summaryId}
        aria-live="polite"
        hidden={!summaryText}
        className={`col-span-full text-[0.85rem] ${summary?.kind === "endBeforeStart" ? "text-ume" : "text-ink-2"}`}
      >
        {summaryText}
      </p>
      <BusyNote seasons={busySeasons(start || end, end || start)} />
    </>
  );
}

function formatDateInWords(date: string) {
  return new Intl.DateTimeFormat(copy.locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })
    .formatToParts(new Date(`${date}T00:00:00Z`))
    .filter((part) => part.type !== "literal")
    .map((part) => part.value)
    .join(" ");
}

/** A password field with a Show / Hide toggle, so a typo can be checked
 *  before it locks someone out. */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={shown ? "text" : "password"} className={`${className ?? ""} pr-16`} />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-pressed={shown}
        aria-label={shown ? copy.form.hidePassword : copy.form.showPassword}
        className="absolute inset-y-0 right-0 rounded-r-xl px-4 text-[0.8rem] font-medium text-ink-2 hover:bg-sunk"
      >
        {shown ? copy.form.hide : copy.form.show}
      </button>
    </div>
  );
}

/** A submit button that says it's working and can't be pressed twice. */
export function SubmitButton({ children, pending: pendingLabel, className, describedBy, off = false }: { children: ReactNode; pending: ReactNode; className?: string; describedBy?: string; off?: boolean }) {
  const { pending } = useFormStatus();
  // `off`: the emergency switch pauses saving (lib/maintenance), and a
  // refusal would send the page back without what was typed; describedBy
  // then names the line that says so.
  return (
    <button type="submit" disabled={pending || off} aria-busy={pending} aria-describedby={describedBy} className={`${className ?? ""} ${off ? "cursor-not-allowed opacity-60" : "disabled:cursor-wait disabled:opacity-60"}`}>
      {pending ? pendingLabel : children}
    </button>
  );
}

/** One option in a group of submit buttons that share a `name` (Settings →
 *  Theme, Background). While the form saves, every option is disabled and the
 *  one pressed says "Saving…". */
export function ChoiceButton({ name, value, pressed, className, children }: { name: string; value: string; pressed: boolean; className?: string; children: ReactNode }) {
  const { pending, data } = useFormStatus();
  const saving = pending && data?.get(name) === value;
  return (
    <button type="submit" name={name} value={value} aria-pressed={pressed} disabled={pending} aria-busy={saving} className={`${className ?? ""} disabled:cursor-wait`}>
      {saving ? copy.common.saving : children}
    </button>
  );
}

/** A submit button that asks first. For things that can't be undone. It asks
 *  only once the form is filled in (confirmSubmit). With `pending`, it says
 *  it's working once confirmed, like SubmitButton. */
export function ConfirmButton({ children, message, pending: pendingLabel, className, ...rest }: ComponentProps<"button"> & { message: string; pending?: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      {...rest}
      disabled={pending || rest.disabled}
      aria-busy={pending}
      className={`${className ?? ""} disabled:opacity-50`}
      onClick={(e) => {
        if (!confirmSubmit(e.currentTarget.form, () => window.confirm(message))) e.preventDefault();
      }}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
