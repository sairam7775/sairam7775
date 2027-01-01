/** The Ask Bento Man dock steps aside while the on-screen keyboard is up,
 *  so half of it never shows cut off above the keyboard, and comes back
 *  when the keyboard closes. */
import { describe, expect, it } from "vitest";
import { dockAside, editsText } from "./dock-aside";

const resting = { layoutHeight: 800, top: 0, height: 800, scale: 1 };
const keyboard = { layoutHeight: 800, top: 0, height: 460, scale: 1 };
const el = (tag: string, attrs: Record<string, string> = {}, editable = false) =>
  ({ tagName: tag.toUpperCase(), getAttribute: (k: string) => attrs[k] ?? null, isContentEditable: editable, readOnly: attrs.readonly != null, disabled: false }) as unknown as Element;

describe("dockAside", () => {
  it("steps aside while a keyboard covers the foot of the screen", () => {
    expect(dockAside({ coarse: false, editing: false, viewport: keyboard })).toBe(true);
  });

  it("steps aside on a touch screen as soon as a text field is being edited, before the keyboard has finished rising", () => {
    expect(dockAside({ coarse: true, editing: true, viewport: resting })).toBe(true);
  });

  it("stays in sight when the focus is in the dock itself (back from the chat sheet, the keyboard still closing): a focused control is never off screen", () => {
    expect(dockAside({ coarse: true, editing: false, viewport: keyboard, focusInDock: true })).toBe(false);
  });

  it("stays with no keyboard: a desktop typing, a scrollbar's sliver, a pinch zoom, nothing focused", () => {
    expect(dockAside({ coarse: false, editing: true, viewport: resting })).toBe(false);
    expect(dockAside({ coarse: true, editing: false, viewport: { ...resting, height: 783 } })).toBe(false);
    expect(dockAside({ coarse: true, editing: false, viewport: { ...resting, height: 400, scale: 2 } })).toBe(false);
    expect(dockAside({ coarse: true, editing: false, viewport: null })).toBe(false);
  });
});

describe("editsText: what raises a keyboard", () => {
  it("text fields, text areas and editable text", () => {
    for (const e of [el("input"), el("input", { type: "text" }), el("input", { type: "email" }), el("input", { type: "number" }), el("input", { type: "search" }), el("textarea"), el("div", {}, true)]) expect(editsText(e)).toBe(true);
  });

  it("not buttons, ticks, pickers, read-only fields or nothing at all", () => {
    for (const e of [el("button"), el("input", { type: "checkbox" }), el("input", { type: "radio" }), el("input", { type: "date" }), el("input", { type: "time" }), el("select"), el("textarea", { readonly: "" }), el("a"), null]) expect(editsText(e)).toBe(false);
  });
});
