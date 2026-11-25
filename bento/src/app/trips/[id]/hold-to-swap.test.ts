import { describe, expect, it } from "vitest";
import { HOLD_MS, MOVE_TOLERANCE_PX } from "./hold-to-drag";
import {
  IDLE,
  dropTarget,
  holdComplete,
  lift,
  nativeScroll,
  owns,
  pointerMove,
  press,
  release,
  stillValid,
  type SwapHold,
} from "./hold-to-swap";

const touch = { date: "2026-12-02", pointerId: 7, pointerType: "touch", x: 150, y: 40, at: 1_000 };
const DATES = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
// Four chips side by side, in the strip's own coordinates (its scroll included).
const SPANS = [
  { left: 0, right: 116 },
  { left: 124, right: 240 },
  { left: 248, right: 364 },
  { left: 372, right: 488 },
];
const done = touch.at + HOLD_MS;

function lifted(): SwapHold {
  const s = lift(press(IDLE, touch), { dates: DATES, spans: SPANS, now: done });
  if (s.phase !== "dragging") throw new Error("did not lift");
  return s;
}

describe("press on a day tab", () => {
  it("arms a hold for a finger", () => {
    expect(press(IDLE, touch)).toMatchObject({ phase: "pressing", date: "2026-12-02", pointerId: 7 });
  });

  it("leaves a mouse alone: the desktop has the Swap with… menu", () => {
    expect(press(IDLE, { ...touch, pointerType: "mouse" })).toBe(IDLE);
  });

  it("leaves a pen alone: it can pan without touch events", () => {
    expect(press(IDLE, { ...touch, pointerType: "pen" })).toBe(IDLE);
  });

  it("ignores a second finger while one is held", () => {
    const held = press(IDLE, touch);
    expect(press(held, { ...touch, date: "2026-12-03", pointerId: 8 })).toBe(held);
  });
});

describe("the hold", () => {
  it("takes the day box's 450 ms", () => {
    const s = press(IDLE, touch);
    expect(holdComplete(s, done - 1)).toBe(false);
    expect(holdComplete(s, done)).toBe(true);
    expect(lift(s, { dates: DATES, spans: SPANS, now: done - 1 })).toBe(s);
  });

  it("is cancelled by moving more than 10 px first, either way: a swipe scrolls the strip", () => {
    const s = press(IDLE, touch);
    expect(pointerMove(s, { pointerId: 7, x: touch.x + MOVE_TOLERANCE_PX, y: touch.y })).toBe(s);
    expect(pointerMove(s, { pointerId: 7, x: touch.x + MOVE_TOLERANCE_PX + 1, y: touch.y })).toBe(IDLE);
    expect(pointerMove(s, { pointerId: 7, x: touch.x, y: touch.y + MOVE_TOLERANCE_PX + 1 })).toBe(IDLE);
  });

  it("is cancelled by the strip or the page scrolling under it", () => {
    expect(nativeScroll(press(IDLE, touch))).toBe(IDLE);
  });

  it("a lifted tab doesn't give way to its own edge scroll", () => {
    const s = lifted();
    expect(nativeScroll(s)).toBe(s);
  });

  it("only the holding finger counts", () => {
    const s = lifted();
    expect(owns(s, 7)).toBe(true);
    expect(owns(s, 8)).toBe(false);
    expect(pointerMove(s, { pointerId: 8, x: 300, y: 40, stripX: 300 })).toBe(s);
    expect(release(s, 8, DATES)).toEqual({ state: s, swap: null });
  });

  it("lifts nothing when the held tab isn't among the measured ones", () => {
    expect(lift(press(IDLE, { ...touch, date: "2026-12-09" }), { dates: DATES, spans: SPANS, now: done })).toBe(IDLE);
    expect(lift(press(IDLE, touch), { dates: DATES, spans: SPANS.slice(1), now: done })).toBe(IDLE);
  });
});

describe("dropping one day's tab on another", () => {
  it("names the tab under the finger, never the held one", () => {
    expect(dropTarget(SPANS, 1, 300)).toBe(2);
    expect(dropTarget(SPANS, 1, 130)).toBeNull();
    // Between two tabs: no target.
    expect(dropTarget(SPANS, 1, 244)).toBeNull();
  });

  it("asks to swap the two dates", () => {
    const s = pointerMove(lifted(), { pointerId: 7, x: 300, y: 40, stripX: 400 });
    expect(s).toMatchObject({ phase: "dragging", over: 3 });
    expect(release(s, 7, DATES)).toEqual({ state: IDLE, swap: { a: "2026-12-02", b: "2026-12-04" } });
  });

  it("let go on its own tab or between tabs: nothing", () => {
    expect(release(lifted(), 7, DATES)).toEqual({ state: IDLE, swap: null });
    const between = pointerMove(lifted(), { pointerId: 7, x: 244, y: 40, stripX: 244 });
    expect(release(between, 7, DATES).swap).toBeNull();
  });

  it("a tap is not a swap", () => {
    expect(release(press(IDLE, touch), 7, DATES)).toEqual({ state: IDLE, swap: null });
  });

  it("the days changed meanwhile (a refresh): nothing is asked", () => {
    const s = pointerMove(lifted(), { pointerId: 7, x: 300, y: 40, stripX: 400 });
    expect(stillValid(s, DATES)).toBe(true);
    expect(stillValid(s, DATES.slice(0, 3))).toBe(false);
    expect(release(s, 7, DATES.slice(0, 3)).swap).toBeNull();
  });
});
