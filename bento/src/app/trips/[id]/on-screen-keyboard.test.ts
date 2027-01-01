/** On a phone the keyboard is drawn over the screen: after Send the chat box
 *  lets go of the focus, so the keyboard goes down while the reply and its
 *  proposal arrive, and the reply doesn't raise it again. A desktop keeps
 *  the box focused for the next question. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { ON_SCREEN_KEYBOARD, letGoAfterSend, typedOnScreen } from "./on-screen-keyboard";

const chatSource = () => readFileSync(fileURLToPath(new URL("chat.tsx", import.meta.url)), "utf8");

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

describe("the chat", () => {
  it("lets go of the box as a message is sent", () => {
    expect(chatSource()).toMatch(/letGoAfterSend\(field\.current, typedOnScreen\(\)\)/);
  });

  it("goes back to the box after a reply only where the keyboard isn't on the screen", () => {
    expect(chatSource()).toMatch(/else if \(sentOnce\.current && !typedOnScreen\(\)\) field\.current\?\.focus\(\)/);
  });

  it("still focuses the box for a starter, a question from the page and a next-step chip", () => {
    // Pressed on purpose: the traveller is about to type or send it.
    const src = chatSource();
    expect(src.match(/field\.current\?\.focus\(/g)?.length).toBe(4);
  });
});
