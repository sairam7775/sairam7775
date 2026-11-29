/** Hold a day's tab, then drop it on another: the day strip's swap on a
 *  touch screen. The day box's hold rules (`hold-to-drag.ts`), laid on a
 *  horizontal strip: a finger held still for `HOLD_MS` lifts the tab;
 *  moving more than `MOVE_TOLERANCE_PX` first, or the strip or the page
 *  scrolling under it, cancels, so a swipe scrolls the strip. A mouse and a
 *  pen never arm it (the "Swap with…" menu is theirs, and a keyboard's).
 *  Only the holding finger counts.
 *
 *  Dropping it on another day's tab asks to swap those two dates; nothing
 *  is changed here. Positions are in the strip's own coordinates (its
 *  scroll included), so the strip can scroll under a lifted tab. Pure:
 *  `day-strip.tsx` feeds it pointer events, a timer and the tabs' spans. */
import { HOLD_MS, MOVE_TOLERANCE_PX } from "./hold-to-drag";

export interface Span {
  left: number;
  right: number;
}

export type SwapHold =
  | { phase: "idle" }
  | { phase: "pressing"; date: string; pointerId: number; x: number; y: number; at: number }
  | {
      phase: "dragging";
      date: string;
      pointerId: number;
      /** The strip's dates as they were when it lifted. */
      dates: string[];
      from: number;
      /** Each tab's span, measured as it lifted. */
      spans: Span[];
      /** The tab under the finger, when it is another day's. */
      over: number | null;
    };

export const IDLE: SwapHold = { phase: "idle" };

export function press(s: SwapHold, p: { date: string; pointerId: number; pointerType: string; x: number; y: number; at: number }): SwapHold {
  if (s.phase !== "idle" || p.pointerType !== "touch") return s;
  return { phase: "pressing", date: p.date, pointerId: p.pointerId, x: p.x, y: p.y, at: p.at };
}

/** Whether this pointer is the one holding. */
export function owns(s: SwapHold, pointerId: number): boolean {
  return s.phase !== "idle" && s.pointerId === pointerId;
}

export function holdComplete(s: SwapHold, now: number): boolean {
  return s.phase === "pressing" && now - s.at >= HOLD_MS;
}

/** The hold is done: the tab lifts. `dates` and `spans` are the strip's
 *  tabs as they are now, in the same order. */
export function lift(s: SwapHold, m: { dates: string[]; spans: Span[]; now: number }): SwapHold {
  if (s.phase !== "pressing" || !holdComplete(s, m.now)) return s;
  const from = m.dates.indexOf(s.date);
  if (from < 0 || m.spans.length !== m.dates.length) return IDLE;
  return { phase: "dragging", date: s.date, pointerId: s.pointerId, dates: [...m.dates], from, spans: m.spans, over: null };
}

/** `x`/`y` are screen coordinates (the hold's tolerance); `stripX` is the
 *  finger in the strip's own coordinates (where a tab lands). */
export function pointerMove(s: SwapHold, p: { pointerId: number; x: number; y: number; stripX?: number }): SwapHold {
  if (!owns(s, p.pointerId)) return s;
  if (s.phase === "pressing") return Math.hypot(p.x - s.x, p.y - s.y) > MOVE_TOLERANCE_PX ? IDLE : s;
  if (s.phase !== "dragging" || p.stripX == null) return s;
  const over = dropTarget(s.spans, s.from, p.stripX);
  return over === s.over ? s : { ...s, over };
}

/** The strip or the page scrolled by itself: a press it scrolled under is
 *  a swipe. A lifted tab's own edge scroll is expected. */
export function nativeScroll(s: SwapHold): SwapHold {
  return s.phase === "pressing" ? IDLE : s;
}

/** Whether a hold still makes sense against the strip as it is now. */
export function stillValid(s: SwapHold, dates: string[]): boolean {
  if (s.phase === "idle") return true;
  if (s.phase === "pressing") return dates.includes(s.date);
  return s.dates.length === dates.length && s.dates.every((d, i) => d === dates[i]);
}

/** Let go. `swap` is the two dates to ask about, or null: a tap, a drop on
 *  its own tab or between tabs, or a strip that changed meanwhile. */
export function release(s: SwapHold, pointerId: number, dates: string[]): { state: SwapHold; swap: { a: string; b: string } | null } {
  if (!owns(s, pointerId)) return { state: s, swap: null };
  if (s.phase !== "dragging" || s.over == null || !stillValid(s, dates)) return { state: IDLE, swap: null };
  return { state: IDLE, swap: { a: s.date, b: s.dates[s.over] } };
}

/** The tab under `x`, or null over the held tab or a gap between tabs. */
export function dropTarget(spans: Span[], from: number, x: number): number | null {
  const i = spans.findIndex((r) => x >= r.left && x <= r.right);
  return i < 0 || i === from ? null : i;
}
