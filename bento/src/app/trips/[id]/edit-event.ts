/** Opens the trip's edit panel (dates, name, party) from a button elsewhere
 *  on the page: the next-step card's Add dates. Like `ask-event.ts`, it
 *  works on every click, where a link to the same address would do nothing
 *  the second time. */
export const EDIT_EVENT = "bento:edit-trip";

export function openTripEdit(target: EventTarget = window): void {
  target.dispatchEvent(new Event(EDIT_EVENT));
}

/** Listen for it; returns the function that stops listening. */
export function onOpenTripEdit(handler: () => void, target: EventTarget = window): () => void {
  const listener = () => handler();
  target.addEventListener(EDIT_EVENT, listener);
  return () => target.removeEventListener(EDIT_EVENT, listener);
}

/** After opening the panel: bring it into view and put the cursor in the
 *  arrival date (`DateRangeInputs`' first field). */
export function focusTripEdit(doc: Pick<Document, "getElementById"> = document): void {
  doc.getElementById("trip-edit")?.scrollIntoView({ block: "center" });
  doc.getElementById("startDate")?.focus({ preventScroll: true });
}
