"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { copy } from "@/copy";
import { onAsk, onOpenBentoMan } from "./ask-event";
import { onOpenTripEdit } from "./edit-event";
import { useSheetAboveKeyboard } from "@/components/above-keyboard";
import { DOCK_RESTING, editsText, nextDock } from "./dock-aside";
import { ON_SCREEN_KEYBOARD } from "./on-screen-keyboard";

// The exact opposite of Tailwind's `lg` (min-width: 64rem), so the script and
// the classes always agree on whether this is the phone layout: a fixed pixel
// width drifts from a rem breakpoint when the browser's font size is larger.
const PHONE_QUERY = "not all and (min-width: 64rem)";

/** A question asked from elsewhere on the page, or "See the suggestion",
 *  opens the sheet on a phone; "Add dates" from inside it (the chat's dates
 *  step) closes it, so the dates panel underneath can be seen. Returns the
 *  function that stops listening. */
export function sheetFollowsPage(setOpen: (open: boolean) => void, isPhone: () => boolean, target: EventTarget = window): () => void {
  const openOnPhone = () => {
    if (isPhone()) setOpen(true);
  };
  const stops = [onAsk(openOnPhone, target), onOpenBentoMan(openOnPhone, target), onOpenTripEdit(() => setOpen(false), target)];
  return () => stops.forEach((stop) => stop());
}

/** What the phone's sheet focuses as it opens: the chat's own step after a
 *  first route when it has buttons and the box is empty (focusing the box
 *  would raise the keyboard over those buttons), else the box, as before,
 *  ready for a question or a starter that has just filled it. */
export function sheetFocusTarget(root: ParentNode): HTMLElement | null {
  const box = root.querySelector<HTMLTextAreaElement>("#chat-input");
  const step = root.querySelector<HTMLElement>("[data-after-route]");
  if (step && root.querySelector("[data-after-route] button") && !box?.value) return step;
  return box;
}

/** Whether the Ask Bento Man dock steps aside for the on-screen keyboard
 *  (`dock-aside.ts`), read again as the focus moves and the visible part of
 *  the page changes size. A focus moving from one field to the next passes
 *  through the page, so a lost focus is read a frame later. */
function useDockAside(): boolean {
  const [aside, setAside] = useState(false);
  useEffect(() => {
    const coarse = window.matchMedia(ON_SCREEN_KEYBOARD);
    const vv = window.visualViewport;
    let state = DOCK_RESTING;
    const read = () => {
      const active = document.activeElement;
      state = nextDock(state, {
        coarse: coarse.matches,
        field: editsText(active) ? active : null,
        focusInDock: Boolean(active?.closest("[data-ask-dock]")),
        viewport: vv ? { layoutHeight: window.innerHeight, top: vv.offsetTop, height: vv.height, scale: vv.scale } : null,
      });
      setAside(state.aside);
    };
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    document.addEventListener("focusin", read);
    document.addEventListener("focusout", later);
    vv?.addEventListener("resize", read);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("focusin", read);
      document.removeEventListener("focusout", later);
      vv?.removeEventListener("resize", read);
    };
  }, []);
  return aside;
}

