/** The pressed button has gone with its step or its answer: focus fell to
 *  the page. Only then does the chat move it, so a keyboard or screen
 *  reader user carries on from what came next. */
export function focusLost(doc: Pick<Document, "activeElement" | "body">): boolean {
  return !doc.activeElement || doc.activeElement === doc.body;
}

/** Whether a new step of the chat is said in its live region: not when the
 *  focus has just moved onto it, since the focus reads it, and once is
 *  enough. */
export function sayStepAloud(step: Pick<Element, "contains"> | null, active: Element | null): boolean {
  return !step || !step.contains(active);
}
