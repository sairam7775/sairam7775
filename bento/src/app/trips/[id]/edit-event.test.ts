import { describe, expect, it, vi } from "vitest";
import { onOpenTripEdit, openTripEdit } from "./edit-event";

describe("opening the trip's edit panel from elsewhere on the page", () => {
  it("reaches the panel every time it is asked", () => {
    const target = new EventTarget();
    const heard = vi.fn();
    onOpenTripEdit(heard, target);
    openTripEdit(target);
    openTripEdit(target);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it("stops listening when told to", () => {
    const target = new EventTarget();
    const heard = vi.fn();
    onOpenTripEdit(heard, target)();
    openTripEdit(target);
    expect(heard).not.toHaveBeenCalled();
  });
});

describe("focusTripEdit", () => {
  it("brings the panel into view and puts the cursor in the arrival date", async () => {
    const { focusTripEdit } = await import("./edit-event");
    const scrolled = vi.fn();
    const focused = vi.fn();
    const doc = { getElementById: (id: string) => (id === "trip-edit" ? { scrollIntoView: scrolled } : id === "startDate" ? { focus: focused } : null) };
    focusTripEdit(doc as never);
    expect(scrolled).toHaveBeenCalledTimes(1);
    expect(focused).toHaveBeenCalledWith({ preventScroll: true });
  });
});
