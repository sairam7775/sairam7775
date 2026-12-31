/** A day planned under cover, for rain the traveller says is coming (Bento
 *  has no forecast and never claims rain to come). Places in the open are
 *  left out unless pinned; among the rest the score prefers a place fully
 *  under cover to one partly in the open. A pinned place, or one the
 *  traveller holds a ticket for, stays whatever its shelter. Only when the
 *  day is still well short does it take the best open-air places too, and
 *  every place in the open it holds is returned, so the traveller is told,
 *  never left to find out. */
import { copy } from "@/copy";
import { planDay } from "./schedule";
import { shelterOf } from "./shelter";
import type { DayInput, DayPlan, Rejected } from "./types";

/** What a stop in the open costs on such a day (half for one partly in
 *  the open): about an interest match's worth, so a place under cover wins
 *  unless the other is much the better fit. */
export const UNDER_COVER_WEIGHT = 2;

/** The same preference, light enough that a stop partly or wholly in the
 *  open still beats an empty afternoon: used only to fill a day left well
 *  short (`SHORT_DAY_SHARE`). */
export const FILL_WEIGHT = 0.5;

/** A day under cover this much short of its time (less than half of it
 *  used) is filled with the best open-air places as well: a stub of a day is
 *  worse than one with a stop in the open said plainly. An assumption. */
export const SHORT_DAY_SHARE = 0.5;

export interface StillOutdoors {
  placeId: string;
  name: string;
  /** Why a stop in the open stays: the traveller holds a ticket for it,
   *  pinned it, or nothing under cover fills the day. */
  why: "booked" | "pinned" | "nothing-else";
}

export interface UnderCoverPlan {
  plan: DayPlan;
  /** The day's stops in the open, in its order. */
  stillOutdoors: StillOutdoors[];
  /** Too little under cover to fill the day, so it holds unpinned places in
   *  the open: the traveller is told so. */
  littleUnderCover: boolean;
  /** Stops under cover or partly, so the warning can say how many fit. */
  coveredStops: number;
}

export function planDayUnderCover(input: DayInput): UnderCoverPlan {
  // A pin or a ticket keeps a place whatever the weather.
  const booked = new Set(input.bookedPlaceIds ?? []);
  const pinned = new Set((input.locked ?? []).map((l) => l.placeId));
  const kept = (id: string) => pinned.has(id) || booked.has(id);
  const weights = { ...input.weights, shelter: UNDER_COVER_WEIGHT };
  const byId = new Map(input.places.map((p) => [p.id, p]));
  const isOpen = (id: string) => byId.has(id) && shelterOf(byId.get(id)!) === "outdoor";
  const open = input.places.filter((p) => isOpen(p.id) && !kept(p.id));
  const short = (p: DayPlan) => p.activeMin < p.budgetMin * SHORT_DAY_SHARE;
  const coveredPlaces = input.places.filter((p) => !open.includes(p));
  // Under cover first: the score prefers it to partly.
  let plan = planDay({ ...input, places: coveredPlaces, weights });
  if (short(plan)) {
    // Short: partly covered places take the rest more readily.
    const partly = planDay({ ...input, places: coveredPlaces, weights: { ...input.weights, shelter: FILL_WEIGHT } });
    if (partly.activeMin > plan.activeMin) plan = partly;
  }
  let littleUnderCover = false;
  if (open.length && short(plan)) {
    // Still well short: the best open-air places too, still preferring cover.
    const filled = planDay({ ...input, weights: { ...input.weights, shelter: FILL_WEIGHT } });
    if (filled.activeMin > plan.activeMin && filled.items.some((it) => isOpen(it.placeId) && !kept(it.placeId))) {
      plan = filled;
      littleUnderCover = true;
    }
  }
  if (!littleUnderCover) {
    const leftOut: Rejected[] = open.map((p) => ({ placeId: p.id, name: p.name, stage: "filter", term: "outdoor", detail: copy.plan.leftOut.outdoors }));
    plan = { ...plan, considered: [...plan.considered, ...leftOut] };
  }
  const stillOutdoors: StillOutdoors[] = plan.items
    .filter((it) => isOpen(it.placeId))
    .map((it) => ({ placeId: it.placeId, name: it.name, why: booked.has(it.placeId) ? "booked" : it.locked ? "pinned" : "nothing-else" }));
  return { plan, stillOutdoors, littleUnderCover, coveredStops: plan.items.length - stillOutdoors.length };
}
