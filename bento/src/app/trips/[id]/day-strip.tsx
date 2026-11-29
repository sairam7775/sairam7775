"use client";

import { useEffect, useEffectEvent, useRef, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { centeredDayScrollLeft } from "./day-strip-scroll";
import { edgeScrollSpeed } from "./hold-to-drag";
import { IDLE, lift, nativeScroll, owns, pointerMove, press, release, stillValid, type SwapHold } from "./hold-to-swap";
import { HOLD_MS } from "./hold-to-drag";
import { useSwapDays } from "./swap-days";

/** The day tabs. On a touch screen, holding a tab (`data-swap-day`) and
 *  dropping it on another asks to swap those two days (`hold-to-swap.ts`
 *  has the rules); the "Swap with another day" button does the same for a
 *  keyboard, a mouse or a pen. A swipe still scrolls the strip. */
export function DayStrip({ label, selected, children }: { label: string; selected: string | null; children: ReactNode }) {
  const strip = useRef<HTMLElement>(null);
  const swap = useSwapDays();
  const hold = useRef<SwapHold>(IDLE);
  const timer = useRef<number | null>(null);
  const frame = useRef<number | null>(null);
  const lastX = useRef(0);
  const suppressClick = useRef(false);
  const unsuppress = useRef<number | null>(null);

  useEffect(() => {
    const el = strip.current;
    if (!el || !selected) return;

    const centre = () => {
      const chip = el.querySelector<HTMLElement>('[aria-current="page"]');
      if (!chip) return;
      const stripRect = el.getBoundingClientRect();
      const chipRect = chip.getBoundingClientRect();
      // Assign only the strip's horizontal offset: scrolling a chip into view also moves the page.
      el.scrollLeft = centeredDayScrollLeft({
        stripLeft: stripRect.left,
        stripScrollLeft: el.scrollLeft,
        stripClientWidth: el.clientWidth,
        stripScrollWidth: el.scrollWidth,
        chipLeft: chipRect.left,
        chipWidth: chipRect.width,
      });
    };
    centre();

    // Turning a phone or resizing the window changes the strip's width, which
    // can leave the selected day outside it: centre it again when that happens.
    let width = el.clientWidth;
    const resized = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      centre();
    });
    resized.observe(el);
    return () => resized.disconnect();
  }, [selected]);

  // While a tab is lifted the strip and the page stay still under the
  // finger (React's touch listeners are passive); a press the strip or the
  // page scrolls under is a swipe.
  const dropHold = useEffectEvent(() => clearHold());
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const holdStill = (e: TouchEvent) => {
      if (hold.current.phase === "dragging" && e.cancelable) e.preventDefault();
    };
    const scrolled = () => {
      if (nativeScroll(hold.current) !== hold.current) dropHold();
    };
    el.addEventListener("touchmove", holdStill, { passive: false });
    el.addEventListener("scroll", scrolled, { passive: true });
    window.addEventListener("scroll", scrolled, { passive: true });
    return () => {
      el.removeEventListener("touchmove", holdStill);
      el.removeEventListener("scroll", scrolled);
      window.removeEventListener("scroll", scrolled);
      dropHold();
    };
  }, []);

  /** The tabs as they are now: their dates and spans in the strip's own
   *  coordinates (its scroll included). */
  function tabs() {
    const el = strip.current!;
    const left = el.getBoundingClientRect().left - el.scrollLeft;
    const chips = [...el.querySelectorAll<HTMLElement>("[data-swap-day]")];
    return {
      chips,
      dates: chips.map((c) => c.dataset.swapDay ?? ""),
      spans: chips.map((c) => {
        const r = c.getBoundingClientRect();
        return { left: r.left - left, right: r.right - left };
      }),
    };
  }

  function stripX(clientX: number) {
    const el = strip.current!;
    return clientX - el.getBoundingClientRect().left + el.scrollLeft;
  }

  /** Marks the lifted tab and the one it would land on; nothing else. */
  function paint(s: SwapHold) {
    for (const c of tabs().chips) delete c.dataset.swap;
    if (s.phase !== "dragging") return;
    const { chips } = tabs();
    chips[s.from]?.setAttribute("data-swap", "lifted");
    if (s.over != null) chips[s.over]?.setAttribute("data-swap", "target");
  }

  function clearHold() {
    const s = hold.current;
    if (timer.current != null) window.clearTimeout(timer.current);
    if (frame.current != null) cancelAnimationFrame(frame.current);
    timer.current = null;
    frame.current = null;
    hold.current = IDLE;
    // However a hold ends (a drop, a cancel, a refresh), the one click its
    // release may make is eaten, and no later one.
    if (suppressClick.current) unsuppress.current = window.setTimeout(() => { suppressClick.current = false; unsuppress.current = null; }, 400);
    const el = strip.current;
    if (el && s.phase !== "idle" && el.hasPointerCapture(s.pointerId)) {
      try {
        el.releasePointerCapture(s.pointerId);
      } catch {
        // Already released by the browser.
      }
    }
    if (el) paint(IDLE);
  }

  function onPointerDown(e: PointerEvent<HTMLElement>) {
    // A new touch, with no hold going, is a new gesture: the last one's
    // click, if it was coming, has come, so this tap is never eaten. A second
    // finger during a hold changes nothing: the holding one's click is still
    // eaten.
    if (hold.current.phase === "idle") {
      suppressClick.current = false;
      if (unsuppress.current != null) window.clearTimeout(unsuppress.current);
      unsuppress.current = null;
    }
    if (!swap || swap.busy) return;
    const date = (e.target as Element).closest<HTMLElement>("[data-swap-day]")?.dataset.swapDay;
    if (!date) return;
    const next = press(hold.current, { date, pointerId: e.pointerId, pointerType: e.pointerType, x: e.clientX, y: e.clientY, at: performance.now() });
    if (next === hold.current) return;
    hold.current = next;
    lastX.current = e.clientX;
    timer.current = window.setTimeout(liftHeld, HOLD_MS);
  }

  function liftHeld() {
    timer.current = null;
    const s = hold.current;
    if (s.phase !== "pressing") return;
    const lifted = lift(s, { ...tabs(), now: performance.now() });
    if (lifted === s) {
      timer.current = window.setTimeout(liftHeld, 16);
      return;
    }
    if (lifted.phase !== "dragging") return clearHold();
    hold.current = lifted;
    // The finger is the tab's now: the link under it must not open.
    suppressClick.current = true;
    try {
      strip.current?.setPointerCapture(lifted.pointerId);
    } catch {
      // The pointer is already gone.
    }
    try {
      navigator.vibrate?.(10);
    } catch {
      // No vibration here; the lift still shows.
    }
    paint(lifted);
    frame.current = requestAnimationFrame(dragFrame);
  }

  // Near either end of the strip, a lifted tab scrolls it.
  function dragFrame() {
    const el = strip.current;
    const s = hold.current;
    if (!el || s.phase !== "dragging") return;
    const box = el.getBoundingClientRect();
    const v = edgeScrollSpeed(lastX.current - box.left, box.width);
    if (v) {
      el.scrollLeft += v;
      move(s.pointerId, lastX.current, 0);
    }
    frame.current = requestAnimationFrame(dragFrame);
  }

  function move(pointerId: number, x: number, y: number) {
    const before = hold.current;
    const next = pointerMove(before, { pointerId, x, y, stripX: stripX(x) });
    if (next === before) return;
    if (next.phase === "idle") return clearHold();
    hold.current = next;
    paint(next);
  }

  function onPointerMove(e: PointerEvent<HTMLElement>) {
    if (!owns(hold.current, e.pointerId)) return;
    lastX.current = e.clientX;
    move(e.pointerId, e.clientX, e.clientY);
  }

  function onPointerUp(e: PointerEvent<HTMLElement>) {
    if (!owns(hold.current, e.pointerId)) return;
    const { swap: pair } = release(hold.current, e.pointerId, tabs().dates);
    clearHold();
    if (pair) swap?.open(pair.a, pair.b);
  }

  function onPointerCancel(e: PointerEvent<HTMLElement>) {
    if (owns(hold.current, e.pointerId)) clearHold();
  }

  function onClickCapture(e: MouseEvent<HTMLElement>) {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  }

  // The days changed under a held tab (a refresh): drop it.
  useEffect(() => {
    if (strip.current && !stillValid(hold.current, tabs().dates)) clearHold();
  });

  return (
    <nav
      ref={strip}
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClickCapture={onClickCapture}
      onContextMenu={(e) => { if (hold.current.phase !== "idle") e.preventDefault(); }}
      className="up sticky top-0 z-20 -mx-4 mt-5 overflow-x-auto bg-paper px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-2 sm:mx-0 sm:px-0 lg:static lg:z-auto lg:bg-transparent lg:pt-0 lg:pb-0"
      style={{ animationDelay: ".1s" }}
    >
      {children}
    </nav>
  );
}
