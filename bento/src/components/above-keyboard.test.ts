/** A bottom sheet with a text field must stay above the on-screen keyboard.
 *  Chrome on Android (by default) and Safari on iPhone shrink only the
 *  visual viewport when the keyboard opens; a `position: fixed` sheet keeps
 *  its place in the layout viewport, under the keyboard. */
import { describe, expect, it } from "vitest";
import { keyboardStore, sheetAboveKeyboard, type ViewportWindow } from "./above-keyboard";

// Measured on a Pixel 10 in Chrome: 411x801 CSS px, keyboard open.
const pixel = { layoutHeight: 801, top: 0, height: 801, scale: 1 };

describe("sheetAboveKeyboard", () => {
  it("leaves the sheet alone when nothing covers the page", () => {
    expect(sheetAboveKeyboard(pixel)).toBeNull();
  });

  it("lifts the sheet to the top of the keyboard and fits it in what is left", () => {
    expect(sheetAboveKeyboard({ ...pixel, height: 461 })).toEqual({ bottom: 340, maxHeight: 461 });
  });

  it("counts a visual viewport the browser has panned down (Safari scrolls to the field)", () => {
    // iPhone 15: 393x659 layout viewport, keyboard 336 px, panned 120 px.
    expect(sheetAboveKeyboard({ layoutHeight: 659, top: 120, height: 323, scale: 1 })).toEqual({ bottom: 216, maxHeight: 323 });
  });

  it("ignores a pinch zoom: the page is magnified, not covered", () => {
    expect(sheetAboveKeyboard({ ...pixel, height: 400, scale: 2 })).toBeNull();
  });

  it("ignores rounding and a layout viewport that already shrank with the keyboard", () => {
    expect(sheetAboveKeyboard({ ...pixel, height: 800.6 })).toBeNull();
    // `interactive-widget=resizes-content`, or a browser that resizes the page.
    expect(sheetAboveKeyboard({ layoutHeight: 461, top: 0, height: 461, scale: 1 })).toBeNull();
  });

  it("does nothing where there is no visual viewport to read", () => {
    expect(sheetAboveKeyboard(null)).toBeNull();
  });

  it("ignores a gap smaller than a keyboard, such as a desktop window's horizontal scrollbar", () => {
    // innerHeight counts the scrollbar, visualViewport doesn't: 17 px apart.
    expect(sheetAboveKeyboard({ layoutHeight: 900, top: 0, height: 883, scale: 1 })).toBeNull();
  });

  it("goes above the bottom inset Chrome stops reporting when the keyboard opens", () => {
    // Read on the Pixel 10 with Gboard up: the visual viewport is 460.6 px,
    // the inset 24 px before and 0 px after, and the keyboard's top is at
    // 435.5 px. Without the inset the small print under the box was cut.
    const frame = sheetAboveKeyboard({ ...pixel, height: 460.57, safeBottom: 0, restingSafeBottom: 24 })!;
    expect(frame).toEqual({ bottom: 364, maxHeight: 436 });
    expect(801 - frame.bottom).toBeLessThanOrEqual(437);
  });

  it("adds nothing where the browser keeps reporting its inset (Safari)", () => {
    expect(sheetAboveKeyboard({ layoutHeight: 659, top: 0, height: 323, scale: 1, safeBottom: 34, restingSafeBottom: 34 })).toEqual({ bottom: 336, maxHeight: 323 });
  });
});

/** A window as far as the store reads it, with a keyboard to open. */
function fakeWindow() {
  const listeners = { vv: new Map<string, Set<() => void>>(), win: new Map<string, Set<() => void>>() };
  const on = (m: Map<string, Set<() => void>>) => (type: string, fn: () => void) => { if (!m.has(type)) m.set(type, new Set()); m.get(type)!.add(fn); };
  const off = (m: Map<string, Set<() => void>>) => (type: string, fn: () => void) => { m.get(type)?.delete(fn); };
  const vv = { height: 801, offsetTop: 0, scale: 1, addEventListener: on(listeners.vv), removeEventListener: off(listeners.vv) };
  let inset = 24;
  const body = { children: [] as unknown[], appendChild(el: { remove: () => void }) { this.children.push(el); el.remove = () => { body.children = body.children.filter((c) => c !== el); }; } };
  const win = {
    innerHeight: 801,
    visualViewport: vv,
    addEventListener: on(listeners.win),
    removeEventListener: off(listeners.win),
    document: { body, createElement: () => ({ style: {}, setAttribute() {}, remove() {} }) },
    getComputedStyle: () => ({ paddingBottom: `${inset}px` }),
  };
  const count = () => [...listeners.vv.values(), ...listeners.win.values()].reduce((n, s) => n + s.size, 0);
  const fire = () => listeners.vv.get("resize")?.forEach((fn) => fn());
  return { win: win as unknown as ViewportWindow, vv, body, count, fire, setInset: (px: number) => { inset = px; } };
}

describe("keyboardStore (what useSheetAboveKeyboard reads)", () => {
  it("follows the keyboard opening and closing, and says when", () => {
    const w = fakeWindow();
    const store = keyboardStore(w.win);
    let told = 0;
    const stop = store.subscribe(() => told++);
    expect(store.getSnapshot()).toBeNull();
    w.vv.height = 460.57;
    w.setInset(0);
    w.fire();
    expect(told).toBe(1);
    expect(store.getSnapshot()).toEqual({ bottom: 364, maxHeight: 436 });
    w.vv.height = 801;
    w.setInset(24);
    w.fire();
    expect(store.getSnapshot()).toBeNull();
    stop();
  });

  it("hands back the same frame until the sheet must move", () => {
    const w = fakeWindow();
    const store = keyboardStore(w.win);
    const stop = store.subscribe(() => {});
    w.vv.height = 461;
    const a = store.getSnapshot();
    expect(store.getSnapshot()).toBe(a);
    w.vv.height = 300;
    expect(store.getSnapshot()).not.toBe(a);
    stop();
  });

  it("shares one probe between sheets open together and removes it after the last closes", () => {
    const w = fakeWindow();
    const store = keyboardStore(w.win);
    const first = store.subscribe(() => {});
    const second = store.subscribe(() => {});
    expect(w.body.children).toHaveLength(1);
    first();
    // The other sheet is still open and still reads the inset.
    expect(w.body.children).toHaveLength(1);
    w.vv.height = 460.57;
    w.setInset(0);
    expect(store.getSnapshot()).toEqual({ bottom: 364, maxHeight: 436 });
    second();
    expect(w.body.children).toHaveLength(0);
    expect(w.count()).toBe(0);
  });

  it("leaves no listener or probe behind once the sheet closes", () => {
    const w = fakeWindow();
    const stop = keyboardStore(w.win).subscribe(() => {});
    expect(w.count()).toBe(3);
    expect(w.body.children).toHaveLength(1);
    stop();
    expect(w.count()).toBe(0);
    expect(w.body.children).toHaveLength(0);
  });
});
