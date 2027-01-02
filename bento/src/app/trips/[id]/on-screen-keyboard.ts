/** A phone or tablet: its main pointer is a finger, and typing happens on a
 *  keyboard drawn over the lower half of the screen. */
export const ON_SCREEN_KEYBOARD = "(pointer: coarse)";

export function typedOnScreen(matches: (query: string) => boolean = (q) => window.matchMedia(q).matches): boolean {
  return matches(ON_SCREEN_KEYBOARD);
}

/** Once a message is sent: on a touch screen the box lets go of the focus,
 *  so the keyboard goes down while the reply and its proposal arrive; with
 *  a real keyboard it stays, ready for the next question. */
export function letGoAfterSend(box: Pick<HTMLElement, "blur"> | null, onScreen: boolean): void {
  if (onScreen) box?.blur();
}
