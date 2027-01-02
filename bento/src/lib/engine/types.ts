/** The planning engine's contract. Pure data in, pure data out — no
 *  framework, no network, no model (§04). */
import type { ClosedRide, TimedRide } from "./timed-rides";
import type { BookingRequirement, BudgetBand, CoverageTier, InterestTag, TravelPace, VerificationStatus } from "@/lib/types";
import type { Ride } from "@/lib/transit/types";
import type { Shelter } from "./shelter";

/** A part of a place shut on these dates, "YYYY-MM-DD"; `part` is a short
 *  name from the place's data ("Ninomaru Palace"). */
export interface PartClosure {
  part: string;
  dates: string[];
}

/** A place as the engine sees it: the places_public row plus its city's tier. */
export interface PlaceInput {
  id: string;
  cityId: string;
  name: string;
  /** Japanese display name from places_public, when the curator has one. */
  nameJa?: string | null;
  /** Drives redundancy: the fourth shrine of a day scores lower than the first. */
  category: string;
  interestTags: InterestTag[];
  energy: number | null;
  crowdLevel: number | null;
  discovery: number | null;
  signature: number;
  physicalDemand: number | null;
  durationTasteMin: number | null;
  durationTypicalMin: number | null;
  durationFullMin: number | null;
  /** "before 08:00", "after 17:30" */
  bestWindow: string[];
  skipIf: string[];
  worthItIf: string[];
  costJpy: number | null;
  bookingReq: BookingRequirement;
  bookingLeadDays: number | null;
  /** "HH:MM"; null = always open */
  opensAt: string | null;
  closesAt: string | null;
  /** The hours change with the season and opensAt/closesAt are the shortest
   *  of the year, so travellers are told to check, never promised them. */
  hoursVary?: boolean;
  /** Only worth visiting in the evening (`places.evening_only`, 0033): never
   *  planned before its evening window. */
  eveningOnly?: boolean;
  /** 0 = Sunday */
  closedWeekdays: number[];
  /** Weekdays when many of its shops close but the place itself is open
   *  (`places.many_closed_weekdays`, 0035; 0 = Sunday): the planner doesn't
   *  choose it then, and a pin stays with a warning. */
  manyClosedWeekdays?: number[];
  /** "YYYY-MM-DD" */
  closedDates: string[];
  /** Hours on one-off dates (`places.dated_hours`, 0046): on `date` they
   *  replace opensAt/closesAt. Read through `hoursOn`, never directly. */
  datedHours?: { date: string; opens: string; closes: string }[];
  /** Set by `hoursOn` when opensAt/closesAt are this date's own hours, so a
   *  reader can say they apply to that day. */
  hoursOnDate?: string;
  /** Closed on these dates every year: "MM-DD..MM-DD" (wrapping the year,
   *  "12-28..01-01") or "MM-DD". See closures.ts. */
  closedYearly?: string[];
  /** Named parts of the place shut on given dates while the place is open
   *  (`places.part_closures`, 0055): a palace inside a castle's grounds, a
   *  museum's collection while its exhibition runs. Never a reason to leave
   *  the place out: only the traveller's warnings read it (`partsShutOn`),
   *  and only their readers set it, so Bento Man's places never carry it. */
  partClosures?: PartClosure[];
  conflictsWith: string[];
  pairsWith: string[];
  verificationStatus: VerificationStatus;
  coverageTier: CoverageTier;
  nearestStation: string | null;
  stationWalkMin: number | null;
  /** Where the place is (places_public.coords). Lets a day walk straight
   *  between two places close together instead of via their stations.
   *  Absent or null: the stations only, as before. */
  lat?: number | null;
  lon?: number | null;
  /** "koyo", "sakura" — when a place is at its best. Optional. */
  seasons?: string[];
  /** The place's own shelter level (`places.shelter`), set only where its
   *  category's default is wrong. Read through `shelterOf`, never directly. */
  shelter?: Shelter;
  crowdNote?: string | null;
  localTip?: string | null;
}

/** The traveller for one city: preferences plus that city's budget band. */
export interface TravellerInput {
  pace: TravelPace;
  interestTags: InterestTag[];
  energy: number;
  crowdTolerance: number;
  discovery: number;
  /** Hard filter. "No beaches" means never. */
  excludes: string[];
  mobility: string[];
  budgetBand: BudgetBand | null;
}

