/** A day planned under cover, for rain the traveller says is coming (Bento
 *  has no forecast and never claims rain to come). Places in the open are
 *  left out unless pinned; among the rest the score prefers a place fully
 *  under cover to one partly in the open. Only when nothing under cover
 *  fits does the day take places in the open again, and every place in the
 *  open it holds is returned, so the traveller is told, never left to find
 *  out. */
import { copy } from "@/copy";
import { planDay } from "./schedule";
import { shelterOf } from "./shelter";
import type { DayInput, DayPlan, Rejected } from "./types";

/** What a stop in the open costs on such a day (half for one partly in
 *  the open): about an interest match's worth, so a place under cover wins
 *  unless the other is much the better fit. */
export const UNDER_COVER_WEIGHT = 2;

export interface StillOutdoors {
  placeId: string;
  name: string;
  /** Pinned by the traveller, so kept whatever the weather. */
  pinned: boolean;
}

export interface UnderCoverPlan {
  plan: DayPlan;
  /** The day's stops in the open, in its order: pinned ones, or every
   *  stop when nothing under cover fitted. */
  stillOutdoors: StillOutdoors[];
}

export function planDayUnderCover(input: DayInput): UnderCoverPlan {
  const pinned = new Set((input.locked ?? []).map((l) => l.placeId));
  const weights = { ...input.weights, shelter: UNDER_COVER_WEIGHT };
  const open = input.places.filter((p) => shelterOf(p) === "outdoor" && !pinned.has(p.id));
  const covered = input.places.filter((p) => !open.includes(p));
  let plan = planDay({ ...input, places: covered, weights });
  if (plan.items.some((it) => !it.locked)) {
    const leftOut: Rejected[] = open.map((p) => ({ placeId: p.id, name: p.name, stage: "filter", term: "outdoor", detail: copy.plan.leftOut.outdoors }));
    plan = { ...plan, considered: [...plan.considered, ...leftOut] };
  } else if (open.length) {
    // Nothing under cover fits the day: plan it as usual, still preferring
    // cover, and say which stops are in the open.
    plan = planDay({ ...input, weights });
  }
  const byId = new Map(input.places.map((p) => [p.id, p]));
  const stillOutdoors = plan.items
    .filter((it) => byId.has(it.placeId) && shelterOf(byId.get(it.placeId)!) === "outdoor")
    .map((it) => ({ placeId: it.placeId, name: it.name, pinned: it.locked }));
  return { plan, stillOutdoors };
}
