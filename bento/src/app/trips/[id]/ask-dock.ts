/** Below `lg`, "Ask Bento Man" rests in a dock along the foot of the
 *  screen: opaque and edge to edge, so the page ends above it like the
 *  screen's own edge, and nothing shows beside the button, half under it,
 *  for a finger to miss. The plan and Bookings keep this much room under
 *  their last lines (the dock, the safe area and a gap); `globals.css`
 *  scrolls a focused field clear of it (`scroll-padding-bottom`). */
export const ROOM_FOR_ASK_DOCK = "pb-[calc(env(safe-area-inset-bottom)+6rem)] lg:pb-6";