export interface TravelLeg {
  mode: "rail" | "walk" | "ferry" | "bus" | "flight" | "estimate";
  minutes: number;
  fareJpy: number;
  fareKind: "exact" | "estimate";
  /** Rides on this leg with no fare Bento can price; not in fareJpy. */
  unpricedRides?: number;
  /** Each ride, with its operator and fare run, for the rail-pass check.
   *  Empty for a walk; absent when Bento doesn't know the rides (an
   *  estimate, or a leg saved before rides were kept). */
  rides?: Ride[];
  /** Rides on this hop that run at set times (`timed-rides.ts`), when any. */
  timed?: TimedRide[];
  /** One line a traveller can follow. */
  detail: string;
  lines: string[];
}

/** Door to door between two places, or null when the graph cannot say. */
export type TravelFn = (a: PlaceInput, b: PlaceInput) => TravelLeg | null;

/** Something the traveller pinned. Survives re-planning (§08). */
export interface LockedItem {
  placeId: string;
  /** What to call it when this day's city doesn't have it. */
  name?: string;
  /** Minutes since midnight, when the traveller fixed a time. */
  startMin?: number | null;
}

/** Scoring weights are configuration, not constants (§17 O3). */
export interface Weights {
  interestMatch: number;
  signature: number;
  confidence: number;
  seasonFit: number;
  discoveryFit: number;
  redundancy: number;
  crowd: number;
  energy: number;
  skipIf: number;
  budgetStrain: number;
  paceStrain: number;
  /** Score points a half hour of extra travel costs at the growth step. */
  travelPerHalfHour: number;
  /** Points a stop in the open costs (a stop partly in the open, half):
   *  0, so no term at all, except on a day planned under cover. */
  shelter: number;
}

/** A date's travel around its sightseeing (`travelDayMoves`): a travel
 *  day's move from one stay to the next, or a day trip's trains there and
 *  back. */
export interface TravelMove {
  /** Where the traveller slept the night before. */
  fromCityId: string;
  /** The day's first train, hub to hub; null when Bento has no train
   *  between the two. */
  trainMin: number | null;
  /** All of the date's travel: the allowance plus the trains, or a
   *  cautious guess. It comes out of the day. */
  minutes: number;
  /** Of `minutes`, the part before the day's sightseeing, when not all of
   *  it (a day trip's train there, a day on the way's ride there, a day
   *  where they slept with the move after it). Absent: all of it first. */
  beforeMin?: number;
  /** A day trip there and back from where they sleep: no move that date. */
  dayTrip?: true;
  /** The earliest they can be there at all, when the first bus or train in
   *  is late (`FIRST_ARRIVAL_MIN`): minutes after midnight. */
  notBeforeMin?: number;
  /** When the last bus or train out leaves the hub, for a traveller who
   *  leaves the day's city that day (`LAST_DEPARTURE_MIN`). */
  leaveByMin?: number;
  /** The rides before the day that can't be taken at any hour (a flight once
   *  a day, an island's last boat), and those after it, counted from setting
   *  out (`timed-rides.ts`). Absent when there are none. */
  timed?: TimedRide[];
  timedAfter?: TimedRide[];
  /** A ride before the day, or after it, that is shut for the season on this
   *  date (`NOT_RUNNING`): the journey can't be made. */
  closed?: ClosedRide;
  closedAfter?: ClosedRide;
  /** A train in it is Bento's cautious guess (`UNKNOWN_TRAIN_MIN`), the
   *  first or a later one: the plan warns and the card gives no figure. */
  guessed?: true;
}

/** The trip's booked arrival on a date (`arrivalBooking`, vault): a flight
 *  from outside the trip's cities landing that day, or a booked ride into
 *  the first city. Plain data: no title, reference or provider. */
export interface BookedArrival {
  kind: "flight" | "ride";
  /** When it gets in, minutes after midnight, wall time there; null when
   *  the booking gives no time (`ends_time_known`, 0018). */
  atMin: number | null;
  /** A flight landing in another of Bento's cities than the first stay's:
   *  the train on from there (`cityTrainMinutes`), counted after the
   *  airport's allowance. */
  onward?: { fromName: string; toName: string; min: number };
}

