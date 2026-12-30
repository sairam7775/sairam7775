/** The message box's height in px: it grows with what's typed, up to a few
 *  lines (`DRAFT_MAX`), and never past a quarter of the chat's own height,
 *  so a long draft in a short window (a phone on its side) leaves the
 *  conversation room to read. Past that the box scrolls. Never less than
 *  one line (`min-h-11`). */
export const DRAFT_MAX = 160;
export const DRAFT_MIN = 44;

export function draftHeight(contentHeight: number, chatHeight: number): number {
  const room = Math.max(DRAFT_MIN, Math.floor(chatHeight / 4));
  return Math.min(contentHeight, DRAFT_MAX, room);
}
