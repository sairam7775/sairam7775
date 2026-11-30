"use client";

import { createContext, useContext, useId, useRef, useState, type ReactNode } from "react";
import { copy } from "@/copy";
import { rememberNoUndo } from "./swap-warning-actions";
import { swapGate, type SwapGate } from "./swap-warning-gate";

const t = copy.day.noUndo;

type Warn = (run: () => void, onCancel?: () => void) => void;

const WarnContext = createContext<Warn>((run) => run());

/** Runs a swap once the traveller knows it has no undo. */
export function useSwapWarning(): Warn {
  return useContext(WarnContext);
}

/** The warning before two days are swapped or a stop is moved: there is no
 *  undo. Understood works only with the box ticked, and then it isn't shown
 *  again in this browser. A tap outside leaves it open; Close (and Escape,
 *  the keyboard's Close) drops the change. The rules are in
 *  `swap-warning-gate.ts`. */
export function SwapWarning({ understood, children }: { understood: boolean; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const tickRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const [gate] = useState<SwapGate>(() => swapGate(understood));
  const [ticked, setTicked] = useState(false);

  const warn: Warn = (run, onCancel) => {
    if (gate.ask(run, onCancel) === "ran") return;
    setTicked(false);
    if (!dialog.current?.open) dialog.current?.showModal();
    tickRef.current?.focus();
  };

  function accept() {
    if (!ticked) return;
    // If it can't be remembered, the warning only shows again next visit.
    void rememberNoUndo().catch(() => {});
    gate.understand(true);
    dialog.current?.close();
  }

  return (
    <WarnContext.Provider value={warn}>
      {children}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        // Close and Escape both end here; after Understood nothing waits.
        onClose={() => gate.close()}
        className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl bg-paper p-0 text-ink shadow-tile backdrop:bg-ink/40"
      >
        <div className="flex flex-col gap-4 px-5 py-5">
          <h2 id={titleId} className="disp text-[1.3rem] font-bold leading-tight">{t.title}</h2>
          <p id={bodyId} className="text-[0.92rem] leading-snug text-ink-2">{t.body}</p>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-sunk px-4 py-3 text-[0.92rem] leading-snug">
            <input ref={tickRef} type="checkbox" checked={ticked} onChange={(e) => setTicked(e.target.checked)} className="size-5 shrink-0 accent-accent" />
            {t.tick}
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!ticked}
              onClick={accept}
              className="min-h-11 rounded-full bg-accent px-5 text-[0.9rem] font-medium text-on-accent hover:bg-accent-deep disabled:opacity-60"
            >
              {t.understood}
            </button>
            <button type="button" onClick={() => dialog.current?.close()} className="min-h-11 rounded-full border border-rule bg-surface px-5 text-[0.9rem] text-ink-2 hover:bg-sunk">{t.close}</button>
          </div>
          <p className="text-[0.82rem] leading-snug text-ink-2">{t.closeHint}</p>
        </div>
      </dialog>
    </WarnContext.Provider>
  );
}