export interface DayInput {
  /** "YYYY-MM-DD" */
  date: string;
  cityId: string;
  places: PlaceInput[];
  traveller: TravellerInput;
  travel: TravelFn;
  locked?: LockedItem[];
  /** Places the traveller already holds a ticket for. */
  bookedPlaceIds?: string[];
  /** Places already planned on other days of the trip. */
  usedPlaceIds?: string[];
  /** Minutes since midnight, the clock time the day starts. Default: 07:00
   *  for a crowd-avoider, else 09:00, plus the move on a travel day. */
  dayStartMin?: number;
  /** The traveller named `dayStartMin` ("start at 10:00"), so the day can't
   *  start earlier. A start kept from the day as it was isn't named. */
  startNamed?: boolean;
  /** A travel day: the move here from the last stay. The day has that much
   *  less time and, unless `dayStartMin` is given, starts that much later. */
  move?: TravelMove;
  /** A booked arrival that date (`booked-arrival.ts`): the day starts no
   *  sooner than it gets in plus the time to reach the city, and has that
   *  much less time. A start the traveller named stands; one kept from the
   *  saved day is lifted to it. With no time, nothing is assumed: the day
   *  starts as it would and says it needs the time. */
  arrival?: BookedArrival;
  weights?: Partial<Weights>;
  maxItems?: number;
  /** Days still to plan in this city, this one included. A day then takes
   *  no more than its share of the places left, so a long stay's last days
   *  aren't empty. Default 1: the day may use them all. */
  cityDaysLeft?: number;
  /** The trip's only day in this city, slept there or not: it then has the
   *  city's main sight, as a day trip does. */
  onlyDay?: boolean;
  /** With `onlyDay`, the only sights it may hold the day to: those already on
   *  a saved day being re-planned, so one taken out isn't brought back. */
  keepSights?: string[];
  /** In a longer stay, its top sights when this day is the last chance to see
   *  one (`sightsToHold`): the day is then held to them as an only day is. */
  holdSights?: string[];
}

export interface ScoreTerm {
  term: string;
  /** 0–1 input to the term. */
  value: number;
  weight: number;
  /** Signed: what it added to the total. */
  contribution: number;
  /** The clause this term earns in the shown reason, if any. */
  clause?: string;
}

export interface ScoreBreakdown {
  total: number;
  terms: ScoreTerm[];
}

export interface Alternative {
  placeId: string;
  name: string;
  score: number;
  whyNot: string;
}

export interface PlannedItem {
  placeId: string;
  name: string;
  category: string;
  startMin: number;
  endMin: number;
  durationMin: number;
  locked: boolean;
  score: ScoreBreakdown;
  /** True by construction: assembled from the terms that moved the score. */
  reason: string;
  reasonTerms: string[];
  /** How to get here from the previous stop. */
  arriveBy: TravelLeg | null;
  /** Next-best places for this slot, so "swap this" has something to offer. */
  alternatives: Alternative[];
  costJpy: number;
}

export type RejectStage = "filter" | "conflict" | "grow" | "validate";

/** Considered and left out — with the term that killed it. Showing why
 *  Arashiyama was left out is more convincing than any included stop. */
export interface Rejected {
  placeId: string;
  name: string;
  stage: RejectStage;
  term: string;
  detail: string;
}

export interface Meal {
  kind: "lunch";
  startMin: number;
  endMin: number;
}

export interface DayPlan {
  date: string;
  cityId: string;
  items: PlannedItem[];
  meals: Meal[];
  startMin: number;
  endMin: number;
  /** When the day can start, before its first stop's own time. */
  dayStartMin: number;
  /** When a chosen daytime stop must have ended. */
  dayEndMin: number;
  budgetMin: number;
  /** Time at places plus time moving. */
  activeMin: number;
  slackMin: number;
  placesJpy: number;
  faresJpy: number;
  costJpy: number;
  fareKind: "exact" | "estimate";
  considered: Rejected[];
  warnings: string[];
  /** The booked arrival's line among `warnings`, when the day has one
   *  (`DayInput.arrival`), so a tool result can ask for it to be said. */
  arrivalLine?: string;
}
