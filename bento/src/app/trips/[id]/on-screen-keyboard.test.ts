/** On a phone the keyboard is drawn over the screen: after Send the chat box
 *  lets go of the focus, so the keyboard goes down while the reply and its
 *  proposal arrive, and the reply doesn't raise it again. A desktop keeps
 *  the box focused for the next question. The chat itself is checked in a
 *  browser: the journey's touch-only phone sends by tap and by Enter. */
import { describe, expect, it, vi } from "vitest";
import { ON_SCREEN_KEYBOARD, letGoAfterSend, typedOnScreen } from "./on-screen-keyboard";

describe("typedOnScreen", () => {
  it("is a screen whose main pointer is a finger", () => {
    expect(ON_SCREEN_KEYBOARD).toBe("(pointer: coarse)");
    expect(typedOnScreen((q) => q === "(pointer: coarse)")).toBe(true);
    expect(typedOnScreen(() => false)).toBe(false);
  });
});

describe("letGoAfterSend", () => {
  it("on a touch screen, takes the focus off the box so the keyboard goes down", () => {
    const box = { blur: vi.fn() };
    letGoAfterSend(box, true);
    expect(box.blur).toHaveBeenCalledTimes(1);
  });

  it("with a real keyboard, leaves the box focused", () => {
    const box = { blur: vi.fn() };
    letGoAfterSend(box, false);
    letGoAfterSend(null, true);
    expect(box.blur).not.toHaveBeenCalled();
  });
});
