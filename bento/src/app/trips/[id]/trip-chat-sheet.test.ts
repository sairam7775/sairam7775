/** The phone's chat sheet follows the page's buttons: a question or "See the
 *  suggestion" opens it (on a phone only), and "Add dates" from inside it
 *  closes it, so the dates panel underneath can be seen. */
import { describe, expect, it, vi } from "vitest";
import { askBentoMan, openBentoMan } from "./ask-event";
import { openTripEdit } from "./edit-event";

vi.mock("@/components/above-keyboard", () => ({ useSheetAboveKeyboard: () => null }));
const { sheetFollowsPage } = await import("./trip-chat");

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
