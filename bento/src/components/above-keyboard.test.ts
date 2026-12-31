/** A bottom sheet with a text field must stay above the on-screen keyboard.
 *  Chrome on Android (by default) and Safari on iPhone shrink only the
 *  visual viewport when the keyboard opens; a `position: fixed` sheet keeps
 *  its place in the layout viewport, under the keyboard. */
import { describe, expect, it } from "vitest";
import { sheetAboveKeyboard } from "./above-keyboard";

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
});
