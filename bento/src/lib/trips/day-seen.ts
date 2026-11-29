import { createHash } from "node:crypto";
import { dayBase, type ExistingItem } from "@/lib/bento-man/diff";

/** What a stop edit (reorder, up, down, pin, remove) says it was made on:
 *  a sha256 of the day as the page showed it (its city and its `dayBase`).
 *  The page sends the hash with each edit and the action refuses one whose
 *  day isn't that any more, so a stale page can't write over a change made
 *  elsewhere. Never the base itself: that stays on the server. */
export function daySeen(day: { cityId: string | null; items: ExistingItem[] } | null | undefined): string {
  const seen = day ? { cityId: day.cityId, base: dayBase(day.items) } : null;
  return createHash("sha256").update(JSON.stringify(seen)).digest("hex");
}
