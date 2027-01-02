/** The phone's chat sheet follows the page's buttons: a question or "See the
 *  suggestion" opens it (on a phone only), and "Add dates" from inside it
 *  closes it, so the dates panel underneath can be seen. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { askBentoMan, openBentoMan } from "./ask-event";
import { openTripEdit } from "./edit-event";

vi.mock("@/components/above-keyboard", () => ({ useSheetAboveKeyboard: () => null }));
const { sheetFollowsPage, sheetFocusTarget } = await import("./trip-chat");

describe("sheetFollowsPage", () => {
  it("closes the sheet on Add dates (the chat's dates step and the card's)", () => {
    const page = new EventTarget();
    const setOpen = vi.fn();
    sheetFollowsPage(setOpen, () => true, page);
    openTripEdit(page);
    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it("opens it for a question or See the suggestion, on a phone only", () => {
    const page = new EventTarget();
    const setOpen = vi.fn();
    let phone = true;
    sheetFollowsPage(setOpen, () => phone, page);
    askBentoMan("Plan my days", page);
    openBentoMan(page);
    expect(setOpen.mock.calls).toEqual([[true], [true]]);
    phone = false;
    askBentoMan("Plan my days", page);
    openBentoMan(page);
    expect(setOpen).toHaveBeenCalledTimes(2);
  });

  it("stops listening when asked", () => {
    const page = new EventTarget();
    const setOpen = vi.fn();
    sheetFollowsPage(setOpen, () => true, page)();
    openTripEdit(page);
    askBentoMan("x", page);
    expect(setOpen).not.toHaveBeenCalled();
  });
});

describe("sheetFocusTarget: what the phone's sheet focuses as it opens", () => {
  const el = (name: string) => ({ name }) as unknown as HTMLElement;
  const root = (over: { step?: boolean; stepButtons?: boolean; box?: string }) => {
    const step = over.step ? el("step") : null;
    const box = Object.assign(el("box"), { value: over.box ?? "" });
    return {
      querySelector: (q: string) =>
        q === "#chat-input" ? box
          : q === "[data-after-route]" ? step
            : q === "[data-after-route] button" ? (over.step && over.stepButtons ? el("button") : null)
              : null,
    } as unknown as ParentNode;
  };

  it("the chat's own step when it has buttons and the box is empty: no keyboard over them", () => {
    expect((sheetFocusTarget(root({ step: true, stepButtons: true })) as unknown as { name: string }).name).toBe("step");
  });

  it("the box when a starter or a question has just filled it, or there is no step with buttons", () => {
    expect((sheetFocusTarget(root({ step: true, stepButtons: true, box: "Plan my days" })) as unknown as { name: string }).name).toBe("box");
    expect((sheetFocusTarget(root({ step: true, stepButtons: false })) as unknown as { name: string }).name).toBe("box");
    expect((sheetFocusTarget(root({})) as unknown as { name: string }).name).toBe("box");
  });

  it("is what the sheet uses as it opens", () => {
    const src = readFileSync(fileURLToPath(new URL("trip-chat.tsx", import.meta.url)), "utf8");
    expect(src).toMatch(/sheetFocusTarget\(panel\.current \?\? document\)\?\.focus\(\{ preventScroll: true \}\)/);
    expect(src).not.toMatch(/getElementById\("chat-input"\)\?\.focus/);
  });
});
