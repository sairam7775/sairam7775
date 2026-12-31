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
  /** `env(safe-area-inset-bottom)` now, in px. */
  safeBottom?: number;
  /** `env(safe-area-inset-bottom)` the last time no keyboard was up. */
  restingSafeBottom?: number;
};

/** Where a sheet fixed to the bottom of the screen goes: `bottom` px up
 *  from the layout viewport's foot, at most `maxHeight` px tall. */
export type SheetFrame = { bottom: number; maxHeight: number };

/** Less than this uncovered is not a keyboard: a desktop window's
 *  horizontal scrollbar (about 17 px) or rounding. Phone keyboards cover
 *  well over 200 px. */
export const KEYBOARD_MIN_PX = 100;

/** Lifts a bottom sheet above the on-screen keyboard. Chrome on Android (by
 *  default) and Safari on iPhone shrink only the visual viewport when the
 *  keyboard opens, and a `position: fixed` sheet stays at the foot of the
 *  layout viewport, under the keyboard: the traveller types blind. Null
 *  when nothing keyboard-sized covers the page (no keyboard, a scrollbar,
 *  or a browser that resized the page itself), and when pinch-zoomed,
 *  where the page is magnified, not covered.
 *
 *  Chrome on Android draws the page behind the gesture bar; when the
 *  keyboard opens it stops reporting that bottom inset and shrinks the
 *  visual viewport by that much less than the keyboard covers (a Pixel 10:
 *  inset 24 px, visual viewport 461 px, keyboard top at 436). The inset the
 *  browser dropped is still under the keyboard, so the sheet goes that much
 *  higher. Safari keeps reporting its inset, so nothing is added there. */
export function sheetAboveKeyboard(v: ViewportReading | null): SheetFrame | null {
  if (!v || Math.abs(v.scale - 1) > 0.01) return null;
  const covered = Math.round(v.layoutHeight - v.top - v.height);
  if (covered < KEYBOARD_MIN_PX) return null;
  const dropped = Math.max(0, Math.round((v.restingSafeBottom ?? 0) - (v.safeBottom ?? 0)));
  return { bottom: covered + dropped, maxHeight: Math.floor(v.height - dropped) };
}

/** The window as far as this file reads it, so a test can hand in a fake. */
export type ViewportWindow = Pick<Window, "innerHeight" | "visualViewport" | "addEventListener" | "removeEventListener" | "document" | "getComputedStyle">;

/** A store for useSyncExternalStore over one window: the frame changes
 *  only when the sheet must move, and stays the same object until then. */
export function keyboardStore(win: ViewportWindow) {
  let last: SheetFrame | null = null;
  // env() can only be read through an element: a fixed, invisible one
  // padded by the inset, there while any sheet is open. Sheets open
  // together share it; the last to close removes it.
  let probe: HTMLElement | null = null;
  let open = 0;
  let resting = 0;

  const safeBottom = () => (probe ? parseFloat(win.getComputedStyle(probe).paddingBottom) || 0 : 0);

  const getSnapshot = (): SheetFrame | null => {
    const vv = win.visualViewport;
    if (!vv) return (last = null);
    const reading: ViewportReading = { layoutHeight: win.innerHeight, top: vv.offsetTop, height: vv.height, scale: vv.scale, safeBottom: safeBottom(), restingSafeBottom: resting };
    if (reading.layoutHeight - reading.top - reading.height < KEYBOARD_MIN_PX) resting = reading.safeBottom ?? 0;
    const next = sheetAboveKeyboard({ ...reading, restingSafeBottom: resting });
    if (next?.bottom !== last?.bottom || next?.maxHeight !== last?.maxHeight) last = next;
    return last;
  };

  const subscribe = (onChange: () => void) => {
    if (open++ === 0) {
      const doc = win.document;
      probe = doc.createElement("div");
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-bottom:env(safe-area-inset-bottom,0px)";
      doc.body.appendChild(probe);
      resting = safeBottom();
    }
    const vv = win.visualViewport;
    vv?.addEventListener("resize", onChange);
    vv?.addEventListener("scroll", onChange);
    win.addEventListener("resize", onChange);
    return () => {
      vv?.removeEventListener("resize", onChange);
      vv?.removeEventListener("scroll", onChange);
      win.removeEventListener("resize", onChange);
      if (--open === 0) {
        probe?.remove();
        probe = null;
      }
    };
  };

  return { subscribe, getSnapshot };
}

let store: ReturnType<typeof keyboardStore> | null = null;
const browserStore = () => (store ??= keyboardStore(window));
const follow = (onChange: () => void) => browserStore().subscribe(onChange);
const readFrame = () => browserStore().getSnapshot();
const stayPut = () => () => {};
const nothing = () => null;

/** The frame for an open bottom sheet with a text field, following the
 *  keyboard as it opens, closes and the browser pans; null while `open` is
 *  false or nothing keyboard-sized covers the page. Apply it as inline
 *  `bottom` (or `margin-bottom` for a `<dialog>`) and `max-height`, and set
 *  nothing when it is null. */
export function useSheetAboveKeyboard(open: boolean): SheetFrame | null {
  return useSyncExternalStore(open ? follow : stayPut, open ? readFrame : nothing, nothing);
}
