import { useSyncExternalStore } from "react";

/** What the browser says about the visible part of the page. */
export type ViewportReading = {
  /** The layout viewport's height (`window.innerHeight`). */
  layoutHeight: number;
  /** `visualViewport.offsetTop`: how far the visible part is panned down. */
  top: number;
  /** `visualViewport.height`. */
  height: number;
  /** `visualViewport.scale`: 1 unless pinch-zoomed. */
  scale: number;
};

/** Where a sheet fixed to the bottom of the screen goes: `bottom` px up
 *  from the layout viewport's foot, at most `maxHeight` px tall. */
export type SheetFrame = { bottom: number; maxHeight: number };

/** Lifts a bottom sheet above the on-screen keyboard. Chrome on Android (by
 *  default) and Safari on iPhone shrink only the visual viewport when the
 *  keyboard opens, and a `position: fixed` sheet stays at the foot of the
 *  layout viewport, under the keyboard: the traveller types blind. Null
 *  when nothing covers the page (no keyboard, or a browser that resized the
 *  page itself), and when pinch-zoomed, where the page is magnified, not
 *  covered. */
export function sheetAboveKeyboard(v: ViewportReading | null): SheetFrame | null {
  if (!v || Math.abs(v.scale - 1) > 0.01) return null;
  const covered = Math.round(v.layoutHeight - v.top - v.height);
  if (covered <= 0) return null;
  return { bottom: covered, maxHeight: Math.floor(v.height) };
}

// The last answer, so the snapshot stays the same object until it changes
// (useSyncExternalStore re-renders on every new object).
let lastFrame: SheetFrame | null = null;

function readFrame(): SheetFrame | null {
  const vv = window.visualViewport;
  const next = vv ? sheetAboveKeyboard({ layoutHeight: window.innerHeight, top: vv.offsetTop, height: vv.height, scale: vv.scale }) : null;
  if (next?.bottom !== lastFrame?.bottom || next?.maxHeight !== lastFrame?.maxHeight) lastFrame = next;
  return lastFrame;
}

function follow(onChange: () => void) {
  const vv = window.visualViewport;
  vv?.addEventListener("resize", onChange);
  vv?.addEventListener("scroll", onChange);
  window.addEventListener("resize", onChange);
  return () => {
    vv?.removeEventListener("resize", onChange);
    vv?.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
  };
}

const stayPut = () => () => {};
const nothing = () => null;

/** The frame for an open bottom sheet with a text field, following the
 *  keyboard as it opens, closes and the browser pans; null while `open` is
 *  false or nothing covers the page. Apply it as inline `bottom` (or
 *  `margin-bottom` for a `<dialog>`) and `max-height`. */
export function useSheetAboveKeyboard(open: boolean): SheetFrame | null {
  return useSyncExternalStore(open ? follow : stayPut, open ? readFrame : nothing, nothing);
}
