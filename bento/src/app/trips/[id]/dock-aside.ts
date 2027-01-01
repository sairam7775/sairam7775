import { sheetAboveKeyboard, type ViewportReading } from "@/components/above-keyboard";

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

/** The Ask Bento Man dock steps aside while the on-screen keyboard is up:
 *  fixed to the foot of the page, it would otherwise show half cut off
 *  just above the keyboard once the page is scrolled to its end. Up means
 *  a keyboard-sized part of the page is covered (`sheetAboveKeyboard`, the
 *  sheets' own rule, so a scrollbar or a pinch zoom isn't one), or, on a
 *  touch screen, a text field has the focus (the keyboard is on its way).
 *  It comes back when the keyboard closes. Fixed, so nothing on the page
 *  moves either way. */
export function dockAside({ coarse, editing, viewport, focusInDock = false }: { coarse: boolean; editing: boolean; viewport: ViewportReading | null; focusInDock?: boolean }): boolean {
  // A focused control is never off screen: focus back on the dock (the chat
  // sheet closed with the keyboard still going down) keeps it in sight.
  if (focusInDock) return false;
  if (sheetAboveKeyboard(viewport)) return true;
  return coarse && editing;
}
