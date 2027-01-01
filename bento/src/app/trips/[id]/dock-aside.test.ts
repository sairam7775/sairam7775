/** The Ask Bento Man dock steps aside while the on-screen keyboard is up,
 *  so half of it never shows cut off above the keyboard, and comes back
 *  when the keyboard closes, even with the field still focused. */
import { describe, expect, it } from "vitest";
import { DOCK_RESTING, editsText, nextDock } from "./dock-aside";

const resting = { layoutHeight: 800, top: 0, height: 800, scale: 1 };
const keyboard = { layoutHeight: 800, top: 0, height: 460, scale: 1 };
const el = (tag: string, attrs: Record<string, string> = {}, editable = false) =>
  ({ tagName: tag.toUpperCase(), getAttribute: (k: string) => attrs[k] ?? null, isContentEditable: editable, readOnly: attrs.readonly != null, disabled: false }) as unknown as Element;

describe("nextDock: whether the dock steps aside, reading by reading", () => {
  type Reading = Parameters<typeof nextDock>[1];
  const run = (readings: Partial<Reading>[]) => {
    let state = DOCK_RESTING;
    return readings.map((r) => (state = nextDock(state, { coarse: true, field: null, viewport: resting, ...r })).aside);
  };

  it("steps aside while a keyboard covers the foot of the screen, whatever has the focus", () => {
    expect(run([{ coarse: false, viewport: keyboard }])).toEqual([true]);
  });

  it("focus, keyboard up, keyboard closed with the field still focused (Android's Back), typing again", () => {
    expect(run([
      { field: "name" }, // tapped: aside at once, before the keyboard has risen (no flicker)
      { field: "name", viewport: keyboard }, // the keyboard reports itself
      { field: "name" }, // closed by Back: the field keeps the focus, the dock comes back
      { field: "name", viewport: keyboard }, // tapped again to type: aside again
    ])).toEqual([true, true, false, true]);
  });

  it("moving to the next field keeps it aside, and that field starts its own wait for the keyboard", () => {
    expect(run([
      { field: "name", viewport: keyboard },
      { field: "provider", viewport: keyboard },
      { field: "provider" }, // keyboard closed on the second field
      { field: "notes" }, // a new field tapped: aside while its keyboard rises
    ])).toEqual([true, true, false, true]);
  });

  it("judges the keyboard by how much shorter the visible part is, not where it sits: scrolled to the page's end, the visible part slides down over it", () => {
    const slid = { layoutHeight: 800, top: 340, height: 460, scale: 1 };
    expect(run([
      { field: "name", viewport: slid }, // the first reading already slid: aside
      { field: "name", viewport: { ...slid, height: 420, top: 380 } }, // a suggestion strip resizes it: still aside
      { field: "name" }, // closed with the field still focused: back
      { field: "name", viewport: slid }, // typing again at the page's end: aside
    ])).toEqual([true, true, false, true]);
    // A pinch zoom shrinks the visible part too, but covers nothing.
    expect(run([{ field: "name", viewport: keyboard }, { field: "name", viewport: { ...slid, scale: 1.7 } }])).toEqual([true, false]);
  });

  it("keeps the focus rule on a browser that never reports the keyboard", () => {
    expect(run([{ field: "name" }, { field: "name" }, { field: "name" }])).toEqual([true, true, true]);
  });

  it("comes back once the field is left, and stays in sight with the focus in the dock itself", () => {
    expect(run([{ field: "name", viewport: keyboard }, {}])).toEqual([true, false]);
    expect(run([{ field: "name", viewport: keyboard }, { focusInDock: true, viewport: keyboard }])).toEqual([true, false]);
  });

  it("stays with no keyboard: a desktop typing, a scrollbar's sliver, a pinch zoom, nothing focused", () => {
    expect(run([{ coarse: false, field: "name" }])).toEqual([false]);
    expect(run([{ viewport: { ...resting, height: 783 } }])).toEqual([false]);
    expect(run([{ viewport: { ...resting, height: 400, scale: 2 } }])).toEqual([false]);
    expect(run([{ viewport: null }])).toEqual([false]);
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
