import { KEYBOARD_MIN_PX, type ViewportReading } from "@/components/above-keyboard";

/** Fields whose typing happens on the on-screen keyboard. Dates, times and
 *  the like open a picker instead, and ticks and buttons type nothing. */
const TEXT_INPUTS = new Set(["", "text", "search", "email", "url", "tel", "password", "number"]);

/** Whether focus is on something the on-screen keyboard types into. */
export function editsText(el: Element | null): boolean {
  if (!el) return false;
  const field = el as HTMLInputElement;
  if (field.readOnly || field.disabled) return false;
  if (el.tagName === "TEXTAREA") return true;
  if (el.tagName === "INPUT") return TEXT_INPUTS.has((el.getAttribute("type") ?? "").toLowerCase());
  return Boolean((el as HTMLElement).isContentEditable);
}

/** A keyboard is up: the visible part of the page is a keyboard's height
 *  shorter than the page's window, at normal zoom. Not how much of the
 *  page's foot is hidden (the sheets' `sheetAboveKeyboard`): scrolled to the
 *  page's end, the visible part slides down over the foot and that reads
 *  nothing while the keyboard is still up. */
export function keyboardUp(v: ViewportReading | null): boolean {
  return Boolean(v) && Math.abs(v!.scale - 1) <= 0.01 && v!.layoutHeight - v!.height >= KEYBOARD_MIN_PX;
}

/** What the dock knows between readings: whether it is aside, the field
 *  that had the focus at the last reading, and whether a keyboard has been
 *  seen covering the page since that field took the focus. */
export type DockState = { aside: boolean; field: unknown; keyboardSeen: boolean };
export const DOCK_RESTING: DockState = { aside: false, field: null, keyboardSeen: false };

/** The Ask Bento Man dock steps aside while the on-screen keyboard is up:
 *  fixed to the foot of the page, it would otherwise show half cut off just
 *  above the keyboard once the page is scrolled to its end. Fixed, so
 *  nothing on the page moves either way.
 *  - A keyboard up (`keyboardUp`: a scrollbar or a pinch zoom isn't one,
 *    and the visible part sliding down at the page's end doesn't hide one):
 *    aside.
 *  - A text field just focused on a touch screen (`field`, the focused
 *    element that raises a keyboard): aside at once, while its keyboard
 *    rises, so the dock never flickers up half above it.
 *  - That field still focused, but the page uncovered again after its
 *    keyboard was seen (Android's Back closes the keyboard and leaves the
 *    focus): back. Typing again reopens the keyboard, which covers the page:
 *    aside again. A browser that never reports the keyboard keeps the focus
 *    rule.
 *  - The focus in the dock itself (back from the chat sheet, the keyboard
 *    still going down): in sight, since a focused control is never off
 *    screen. */
export function nextDock(prev: DockState, { coarse, field, focusInDock = false, viewport }: { coarse: boolean; field: unknown; focusInDock?: boolean; viewport: ViewportReading | null }): DockState {
  const covered = keyboardUp(viewport);
  const sameField = field !== null && field === prev.field;
  const keyboardSeen = field !== null && ((sameField && prev.keyboardSeen) || covered);
  if (focusInDock) return { aside: false, field, keyboardSeen };
  if (covered) return { aside: true, field, keyboardSeen };
  return { aside: coarse && field !== null && !keyboardSeen, field, keyboardSeen };
}
