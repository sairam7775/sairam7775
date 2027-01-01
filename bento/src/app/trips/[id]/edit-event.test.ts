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
