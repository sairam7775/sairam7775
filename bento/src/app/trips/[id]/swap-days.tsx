"use client";

import { createContext, useContext, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { copy } from "@/copy";
import { checkSwap, swapDays, type SwapSheet } from "./swap-actions";
import { useSwapWarning } from "./swap-warning";

const t = copy.day.swap;

export interface SwapDayOption {
  date: string;
  /** "Day 3 · Wed 25 Nov · Kyoto" */
  label: string;
}

type Step =
  | { kind: "pick"; a: string }
  | { kind: "checking"; a: string; b: string }
  | { kind: "sheet"; a: string; b: string; sheet: SwapSheet; token: string }
  | { kind: "swapping"; a: string; b: string; sheet: SwapSheet }
  | { kind: "done"; text: string }
  | { kind: "error"; a: string; error: string };

interface SwapApi {
  /** Open the sheet for day `a`, to pick the other day, or straight to the
   *  check when `b` is given (a held tab dropped on another). */
  open: (a: string, b?: string) => void;
  busy: boolean;
}

const SwapContext = createContext<SwapApi | null>(null);

/** The day strip's drag and the "Swap with another day" button. */
export function useSwapDays(): SwapApi | null {
  return useContext(SwapContext);
}

/** Swapping two days' plans. Before anything changes, the sheet says for
 *  each day why it is where it is and what the move does, from the
 *  server's check (`checkSwap`), and lists the bookings to double check;
 *  then Swap or Keep as is. Every word is the server's or `copy.day.swap`;
 *  this component decides nothing. A native modal dialog: focus stays
 *  inside, Escape closes it, focus goes back. A sheet from the bottom on a
 *  phone. */
export function SwapDays({ tripId, days, children }: { tripId: string; days: SwapDayOption[]; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const pickId = useId();
  const router = useRouter();
  const warn = useSwapWarning();
  const [step, setStep] = useState<Step | null>(null);
  const [pending, start] = useTransition();
  const label = (date: string) => days.find((d) => d.date === date)?.label ?? date;

  function focusResult() {
    requestAnimationFrame(() => resultRef.current?.focus());
  }

  function check(a: string, b: string) {
    setStep({ kind: "checking", a, b });
    start(async () => {
      const r = await checkSwap({ tripId, a, b });
      setStep(r.status === "ok" ? { kind: "sheet", a, b, sheet: r.sheet, token: r.token } : { kind: "error", a, error: r.error });
      focusResult();
    });
  }

  function open(a: string, b?: string) {
    if (pending) return;
    if (!dialog.current?.open) dialog.current?.showModal();
    if (b && b !== a) check(a, b);
    else setStep({ kind: "pick", a });
  }

  function swap(s: Extract<Step, { kind: "sheet" }>) {
    setStep({ kind: "swapping", a: s.a, b: s.b, sheet: s.sheet });
    start(async () => {
      const r = await swapDays({ tripId, a: s.a, b: s.b, token: s.token });
      if (r.status === "swapped") {
        setStep({ kind: "done", text: t.done(s.sheet.days[0].dateWord, s.sheet.days[1].dateWord) });
        router.refresh();
      } else setStep({ kind: "error", a: s.a, error: r.error });
      focusResult();
    });
  }

  function close() {
    dialog.current?.close();
  }

  const others = (a: string) => days.filter((d) => d.date !== a);

  return (
    <SwapContext.Provider value={{ open, busy: pending }}>
      {children}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={() => setStep(null)}
        onClick={(e) => { if (e.target === dialog.current && !pending) close(); }}
        className="m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-paper p-0 text-ink shadow-tile backdrop:bg-ink/40 sm:m-auto sm:max-w-lg sm:rounded-3xl"
      >
        <div className="flex flex-col gap-3 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5">
          <div className="flex items-start justify-between gap-3">
            <h2 id={titleId} className="disp text-[1.3rem] font-bold leading-tight">{t.title}</h2>
            <button type="button" onClick={close} disabled={pending} className="min-h-10 rounded-full px-3 text-[0.85rem] text-ink-2 hover:bg-sunk disabled:opacity-50">{t.close}</button>
          </div>
          <p className="text-[0.88rem] leading-snug text-ink-2">{t.intro}</p>

          {step?.kind === "pick" && (
            <Pick key={step.a} a={step.a} label={label(step.a)} others={others(step.a)} pickId={pickId} onCheck={(b) => check(step.a, b)} />
          )}

          {step?.kind === "checking" && <p role="status" className="text-[0.9rem] text-ink-2">{t.checking}</p>}

          {(step?.kind === "sheet" || step?.kind === "swapping") && (
            <div ref={resultRef} tabIndex={-1} className="flex flex-col gap-3 outline-none">
              <Sheet sheet={step.sheet} />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={step.kind === "swapping"}
                  // No undo: said first, and Close there leaves both days as they are.
                  onClick={() => step.kind === "sheet" && warn(() => swap(step), close)}
                  className="min-h-11 rounded-full bg-accent px-5 text-[0.9rem] font-medium text-on-accent hover:bg-accent-deep disabled:opacity-60"
                >
                  {step.kind === "swapping" ? t.swapping : t.swap}
                </button>
                <button type="button" onClick={close} disabled={step.kind === "swapping"} className="min-h-11 rounded-full border border-rule bg-surface px-5 text-[0.9rem] text-ink-2 hover:bg-sunk disabled:opacity-60">{t.keep}</button>
              </div>
            </div>
          )}

          {step?.kind === "done" && (
            <div ref={resultRef} tabIndex={-1} className="flex flex-col gap-3 outline-none">
              <p role="status" className="text-[0.95rem] leading-snug">{step.text}</p>
              <button type="button" onClick={close} className="min-h-11 self-start rounded-full bg-lacquer px-5 text-[0.9rem] font-medium text-rice">{t.close}</button>
            </div>
          )}

          {step?.kind === "error" && (
            <div ref={resultRef} tabIndex={-1} className="flex flex-col gap-3 outline-none">
              <p role="alert" className="text-[0.92rem] text-ume">{step.error}</p>
              <button type="button" onClick={() => setStep({ kind: "pick", a: step.a })} className="min-h-11 self-start rounded-full border border-rule bg-surface px-5 text-[0.9rem] text-ink-2 hover:bg-sunk">{t.check}</button>
            </div>
          )}
        </div>
      </dialog>
    </SwapContext.Provider>
  );
}

/** The keyboard's and screen reader's way in: pick the other day. */
function Pick({ a, label, others, pickId, onCheck }: { a: string; label: string; others: SwapDayOption[]; pickId: string; onCheck: (b: string) => void }) {
  const [b, setB] = useState(others[0]?.date ?? "");
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[0.92rem] font-medium">{label}</p>
      <label htmlFor={pickId} className="text-[0.82rem] font-medium text-ink-2">{t.pickLabel}</label>
      <select
        id={pickId}
        autoFocus
        value={b}
        onChange={(e) => setB(e.target.value)}
        className="h-11 rounded-xl border border-rule bg-paper px-3 text-[1rem] text-ink"
      >
        {others.map((d) => <option key={d.date} value={d.date}>{d.label}</option>)}
      </select>
      <button
        type="button"
        disabled={!b || b === a}
        onClick={() => onCheck(b)}
        className="min-h-11 self-start rounded-full bg-accent px-5 text-[0.9rem] font-medium text-on-accent hover:bg-accent-deep disabled:opacity-60"
      >
        {t.check}
      </button>
    </div>
  );
}

/** Both days: why each is where it is, what the move does, then the
 *  bookings to double check. */
export function Sheet({ sheet }: { sheet: SwapSheet }) {
  const [one, two] = sheet.days;
  return (
    <>
      {[one, two].map((d, i) => {
        const to = (i === 0 ? two : one).dateWord;
        return (
          <section key={d.date} className="tile flex flex-col gap-2 px-4 py-3">
            <h3 className="disp text-[1rem] font-bold leading-tight">{t.dayHeading(d.dateWord, d.cityName)}</h3>
            {!d.planned ? (
              <>
                <p className="text-[0.88rem] text-ink-2">{t.nothingPlanned}</p>
                {d.after.length > 0 && (
                  <div className="text-[0.88rem]">
                    <p className="text-ink-2">{t.afterLabel(to)}</p>
                    <Lines items={d.after} />
                  </div>
                )}
              </>
            ) : (
              <>
                {d.why.length > 0 && (
                  <div className="text-[0.88rem]">
                    <p className="text-ink-2">{t.whyLabel}</p>
                    <Lines items={d.why} />
                  </div>
                )}
                <div className="text-[0.88rem]">
                  <p className="text-ink-2">{t.afterLabel(to)}</p>
                  <Lines items={d.after} />
                </div>
              </>
            )}
          </section>
        );
      })}
      {sheet.free && <p className="text-[0.9rem] leading-snug">{t.free}</p>}
      {sheet.bookings.length > 0 && (
        <div className="text-[0.88rem]">
          <p className="font-medium">{t.bookingsLabel}</p>
          <ul className="mt-1 flex flex-col gap-1 rounded-xl bg-tamago-soft px-4 py-3 leading-snug text-ink">
            {sheet.bookings.map((b) => <li key={b}>{b}</li>)}
          </ul>
        </div>
      )}
    </>
  );
}

function Lines({ items }: { items: string[] }) {
  return <ul className="mt-1 list-disc pl-5 leading-snug">{items.map((x) => <li key={x}>{x}</li>)}</ul>;
}

/** Under the day's heading: the way in for a keyboard, a screen reader, a
 *  mouse and a pen. */
export function SwapWithButton({ date }: { date: string }) {
  const api = useSwapDays();
  if (!api) return null;
  return (
    <button
      type="button"
      disabled={api.busy}
      onClick={() => api.open(date)}
      className="min-h-9 rounded-full border border-rule bg-surface px-3.5 text-[0.84rem] font-medium text-ink-2 hover:bg-sunk disabled:opacity-50"
    >
      {t.open}
    </button>
  );
}