/** One chat instance stays mounted while its phone presentation changes. */
export function TripChat({ children }: { children: ReactNode }) {
  const [phone, setPhone] = useState(false);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const mobileOpen = phone && open;
  const close = useCallback(() => setOpen(false), []);
  // The sheet's foot follows the top of the on-screen keyboard, so the box
  // and Send stay in sight while typing (phones shrink only what's visible).
  const lifted = useSheetAboveKeyboard(mobileOpen);
  const aside = useDockAside();

  useEffect(() => {
    const media = window.matchMedia(PHONE_QUERY);
    const maybeOpenFromLink = () => {
      if (media.matches && window.location.hash === "#bento-man") setOpen(true);
    };
    const update = () => {
      setPhone(media.matches);
      maybeOpenFromLink();
    };

    update();
    media.addEventListener("change", update);
    window.addEventListener("hashchange", maybeOpenFromLink);
    return () => {
      media.removeEventListener("change", update);
      window.removeEventListener("hashchange", maybeOpenFromLink);
    };
  }, []);

  useEffect(() => sheetFollowsPage(setOpen, () => window.matchMedia(PHONE_QUERY).matches), []);

  useEffect(() => {
    if (!mobileOpen) return;

    const htmlOverflow = document.documentElement.style.overflow;
    const bodyOverflow = document.body.style.overflow;
    const triggerButton = trigger.current;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    sheetFocusTarget(panel.current ?? document)?.focus({ preventScroll: true });

    return () => {
      document.documentElement.style.overflow = htmlOverflow;
      document.body.style.overflow = bodyOverflow;
      document.removeEventListener("keydown", onKeyDown);
      if (window.matchMedia(PHONE_QUERY).matches) triggerButton?.focus({ preventScroll: true });
    };
  }, [mobileOpen, close]);

  const keepFocusIn = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Tab") return;

    const focusable = [...(panel.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    ) ?? [])].filter((el) => el.getClientRects().length > 0);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <>
      <div
        data-ask-dock
        // Aside for the keyboard it moves below the foot of the page rather
        // than going: still there for the focus to come back to when the
        // chat sheet closes with the keyboard still up.
        data-aside={aside || undefined}
        hidden={mobileOpen}
        // Slimmer on a short screen (a phone held sideways), where the day
        // strip already takes the top; the pill stops at a phone's width,
        // centred, on a tablet.
        className="fixed inset-x-0 bottom-0 z-20 border-t border-rule bg-paper px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] print:hidden lg:hidden data-aside:pointer-events-none data-aside:translate-y-full [@media(max-height:500px)]:pt-1 [@media(max-height:500px)]:pb-[calc(env(safe-area-inset-bottom)+0.25rem)]"
      >
        <button
          ref={trigger}
          type="button"
          data-tour="chat"
          aria-expanded={mobileOpen}
          aria-controls="bento-man"
          onClick={() => setOpen(true)}
          className="mx-auto flex min-h-11 w-full max-w-md items-center justify-center rounded-full bg-accent px-5 text-[0.9rem] font-medium text-on-accent hover:bg-accent-deep [@media(max-height:500px)]:min-h-10"
        >
          {copy.trip.askBentoMan}
        </button>
      </div>

      {mobileOpen && (
        <button
          type="button"
          aria-label={copy.trip.closeBentoMan}
          onClick={close}
          className="press-none fixed inset-0 z-30 bg-lacquer/50 lg:hidden"
        />
      )}

      <section
        ref={panel}
        id="bento-man"
        data-tour="chat"
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen || undefined}
        aria-labelledby="bento-man-title"
        aria-hidden={phone && !open ? true : undefined}
        onKeyDown={mobileOpen ? keepFocusIn : undefined}
        // One position class at a time: with `relative` beside `fixed`, the
        // stylesheet's order decides, and the sheet ended up in the page flow.
        className={`tile up scroll-mt-4 bg-surface! flex-col overflow-hidden lg:sticky lg:top-6 lg:flex lg:h-[calc(100dvh-8.5rem)] lg:min-h-[520px] lg:rounded-tile ${mobileOpen ? "fixed inset-x-0 bottom-0 z-40 flex h-[85dvh] rounded-t-box" : "hidden"}`}
        style={{ animationDelay: ".15s", ...(mobileOpen && lifted ? { bottom: lifted.bottom, maxHeight: lifted.maxHeight } : {}) }}
      >
        <button
          type="button"
          onClick={close}
          className="absolute top-2.5 right-3 z-10 inline-flex min-h-11 items-center rounded-full border border-rule bg-surface px-4 text-[0.85rem] text-ink-2 hover:bg-sunk lg:hidden"
        >
          {copy.trip.closeBentoMan}
        </button>
        {children}
      </section>
    </>
  );
}
