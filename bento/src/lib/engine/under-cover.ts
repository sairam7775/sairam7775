/** A day planned under cover, for rain the traveller says is coming (Bento
 *  has no forecast and never claims rain to come). Places in the open are
 *  left out unless pinned; among the rest the score prefers a place fully
 *  under cover to one partly in the open. A pinned place, or one the
 *  traveller holds a ticket for, stays whatever its shelter. A day left
 *  well short is filled around what it holds (those stops never traded
 *  away): partly covered places first, then at most two open-air ones, and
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

/** At most this many unpinned places in the open fill a short rain day:
 *  enough that the day isn't a stub, few enough that it stays a day under
 *  cover, each named to the traveller. An assumption. */
export const MAX_OPEN_FILL = 2;

export function planDayUnderCover(input: DayInput): UnderCoverPlan {
  // A pin or a ticket keeps a place whatever the weather.
  const booked = new Set(input.bookedPlaceIds ?? []);
  const pinned = new Set((input.locked ?? []).map((l) => l.placeId));
  const kept = (id: string) => pinned.has(id) || booked.has(id);
  const byId = new Map(input.places.map((p) => [p.id, p]));
  const isOpen = (id: string) => byId.has(id) && shelterOf(byId.get(id)!) === "outdoor";
  const open = input.places.filter((p) => isOpen(p.id) && !kept(p.id));
  const coveredPlaces = input.places.filter((p) => !open.includes(p));
  const short = (p: DayPlan) => p.activeMin < p.budgetMin * SHORT_DAY_SHARE;
  const fill = { ...input.weights, shelter: FILL_WEIGHT };
  // Under cover first: the score prefers it to partly.
  let plan = planDay({ ...input, places: coveredPlaces, weights: { ...input.weights, shelter: UNDER_COVER_WEIGHT } });
  // A short day is filled around what it already holds: those stops are
  // held, untimed, for the fill only, so a fill never trades them away.
  const held = new Set<string>();
  const holding = (p: DayPlan) => {
    for (const it of p.items) if (!pinned.has(it.placeId)) held.add(it.placeId);
    return [...(input.locked ?? []), ...[...held].map((placeId) => ({ placeId }))];
  };
  if (short(plan)) {
    // Partly covered places take the rest more readily.
    const partly = planDay({ ...input, places: coveredPlaces, locked: holding(plan), weights: fill });
    if (partly.activeMin > plan.activeMin) plan = partly;
  }
  let littleUnderCover = false;
  if (open.length && short(plan)) {
    // Still well short: the best open-air places too, two at most.
    const locked = holding(plan);
    let filled = planDay({ ...input, locked, weights: fill });
    const added = filled.items.filter((it) => isOpen(it.placeId) && !kept(it.placeId) && !held.has(it.placeId));
    if (added.length > MAX_OPEN_FILL) {
      const best = new Set([...added].sort((a, b) => b.score.total - a.score.total).slice(0, MAX_OPEN_FILL).map((it) => it.placeId));
      filled = planDay({ ...input, places: input.places.filter((p) => !open.includes(p) || best.has(p.id)), locked, weights: fill });
    }
    if (filled.activeMin > plan.activeMin && filled.items.some((it) => isOpen(it.placeId) && !kept(it.placeId))) {
      plan = filled;
      littleUnderCover = true;
    }
  }
  // The stops held for the fill go back as the planner's own.
  if (held.size) plan = { ...plan, items: plan.items.map((it) => (held.has(it.placeId) ? { ...it, locked: false } : it)) };
  // Every place in the open the day doesn't hold, said once.
  const said = new Set([...plan.considered.map((r) => r.placeId), ...plan.items.map((it) => it.placeId)]);
  const leftOut: Rejected[] = open.filter((p) => !said.has(p.id)).map((p) => ({ placeId: p.id, name: p.name, stage: "filter", term: "outdoor", detail: copy.plan.leftOut.outdoors }));
  if (leftOut.length) plan = { ...plan, considered: [...plan.considered, ...leftOut] };
  const stillOutdoors: StillOutdoors[] = plan.items
    .filter((it) => isOpen(it.placeId))
    .map((it) => ({ placeId: it.placeId, name: it.name, why: booked.has(it.placeId) ? "booked" : it.locked ? "pinned" : "nothing-else" }));
  return { plan, stillOutdoors, littleUnderCover, coveredStops: plan.items.length - stillOutdoors.length };
}
