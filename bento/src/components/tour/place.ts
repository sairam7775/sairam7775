export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const PAD = 8;
const GAP = 14;
const EDGE = 12;

/** Where the tour card goes: below the target if it fits, else above it,
 *  else pinned to the bottom of the viewport over the target, so the
 *  buttons are always on screen. `cardH` is the card's measured height. */
export function placeCard(box: Box, cardH: number, width: number, vw: number, vh: number) {
  const left = Math.min(Math.max(EDGE, box.left), vw - width - EDGE);
  const belowTop = box.top + box.height + PAD + GAP;
  if (belowTop + cardH <= vh - EDGE) return { top: belowTop, left };
  const aboveTop = box.top - PAD - GAP - cardH;
  if (aboveTop >= EDGE) return { top: aboveTop, left };
  return { top: Math.max(EDGE, vh - EDGE - cardH), left };
}

export const CARD_W = 360;

/** Where the card goes and how big it may be, in the viewport as it is
 *  now (the caller measures again after a resize or a turn of the phone).
 *  The card is never taller than the viewport: past that it scrolls
 *  inside, so Skip and Next are always on screen. With no target it is
 *  centred. */
export function cardFrame(box: Box | null, cardH: number, vw: number, vh: number) {
  const width = Math.min(CARD_W, vw - EDGE * 2);
  const maxHeight = Math.max(0, vh - EDGE * 2);
  if (box) return { ...placeCard(box, cardH, width, vw, vh), width, maxHeight };
  // Centred with coordinates, not a translate: the card's pop animation
  // owns `transform` and would undo it.
  return { top: Math.max(EDGE, (vh - cardH) / 2), left: (vw - width) / 2, width, maxHeight };
}

/** The card's height with nothing cut off: what it is on screen, less the
 *  part of its words area shown, plus all of it. Measured this way, a card
 *  squeezed by the window it was in is placed for its full height in a
 *  window that has grown. */
export function naturalHeight(card: { offsetHeight: number }, words: { clientHeight: number; scrollHeight: number }) {
  return card.offsetHeight - words.clientHeight + words.scrollHeight;
}
