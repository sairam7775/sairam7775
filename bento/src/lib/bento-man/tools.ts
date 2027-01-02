/** Bento Man's tools — the only way the model touches the trip.
 *
 *  Each tool is a thin call into the engine or the store. The model picks
 *  the tool and narrates the result; the numbers in the result are the
 *  engine's. Anything that changes the plan produces a Proposal on the
 *  turn's context, which the traveller accepts or rejects (§08). Nothing
 *  here writes an itinerary. */
import type { ModelTool } from "./provider";
import { z } from "zod";
import { planDay, usualDayStart } from "@/lib/engine/schedule";
import { staleDayDates } from "./shift";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes, dayShare, toFive, travelDayMoves, travelDayStart } from "@/lib/engine/travel-day";
import { costBandWords } from "@/lib/engine/cost-band";
import { yearlyRangeWords } from "@/lib/engine/closures";
import { allocateDates, assessRoute, hubFor, suggestRoute, type CityFacts, type RouteAssessment } from "@/lib/engine/route";
import { planStay, sightsToHold, topSights } from "@/lib/engine/stay-sight";
import type { DayInput, DayPlan, LockedItem, PlaceInput, TravellerInput } from "@/lib/engine/types";
import { placeRoute, route, type Graph } from "@/lib/transit/graph";
import { readyMadeStops, readyMadeToPlan } from "@/lib/trips/ready-made/to-plan";
import { readyMadeForNights, shorterNote } from "@/lib/trips/ready-made/suggest";
import { closedMustSees } from "@/lib/trips/ready-made/closed";
import { describeRoute } from "@/lib/transit/describe";
import { INTEREST_TAGS, type BudgetBand, type CoverageTier } from "@/lib/types";
import { clock, computeDayDiff, timedBy, datesDiff, mergeProposals, routeDiffFrom, type DatesDiff, type DayDiff, type Proposal, type RouteCity } from "./diff";
import { byRouteOrder, nightsBetween, OutcomeUnknownError, PlanChangedError, shiftDate, type ItemRow, type Prefs, type TripMeta, type TripState, type TripStore } from "./store";
import { CUSTOM_STOP_PREFIX, customStopKey, isCustomStop } from "./custom-stop";
import { aroundCustomStops, customStopsForPlan } from "./custom-plan";
import { restoreCustomStops } from "./custom-restore";
import { bookedPlaceIds, type TicketLike } from "@/lib/vault/match";
import { firstDayArrivals } from "@/lib/vault/arrival-booking";
import { checkPasses } from "@/lib/engine/passes";
import { leavesFrom } from "@/lib/engine/walk-ends";
import { bookedArrivalMin } from "@/lib/engine/booked-arrival";
import { shelterOf, type Shelter } from "@/lib/engine/shelter";
import { planDayUnderCover } from "@/lib/engine/under-cover";
import { tripRides } from "@/lib/trips/trip-rides";
import { moneyFigures, passesView } from "@/lib/trips/passes-view";
import { datesBetween } from "@/lib/trips/review";
import { copy } from "@/copy";
import { loadTogether } from "@/lib/load-together";
import { coverageWords } from "./context";

export interface ToolContext {
  store: TripStore;
  /** "YYYY-MM-DD" */
  today: string;
  /** Accumulates across the turn; persisted on the assistant message. */
  proposal: Proposal | null;
  /** Set when propose_route refused an overpacked route this turn. The
   *  traveller hasn't answered the refusal yet, so "they insist" can't be
   *  true until the next turn. (assess_route doesn't set it: the turn they
   *  insist on, the model assesses again before proposing.) */
  refusedOverpacked?: boolean;
}

export interface ToolOutcome {
  result: string;
  isError?: boolean;
}

const TAG_IDS = INTEREST_TAGS.map((t) => t.id) as [string, ...string[]];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^\d{2}:\d{2}$/;
const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// ---------------------------------------------------------------- schemas

const SetPreferences = z.object({
  pace: z.enum(["relaxed", "standard", "packed"]).optional(),
  interest_tags: z.array(z.enum(TAG_IDS)).optional(),
  energy: z.number().min(0).max(1).optional(),
  crowd_tolerance: z.number().min(0).max(1).optional(),
  discovery: z.number().min(0).max(1).optional(),
  excludes: z.array(z.string()).optional(),
  mobility: z.array(z.string()).optional(),
  dietary: z.array(z.string()).optional(),
  display_currency: z.string().length(3).optional(),
});

const SetTripDates = z.object({
  start_date: z.string().regex(ISO_DATE).optional(),
  end_date: z.string().regex(ISO_DATE).optional(),
  party_size: z.number().int().min(1).max(20).optional(),
  title: z.string().max(120).optional(),
});

/** A city appears once in a route. Landing and leaving from the same city
 *  is a real pattern, but trip_cities is keyed by (trip, city); express it
 *  as one stay with more nights or as a day trip. */
const uniqueCities = (cs: { city_id: string }[]) => new Set(cs.map((c) => c.city_id)).size === cs.length;
const DUP_MSG = "a city can appear only once in a route — fold a return visit into one stay, or make it a day trip";

const RouteCities = z.array(z.object({ city_id: z.string(), nights: z.number().int().min(0).max(30) })).min(1).max(8).refine(uniqueCities, DUP_MSG);

const AssessRoute = z.object({ cities: RouteCities });

const ProposeRoute = z.object({
  cities: z
    .array(
      z.object({
        city_id: z.string(),
        nights: z.number().int().min(0).max(30),
        reason: z.string().max(240),
        budget_band: z.enum(["budget", "mid", "comfortable"]).optional(),
      }),
    )
    .min(1)
    .max(8)
    .refine(uniqueCities, DUP_MSG),
  traveller_insists: z.boolean().optional(),
});

const SuggestRoute = z.object({ nights: z.number().int().min(1).max(30).optional() });

const PlanDays = z.object({
  dates: z.array(z.object({ date: z.string().regex(ISO_DATE), city_id: z.string().optional() })).max(14).optional(),
});

const ReplanDay = z.object({
  date: z.string().regex(ISO_DATE),
  ops: z
    .array(
      z.object({
        op: z.enum(["pin", "unpin", "remove", "add", "avoid_category", "start_at", "under_cover", "under_cover_off"]),
        place_id: z.string().optional(),
        time: z.string().regex(HHMM).optional(),
        category: z.string().optional(),
      }),
    )
    .min(1)
    .max(10),
});

const GetPlace = z.object({ query: z.string().min(1).max(80), city_id: z.string().optional() });

const RouteBetween = z.object({ from: z.string().min(1), to: z.string().min(1) });

const CheckRailPasses = z.object({}).strict();

// ------------------------------------------------------------ definitions

/** Order is stable on purpose: the tool list is part of the cached prefix. */
export const TOOLS: ModelTool[] = [
  {
    name: "set_preferences",
    description:
      "Save what the traveller has told you about how they like to travel. Call once you have a few answers; every field is optional and later calls merge. energy: 0 sit and look, 1 all-day effort. crowd_tolerance: 0 will get up at 6am to avoid crowds, 1 crowds don't matter. discovery: 0 the famous things, 1 what visitors miss. excludes are hard filters — 'beaches', 'hiking', a category or tag the traveller never wants. mobility: e.g. 'limited_mobility', 'stroller'.",
    input_schema: {
      type: "object",
      properties: {
        pace: { type: "string", enum: ["relaxed", "standard", "packed"] },
        interest_tags: { type: "array", items: { type: "string", enum: TAG_IDS } },
        energy: { type: "number", minimum: 0, maximum: 1 },
        crowd_tolerance: { type: "number", minimum: 0, maximum: 1 },
        discovery: { type: "number", minimum: 0, maximum: 1 },
        excludes: { type: "array", items: { type: "string" } },
        mobility: { type: "array", items: { type: "string" } },
        dietary: { type: "array", items: { type: "string" } },
        display_currency: { type: "string", description: "ISO 4217, e.g. GBP" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "set_trip_dates",
    description:
      "Set the trip's dates, party size or title. Dates are YYYY-MM-DD. Nights are derived from the dates. Filling in dates the trip doesn't have yet, a title or a party size applies at once. Moving dates the trip already has creates a proposal the traveller accepts or rejects, unless the trip state says date changes apply without asking; anything else proposed in the same turn is planned on the new dates.",
    input_schema: {
      type: "object",
      properties: {
        start_date: { type: "string" },
        end_date: { type: "string" },
        party_size: { type: "integer", minimum: 1, maximum: 20 },
        title: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "assess_route",
    description:
      "Check a list of cities with nights each, in travel order. Returns how well Bento knows each city, the train time between them, the share of the trip spent moving, and a verdict: fine, tight or overpacked, with the arithmetic to show the traveller. Call this before proposing or endorsing any route. Does not change anything.",
    input_schema: {
      type: "object",
      properties: {
        cities: {
          type: "array",
          items: {
            type: "object",
            properties: { city_id: { type: "string" }, nights: { type: "integer", minimum: 0 } },
            required: ["city_id", "nights"],
            additionalProperties: false,
          },
        },
      },
      required: ["cities"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_route",
    description:
      "Propose the trip's cities and nights, in travel order, with a one-line reason each. Creates a proposal the traveller accepts or rejects in the interface — it is not applied by this call. A city with 0 nights is a day trip or an en-route stop. Assess first; if the verdict is overpacked, tell the traveller and propose the cut instead. An overpacked route is refused unless traveller_insists is true: set it only when you showed the traveller the arithmetic in an earlier reply and they answered that they want this route anyway. After a refusal, it stays refused for the rest of that reply.",
    input_schema: {
      type: "object",
      properties: {
        cities: {
          type: "array",
          items: {
            type: "object",
            properties: {
              city_id: { type: "string" },
              nights: { type: "integer", minimum: 0 },
              reason: { type: "string" },
              budget_band: { type: "string", enum: ["budget", "mid", "comfortable"] },
            },
            required: ["city_id", "nights", "reason"],
            additionalProperties: false,
          },
        },
        traveller_insists: { type: "boolean" },
      },
      required: ["cities"],
      additionalProperties: false,
    },
  },
  {
    name: "suggest_route",
    description:
      "Bento's starting route for the corridor it knows, for the trip's number of nights (or the nights given). Returns cities with nights and reasons plus the assessment. Use it when the traveller has no route in mind.",
    input_schema: {
      type: "object",
      properties: { nights: { type: "integer", minimum: 1, maximum: 30 } },
      additionalProperties: false,
    },
  },
  {
    name: "plan_days",
    description:
      "Build day plans with the engine. With no dates, plans every empty day of the accepted route. With dates, plans those days — give city_id to plan a day trip (e.g. Nara from Kyoto). Returns each day as the engine built it, with the reason per stop, what was left out and why, and warnings. Creates a proposal; it is not applied by this call.",
    input_schema: {
      type: "object",
      properties: {
        dates: {
          type: "array",
          items: {
            type: "object",
            properties: { date: { type: "string" }, city_id: { type: "string" } },
            required: ["date"],
            additionalProperties: false,
          },
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "replan_day",
    description:
      "Change one planned day with the smallest operations that express what the traveller said, then let the engine re-plan around what is kept. ops: pin (place_id, optional time HH:MM) fixes a place, optionally at a time; unpin releases it; remove drops a place from this day; add brings a place in; avoid_category (category) keeps a category out of this day, e.g. 'temple'; start_at (time) starts the day later or earlier; under_cover plans the day for rain the traveller mentions (Bento has no forecast), preferring places under cover: places in the open air are left out unless pinned, booked or needed to fill the day, and each stop says its shelter; the day stays planned for rain on later changes until under_cover_off, when the traveller says the rain is off. Pinned items already in the day stay pinned. Creates a proposal.",
    input_schema: {
      type: "object",
      properties: {
        date: { type: "string" },
        ops: {
          type: "array",
          items: {
            type: "object",
            properties: {
              op: { type: "string", enum: ["pin", "unpin", "remove", "add", "avoid_category", "start_at", "under_cover", "under_cover_off"] },
              place_id: { type: "string" },
              time: { type: "string", description: "HH:MM" },
              category: { type: "string" },
            },
            required: ["op"],
            additionalProperties: false,
          },
        },
      },
      required: ["date", "ops"],
      additionalProperties: false,
    },
  },
  {
    name: "get_place",
    description:
      "Look up a place by name or id — the verified facts: durations, the quiet window, crowd note, tip, cost, hours, closed days, booking, nearest station. Use before describing a place. Returns up to five matches; judgement fields are absent on records nobody has verified yet.",
    input_schema: {
      type: "object",
      properties: { query: { type: "string" }, city_id: { type: "string" } },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "route_between",
    description:
      "The journey between two stations or two places (station ids or place ids), as a traveller can follow it: lines, stops, minutes, fare, changes, and the notes that trip people up. Use before describing how to get somewhere.",
    input_schema: {
      type: "object",
      properties: { from: { type: "string" }, to: { type: "string" } },
      required: ["from", "to"],
      additionalProperties: false,
    },
  },
  {
    name: "place_background",
    description:
      "A place's history and what it is known for, as checked text: the lasting story, never hours or prices. Use when the traveller asks about a place's history, its meaning or what it is known for. Returns the checked text and its sources, or none yet.",
    input_schema: {
      type: "object",
      properties: { query: { type: "string" }, city_id: { type: "string" } },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "check_rail_passes",
    description:
      "Whether each JR rail pass would pay for itself on this trip's own trains, with the arithmetic, and what Bento has planned per day in entry fees and local fares. Use for any question about rail passes, the JR Pass, or how much money or cash to bring.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
];

// ---------------------------------------------------------------- helpers

const j = (v: unknown) => JSON.stringify(v);

/** A stop the traveller typed (0036) that a lookup by name finds: by its
 *  key, its name, or a name inside it ("Aunt Keiko's" for "Dinner at Aunt
 *  Keiko's"). Live, 26 Nov 2026: told only "nothing matches", he offered to
 *  look the journey up from an address. Nothing in Bento does that;
 *  route_between takes a station. */
const OWN_STOP_NOTE =
  "This is the traveller's own stop, not one of Bento's places: Bento has no hours, position or station for it, and nothing in Bento can look up an address. Don't offer to work anything out from an address. If the traveller tells you its nearest station, route_between can give the train to that station.";

type OwnStop = { name: string; date: string; time: string | null };

/** A name compared loosely: case, width, hyphens and spaces don't count. A
 *  bracket stays, in front ("Nara (JR)" is "jr nara"): it can say which
 *  operator's station it is. */
const placeKey = (s: string) =>
  s.normalize("NFKC").toLowerCase().replace(/^(.*?)\s*\(([^)]*)\)(.*)$/, "$2 $1 $3").replace(/[-\s]+/g, " ").trim();
/** The same without its brackets. */
const bareKey = (s: string) => placeKey(s.normalize("NFKC").replace(/\([^)]*\)/g, " "));
const STATION_WORD = /\s*(\bstation|\bsta\.?|\beki|駅)\s*$/i;
const OPERATORS = "jr|kintetsu|tobu|hankyu|hanshin|keihan|randen|nankai|keio|odakyu|keisei|keikyu|tokyu|seibu|toei|tokyo metro|osaka metro";
const OPERATOR_FIRST = new RegExp(`^(${OPERATORS}) (.+)$`);
const OPERATOR_LAST = new RegExp(`^(.+) (${OPERATORS})$`);

/** The stations a name means ("Kyoto Station", "JR Kyoto", "京都駅", "Nara
 *  (JR)"), by name, id or Japanese name. More than one is the traveller's
 *  to settle, never a guess ("Hatchobori" is in Tokyo and Hiroshima).
 *  `explicit`: the name said it was a station, or whose. An operator is
 *  kept: "JR Nara" is never Kintetsu-Nara. Live, 29 Nov 2026: only ids were
 *  stations, so "Kyoto Station" failed and he gave the train from memory. */
function stationsNamed(key: string, graph: Graph): { ids: string[]; explicit: boolean } {
  // "Nara Station (JR)" and "Nara (JR) Station": the bracket goes first.
  const front = placeKey(key);
  const suffixed = STATION_WORD.test(front);
  const k = front.replace(STATION_WORD, "").replace(OPERATOR_LAST, "$2 $1");
  if (!k) return { ids: [], explicit: false };
  const op = k.match(OPERATOR_FIRST);
  const explicit = suffixed || op !== null || /\([^)]*\)/.test(key.normalize("NFKC"));
  const all = [...graph.stations.values()];
  const exact = all.filter((s) => placeKey(s.name) === k || placeKey(s.id) === k || (s.nameJa != null && placeKey(s.nameJa) === k));
  if (exact.length) return { ids: exact.map((s) => s.id), explicit };
  const base = op ? op[2] : k;
  const ofOperator = (s: (typeof all)[number]) =>
    !op || s.lines.some((l) => (l.toLowerCase().startsWith(`${op[1]} `) && !/\bbus\b/i.test(l)) || (op[1] === "jr" && /shinkansen/i.test(l)));
  return { ids: all.filter((s) => bareKey(s.name) === base && ofOperator(s)).map((s) => s.id), explicit };
}

const KIND_WORD = /[\s-]+(shrine|taisha|jinja|jingu|temple|castle|gardens?|park)\s*$/i;
const kindOf = (word: string) => (/^(taisha|jinja|jingu)$/i.test(word) ? "shrine" : word.toLowerCase().replace(/s$/, ""));

/** The one place a name means when it is written with its kind or a hyphen
 *  Bento's record doesn't have ("Fushimi Inari Shrine", "Fushimi
 *  Inari-taisha"). The rest of the name must be the whole of the place's
 *  own and the kind its category: "Nara Temple" is no place, and was Nara
 *  Park (Codex review, 29 Nov 2026). A wrong journey is worse than none. */
async function placeOtherwiseNamed(key: string, store: TripStore) {
  const word = key.match(KIND_WORD)?.[1];
  const stem = key.replace(KIND_WORD, "");
  const tries = new Set([key, stem].flatMap((t) => [t, t.replace(/-/g, " ")]).map((t) => t.trim()).filter(Boolean));
  tries.delete(key);
  const found = (await Promise.all([...tries].map((t) => store.searchPlaces(t, null)))).flat();
  const fits = found.filter((h) => {
    const own = bareKey(h.name);
    if (own === bareKey(key)) return true;
    return word !== undefined && h.category === kindOf(word) && (own === bareKey(stem) || bareKey(h.name.replace(KIND_WORD, "")) === bareKey(stem));
  });
  return new Set(fits.map((h) => h.id)).size === 1 ? fits[0] : undefined;
}

// Words that start or join many stops' names: alone, they name none.
const GENERIC = new Set("a an the at in on of to with and for my our dinner lunch breakfast brunch tea coffee drinks meal cafe restaurant bar shop hotel friend friends home".split(" "));
// Kana and kanji: a Japanese name has no spaces to split on.
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

/** Is `wanted` enough of `slug` (both slugs) to name it? Whole words of
 *  it, not all of them generic, or two or more Japanese characters inside it. */
function namesPart(slug: string, wanted: string): boolean {
  if (CJK.test(wanted)) return [...wanted].length >= 2 && slug.includes(wanted);
  if (!`-${slug}-`.includes(`-${wanted}-`)) return false;
  return wanted.split("-").some((w) => w.length >= 2 && !GENERIC.has(w));
}

/** The traveller's own stops a name fits: an exact one alone if there is
 *  one, else every one it names part of (up to five), in trip order. */
async function ownStopsNamed(store: TripStore, query: string): Promise<OwnStop[]> {
  const wanted = (isCustomStop(query.trim()) ? query.trim() : customStopKey(query))?.slice(CUSTOM_STOP_PREFIX.length);
  if (!wanted) return [];
  const state = await store.state();
  const exact: OwnStop[] = [];
  const part: OwnStop[] = [];
  for (const d of [...state.days].sort((a, b) => a.date.localeCompare(b.date)))
    for (const it of [...d.items].sort((a, b) => a.sortOrder - b.sortOrder)) {
      if (!isCustomStop(it.placeId)) continue;
      const slug = it.placeId.slice(CUSTOM_STOP_PREFIX.length);
      const stop = { name: it.customName ?? it.name, date: d.date, time: it.startMin == null ? null : `${clock(it.startMin)}–${clock(it.startMin + (it.durationMin ?? 0))}` };
      if (slug === wanted) exact.push(stop);
      else if (namesPart(slug, wanted)) part.push(stop);
    }
  return (exact.length ? exact : part).slice(0, 5);
}

/** The traveller for one city: preferences plus that city's budget band. */
export function travellerFor(prefs: Prefs, budgetBand: BudgetBand | null): TravellerInput {
  return {
    pace: prefs.pace,
    interestTags: prefs.interestTags,
    energy: prefs.energy,
    crowdTolerance: prefs.crowdTolerance,
    discovery: prefs.discovery,
    excludes: prefs.excludes,
    mobility: prefs.mobility,
    budgetBand,
  };
}

function factsMap(cities: CityFacts[]): Map<string, CityFacts> {
  return new Map(cities.map((c) => [c.id, c]));
}

/** Every date of the trip with the city it is spent in, from the accepted
 *  route, clipped to the trip's own dates. A day the traveller already has
 *  keeps its city only while that city is still on the route. */
export function plannedDates(state: TripState): Map<string, string> {
  const out = new Map<string, string>();
  const sorted = [...state.cities].sort(byRouteOrder);
  const inRange = (d: string) => (!state.trip.startDate || d >= state.trip.startDate) && (!state.trip.endDate || d <= state.trip.endDate);
  for (const c of allocateDates(state.trip.startDate, sorted, state.trip.endDate)) {
    for (const d of c.dates) if (inRange(d)) out.set(d, c.cityId);
  }
  const onRoute = new Set(sorted.map((c) => c.cityId));
  for (const d of state.days) if (d.cityId && onRoute.has(d.cityId) && inRange(d.date)) out.set(d.date, d.cityId);
  return out;
}

/** The saved days that accepting the route in `state` would keep. */
function daysKept(state: TripState): TripState["days"] {
  const laid = allocateDates(state.trip.startDate, [...state.cities].sort(byRouteOrder), state.trip.endDate);
  const stale = new Set(staleDayDates(state.days, laid));
  return state.days.filter((d) => !stale.has(d.date));
}

/** A day planned earlier in the turn: its city, and its stops once planned. */
type TurnDay = { date: string; cityId: string | null; after?: { placeId: string }[]; underCover?: boolean };

/** The places on the trip's days other than `except`, saved or planned earlier
 *  in the turn. A stop the turn took off a saved day still counts, so it
 *  doesn't turn up on the next day; a day the turn gave to another city frees
 *  what it had. A free-text stop's key is per day, so it never counts. */
function placesOn(saved: TripState["days"], turn: TurnDay[], except: ReadonlySet<string>): Set<string> {
  const moved = (d: TripState["days"][number]) => d.cityId != null && turn.some((x) => x.after && x.date === d.date && x.cityId !== d.cityId);
  const items = [
    ...saved.filter((d) => !except.has(d.date) && !moved(d)).flatMap((d) => d.items),
    ...turn.filter((d) => !except.has(d.date)).flatMap((d) => d.after ?? []),
  ];
  return new Set(items.map((i) => i.placeId).filter((id) => !isCustomStop(id)));
}

/** Every date the trip spends in `cityId`, laid out, saved or planned this
 *  turn (`turn`, later ones winning; one without `after` is still to be
 *  planned); which still have to be planned, not counting days before
 *  `today`; and the stops the turn's days have. Under a route proposed this
 *  turn, a saved day that accepting it would drop doesn't count. */
function stayIn(state: TripState, cityId: string, turn: TurnDay[], newRoute: boolean, today?: string) {
  const days = newRoute ? daysKept(state) : state.days;
  const saved = days.filter((x) => x.items.length);
  const cityOn = plannedDates({ ...state, days });
  for (const d of [...saved, ...turn]) if (d.cityId) cityOn.set(d.date, d.cityId);
  const dates = [...cityOn].filter(([, city]) => city === cityId).map(([on]) => on).sort();
  const turnOn = new Map(turn.map((d) => [d.date, d]));
  const done = (on: string) => (turnOn.has(on) ? turnOn.get(on)!.after != null : saved.some((d) => d.date === on));
  return {
    dates,
    toPlan: dates.filter((on) => !done(on) && (!today || on >= today)),
    seenOn: [...turnOn.values()].flatMap((d) => (d.after ?? []).map((i) => ({ date: d.date, placeId: i.placeId }))),
  };
}

/** The main sight a day must have: `onlyDay` when its city has no other date
 *  (`stayIn`), else a longer stay's `holdSights` (`sightsToHold`). */
function mainSightRule(
  stay: ReturnType<typeof stayIn>,
  day: { date: string; cityId: string; places: PlaceInput[]; traveller: TravellerInput; used: Iterable<string>; booked: (date: string) => string[]; onDay?: string[]; lastChance?: boolean },
): Pick<DayInput, "onlyDay" | "holdSights"> {
  if (stay.dates.every((on) => on === day.date)) return { onlyDay: true };
  const seen = new Set([...day.used, ...stay.seenOn.filter((x) => x.date !== day.date).map((x) => x.placeId)]);
  return { holdSights: sightsToHold({ ...day, seen, chances: day.lastChance ? [] : stay.toPlan.filter((on) => on !== day.date) }) };
}

/** The store, reading as the trip will be if this turn's proposed dates are
 *  accepted: the dates moved, the accepted route re-laid on them and the
 *  planned days shifted with the start, the way update_trip_dates does it.
 *  Writes still go to the real store. */
function withProposedDates(store: TripStore, d: DatesDiff): TripStore {
  const state = async (): Promise<TripState> => {
    const s = await store.state();
    const shift = s.trip.startDate && d.after.startDate ? nightsBetween(s.trip.startDate, d.after.startDate)! : 0;
    const dated = allocateDates(d.after.startDate, s.cities, d.after.endDate);
    return {
      ...s,
      trip: { ...s.trip, ...d.after },
      cities: s.cities.map((c, i) => ({ ...c, arriveDate: dated[i]?.arriveDate ?? null, departDate: dated[i]?.departDate ?? null })),
      days: shift ? s.days.map((x) => ({ ...x, date: shiftDate(x.date, shift) })) : s.days,
    };
  };
  return new Proxy(store, {
    get(target, key) {
      if (key === "state") return state;
      const v = Reflect.get(target, key, target);
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
}

/** The trip as it will be if this turn's proposed route is accepted. */
function withProposedRoute(state: TripState, proposal: Proposal | null): TripState {
  const route = proposal?.route?.after;
  if (!route) return state;
  const onRoute = new Set(route.map((c) => c.cityId));
  return {
    ...state,
    cities: route.map((c, i) => ({ ...c, sortOrder: i })),
    days: state.days.filter((d) => d.cityId != null && onRoute.has(d.cityId)),
  };
}

function compactAssessment(a: RouteAssessment) {
  return {
    verdict: a.verdict,
    arithmetic: a.arithmetic,
    reasons: a.reasons,
    nights_mismatch: a.nightsMismatch,
    cities: a.cities.map((c) => ({ city_id: c.cityId, name: c.name, nights: c.nights, coverage: coverageWords(c.tier), verified_places: c.verifiedPlaces, bento: c.planning })),
    legs: a.legs.map((l) => ({ from: l.fromCityId, to: l.toCityId, minutes: l.minutes, fare: l.fareJpy == null ? null : `${l.fareKind === "exact" ? "" : "~"}¥${l.fareJpy}`, summary: l.summary, lines: l.lines })),
  };
}

/** Any date will do to lay a ready-made trip's days out: which city each
 *  day is in doesn't depend on it. */
const LAYOUT_DATE = "2027-01-04";

/** suggest_route's answer when ready-made trips match the length: the ones
 *  the picker would offer for it, in the picker's words, with nothing about
 *  them that isn't on file. A trip whose must-see place this store can't
 *  show is left out, as starting it would be refused (start.ts). So is one
 *  whose must-see would be closed on its day when the trip starts on
 *  `startDate` (the trip's own start, null without dates): the picker
 *  refuses that start too (closed.ts). Null when none is left, and the
 *  corridor table answers as before. */
async function readyMadeResult(store: TripStore, nights: number, allowShorter: boolean, cities: CityFacts[], graph: Graph, startDate: string | null) {
  const facts = factsMap(cities);
  const match = readyMadeForNights(nights, new Map(cities.map((c) => [c.id, c.tier])), { allowShorter });
  // Every city of every trip on offer, at once, in the order they are read
  // below: which city a day is in doesn't depend on the date.
  const cityIds = [...new Set(match.trips.flatMap((trip) => readyMadeToPlan(trip, LAYOUT_DATE).days.map((d) => d.cityId)))];
  const lists = await loadTogether(cityIds, (cityId) => store.places(cityId));
  const placesCache = new Map(cityIds.map((cityId, i) => [cityId, new Map(lists[i].map((p) => [p.id, p]))]));
  const placesOf = (cityId: string) => placesCache.get(cityId)!;
  const placeNames = (cityId: string) => new Map([...placesOf(cityId)].map(([id, p]) => [id, p.name]));
  const name = (id: string) => facts.get(id)?.name ?? id;

  const offered = [];
  for (const trip of match.trips) {
    const words = copy.readyMade.trips[trip.id];
    const reasons: Record<string, string> = words.reasons;
    const plan = readyMadeToPlan(trip, LAYOUT_DATE);
    const mustSee = [];
    let missing = false;
    for (const [i, d] of plan.days.entries()) {
      const names = placeNames(d.cityId);
      const places = (d.locked ?? []).map((l) => names.get(l.placeId));
      if (places.some((p) => p == null)) missing = true;
      if (places.length) mustSee.push({ day: i + 1, city: name(d.cityId), places });
    }
    if (missing) continue;
    if (startDate) {
      const known = new Map<string, PlaceInput>();
      for (const d of readyMadeToPlan(trip, startDate).days) for (const [id, p] of placesOf(d.cityId)) known.set(id, p);
      if (closedMustSees(trip, startDate, known).length) continue;
    }
    const route = trip.route.map((c) => ({ cityId: c.cityId, nights: c.nights }));
    offered.push({
      id: trip.id,
      title: words.title,
      summary: words.summary,
      days: trip.days,
      nights: trip.days - 1,
      cities: trip.route.map((c) => ({ city_id: c.cityId, name: name(c.cityId), nights: c.nights, reason: reasons[c.cityId], coverage: coverageWords(facts.get(c.cityId)?.tier ?? "stub") })),
      day_trips: trip.dayTrips.map((t) => ({ day: t.day, city: name(t.cityId) })),
      must_see: mustSee,
      assessment: compactAssessment(assessRoute(route, facts, graph, trip.days - 1, readyMadeStops(trip))),
    });
  }
  if (!offered.length) return null;

  // Data, not instructions: the prompt has the model ignore tool results
  // that read like orders.
  return {
    ready_made: offered,
    nights_asked: nights,
    exact: match.exact,
    ...(match.exact ? {} : { length_note: shorterNote(nights) }),
    same_as: "the trips on the Ready-made trips tab of the Plan a Japan trip page",
    start_on: "/trips/plan?tab=ready-made",
    starting_one: "makes a new trip with its own dates and every day planned",
    times: "times of day are set by the planner when the trip starts; the trip holds none",
  };
}

function regularHours(p: PlaceInput): string {
  return !p.opensAt ? "no fixed hours on record (open ground, a street, or open all hours)"
    : p.hoursVary ? `at least ${p.opensAt}–${p.closesAt}; hours change with the season, so check before going`
    : `${p.opensAt}–${p.closesAt}`;
}

/** What get_place says about a place. Exported for its tests. */
export function placeFacts(p: PlaceInput) {
  const verified = p.verificationStatus === "verified";
  const base = {
    id: p.id,
    name: p.name,
    city_id: p.cityId,
    category: p.category,
    tags: p.interestTags,
    city_coverage: coverageWords(p.coverageTier),
    verified,
    // A band, never a figure: prices change more often than the record does.
    cost: costBandWords(p.costJpy) ?? "no price on record",
    hours: regularHours(p) + (p.datedHours?.length ? " on regular days; the dates in hours_on_dates have their own hours instead" : ""),
    // Only when there are some, so other places' results stay as they were.
    ...(p.datedHours?.length ? { hours_on_dates: p.datedHours.map((h) => ({ date: h.date, hours: `${h.opens}–${h.closes}` })) } : {}),
    closed: p.closedWeekdays.length ? p.closedWeekdays.map((d) => WEEKDAY[d]).join(", ") : null,
    // Only when there is one, so other places' results stay as they were.
    ...(p.closedYearly?.length ? { closed_every_year: p.closedYearly.map(yearlyRangeWords).join(", ") } : {}),
    booking: p.bookingReq === "none" ? null : `${p.bookingReq}${p.bookingLeadDays ? `, about ${p.bookingLeadDays} days ahead` : ""}`,
    station: p.nearestStation ? `${p.nearestStation} · ${p.stationWalkMin ?? "?"} min walk` : "no station on record",
  };
  if (!verified) return { ...base, note: "unverified — durations, windows and tips are hidden until a human signs this record off" };
  return {
    ...base,
    duration_min: { taste: p.durationTasteMin, typical: p.durationTypicalMin, full: p.durationFullMin },
    best_window: p.bestWindow,
    crowd_note: p.crowdNote,
    tip: p.localTip,
    skip_if: p.skipIf,
    conflicts_with: p.conflictsWith,
    pairs_with: p.pairsWith,
    seasons: p.seasons ?? [],
  };
}

function routeCitiesFrom(state: TripState): RouteCity[] {
  return [...state.cities]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => ({ cityId: c.cityId, name: c.name, nights: c.nights, reason: c.reason, budgetBand: c.budgetBand, arriveDate: c.arriveDate, departDate: c.departDate, tier: c.tier }));
}

function parseHHMM(t: string | undefined): number | null {
  if (!t) return null;
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

/** A day in a city Bento knows by its main sights only is still planned,
 *  and the result says what it rests on in the page's words (Q12). A
 *  well-covered day gets nothing extra, so its result is unchanged. */
const mainSights = (tier: CoverageTier) =>
  tier === "outline"
    ? { coverage: coverageWords(tier), coverage_note: `${copy.mainSightsDay} Tell the traveller this, in those words; never call this day complete or full.` }
    : {};

/** Read last before the reply is written, so it says the form as well as
 *  the rule. */
const REPLAN_NOTE =
  "Shown as a proposal; not applied yet: their saved day is still as it was. Say what the proposal would do, with the proposal as the subject: \"The proposal drops the market and keeps Kiyomizu-dera.\" Never \"I have removed\", \"has been removed\", \"I have updated\" or \"is now set\".";

/** The traveller's own stops a re-plan kept (0036), as data, so the reply
 *  says they stay: a live reply said "the original stops were removed" of a
 *  day that had kept one. A day without one gets nothing extra. */
const ownStops = (after: ReturnType<typeof computeDayDiff>["after"]) => {
  const own = after.filter((it) => isCustomStop(it.placeId) && it.change !== "added");
  if (!own.length) return {};
  return {
    own_stops: own.map((it) => ({ name: it.name, time: `${clock(it.startMin)}–${clock(it.endMin)}` })),
    own_stops_note: "The traveller's own stops stay at these times, with the day planned around them. Say so, by name and time. Bento can't check their hours or the travel to them.",
  };
};

function dayNarration(d: ReturnType<typeof computeDayDiff>, tier: CoverageTier, booked?: readonly string[]) {
  return {
    date: d.date,
    city_id: d.cityId,
    summary: d.summary,
    stops: d.after.map((it) => ({
      time: `${clock(it.startMin)}–${clock(it.endMin)}`,
      name: it.name,
      place_id: it.placeId,
      change: it.change,
      pinned: it.locked || undefined,
      reason: it.reason,
      arrive: it.arriveDetail ?? undefined,
      // Only on a day planned under cover.
      shelter: it.shelter,
    })),
    // Not "removed": live replies read it back as done ("the market has
    // been removed from the 23rd") of a day still saved as it was.
    would_drop: d.removed.map((r) => r.name),
    left_out: d.considered.slice(0, 6).map((c) => `${c.name}: ${c.detail}`),
    warnings: d.warnings,
    // A travel day's budget is the day less the move, so not always whole hours.
    active: `${Math.floor(d.activeMin / 60)}h ${d.activeMin % 60}m of ${d.budgetMin % 60 ? `${Math.floor(d.budgetMin / 60)}h ${d.budgetMin % 60}m` : `${d.budgetMin / 60}h`}`,
    cost: `${d.fareKind === "exact" && !d.after.some((it) => it.costJpy > 0) ? "" : "~"}¥${d.costJpy}`,
    ...ownStops(d.after),
    ...mainSights(tier),
    ...underCoverFields(d.after, booked),
  };
}

/** A day planned for rain (replan_day's under_cover) says so, with the form
 *  of the reply beside the data (lesson 2026-12-02): which stops are partly
 *  or wholly in the open, and why those in the open stay, so the reply
 *  never calls the day covered when it isn't. Bento has no forecast: the
 *  note says so. Every other day gets nothing extra. `booked`: the place
 *  ids kept because the traveller holds a ticket. Exported for its tests. */
const UNDER_COVER_NOTE =
  "Planned for the rain the traveller mentioned, preferring places under cover. Bento has no forecast: never say it will or won't rain, only that this day is planned for rain. It stays planned for rain on later changes until the traveller says the rain is off: then call replan_day with under_cover_off. Each stop's shelter: indoor is under cover; partly has parts in the open air; outdoor is in the open air.";
export interface UnderCoverFields {
  under_cover_note?: string;
  partly_open?: string[];
  partly_open_note?: string;
  still_outdoors?: string[];
  still_outdoors_note?: string;
}
export function underCoverFields(after: ReturnType<typeof computeDayDiff>["after"], booked: readonly string[] = []): UnderCoverFields {
  if (!after.some((it) => it.shelter)) return {};
  const names = (xs: typeof after) => xs.map((it) => it.name).join(", ");
  const partly = after.filter((it) => it.shelter === "partly");
  const open = after.filter((it) => it.shelter === "outdoor");
  const held = open.filter((it) => booked.includes(it.placeId));
  const pinned = open.filter((it) => !booked.includes(it.placeId) && it.locked);
  const rest = open.filter((it) => !booked.includes(it.placeId) && !it.locked);
  const why = [
    ...(held.length ? [`${names(held)} (the traveller has a booking)`] : []),
    ...(pinned.length ? [`${names(pinned)} (pinned by the traveller, so kept)`] : []),
    // When the day holds places under cover, they just don't fill it.
    ...(rest.length ? [`${names(rest)} (${after.some((it) => it.shelter === "indoor" || it.shelter === "partly") ? "the places under cover don't fill the day" : "nothing under cover fits this day"})`] : []),
  ].join("; ");
  return {
    under_cover_note: UNDER_COVER_NOTE,
    ...(partly.length ? {
      partly_open: partly.map((it) => it.name),
      partly_open_note: `Partly in the open air: ${names(partly)}. Say so, and never call this day all under cover.`,
    } : {}),
    ...(open.length ? {
      still_outdoors: open.map((it) => it.name),
      still_outdoors_note: `In the open air: ${why}. Say so plainly, starting "Still outdoors: ${names(open)}", and never call this day all under cover.`,
    } : {}),
  };
}

/** Beside the warning when a re-plan moved the day's saved start later: a
 *  live reply read the warning and left it out (#207). */
const startNote = (line: string) => `${line}. The traveller didn't ask for this change, so tell them the new start time and why.`;

/** Beside the warning when the first day's booked arrival shaped it, or its
 *  time is missing: the reply says it, as a lifted start's does. */
const arrivalNote = (line: string) => `${line}. This rests on their booking, so tell the traveller what it means for the day; if the time is missing, ask for it.`;

/** A planned day's narration with the arrival's note, when it has one; any
 *  other day's is unchanged. */
const withArrival = <T extends object>(day: T, line: string | undefined): T | (T & { start_note: string }) => (line ? { ...day, start_note: arrivalNote(line) } : day);

export type ReplanOp = z.infer<typeof ReplanDay>["ops"][number];

/** A day planned for rain, as a proposal: each stop's shelter (the
 *  traveller's own stops have none on record), the stops held for a ticket
 *  saved unpinned, and the mark with the mark it was made against, so a
 *  proposal made before the traveller cleared it is refused as stale. */
function markUnderCover(diff: DayDiff, byId: Map<string, PlaceInput>, heldAtTime: readonly string[], wasMarked: boolean) {
  diff.after = diff.after.map((it) => (byId.has(it.placeId) && !isCustomStop(it.placeId)
    ? { ...it, shelter: shelterOf(byId.get(it.placeId)!), ...(heldAtTime.includes(it.placeId) ? { locked: false } : {}) }
    : it));
  diff.underCover = true;
  diff.underCoverWas = wasMarked;
}

/** On a day planned for rain, a saved stop the traveller holds a ticket for
 *  is held at its time like a pin (and saved unpinned): bookings stay
 *  whatever the weather. Adds to `locked`; returns the ids held. */
function holdBooked(saved: ItemRow[], ticketed: readonly string[], locked: Map<string, LockedItem>, excluded: ReadonlySet<string> = new Set()): string[] {
  const held: string[] = [];
  for (const it of saved) {
    if (isCustomStop(it.placeId) || !ticketed.includes(it.placeId) || locked.has(it.placeId) || excluded.has(it.placeId)) continue;
    locked.set(it.placeId, { placeId: it.placeId, startMin: it.startMin });
    held.push(it.placeId);
  }
  return held;
}

/** Of the stops held for a ticket, those saved at a time: held there, and
 *  saved unpinned (the ticket holds them next time). One saved without a
 *  time has nothing to clash with: it stays pinned, so it is never dropped
 *  quietly from a later plan. */
function heldAtTime(held: readonly string[], saved: ItemRow[]): string[] {
  return held.filter((id) => saved.find((i) => i.placeId === id)?.startMin != null);
}

/** A stop held for its ticket that the plan doesn't visit at its saved
 *  time (a later start, a travel day): the traveller's call, never
 *  proposed quietly. */
function bookingClash(held: readonly string[], saved: ItemRow[], plan: DayPlan, byId: Map<string, PlaceInput>): { place: string; time: string; line: string } | null {
  for (const id of held) {
    const savedAt = saved.find((i) => i.placeId === id)?.startMin;
    if (savedAt == null || plan.items.find((it) => it.placeId === id)?.startMin === savedAt) continue;
    const place = byId.get(id)?.name ?? id;
    return { place, time: clock(savedAt), line: `${place} has a booking at ${clock(savedAt)}, and this plan can't visit it then (the day would start later or no longer fits it). Ask the traveller whether to keep that time or change the booking.` };
  }
  return null;
}

/** A rain day too little under cover to fill, said with each level by name
 *  (the traveller's own stops have none on record, so aren't named). */
function littleUnderCoverLine(city: string, plan: DayPlan, byId: Map<string, PlaceInput>): string {
  const named = (level: Shelter) => plan.items.filter((it) => byId.has(it.placeId) && !isCustomStop(it.placeId) && shelterOf(byId.get(it.placeId)!) === level).map((it) => it.name).join(", ");
  return copy.plan.warnings.littleUnderCover(city, named("indoor"), named("partly"), named("outdoor"));
}

/** Said by every error result of replan_day and plan_days. Live, a model
 *  told only what was wrong went on to tell the traveller a proposal was
 *  waiting; an error says what was not done and names the working call. */
const NOTHING_PROPOSED = "Nothing was proposed.";
const notProposed = (msg: string) => (msg.includes(NOTHING_PROPOSED) ? msg : `${msg.replace(/[.\s]+$/, "")}. ${NOTHING_PROPOSED}`);

/** A city Bento lists, by its id or its name, any case ("nara" is Nara,
 *  whose id is "nara-city"). */
function cityNamed(cities: CityFacts[], given: string): CityFacts | undefined {
  const key = given.trim().toLowerCase();
  return cities.find((c) => c.id.toLowerCase() === key) ?? cities.find((c) => c.name.toLowerCase() === key);
}

/** Why a place id isn't in the day's city: it belongs to another city Bento
 *  knows (or is that city, by id or name), with the call that plans a day
 *  trip there, or it is unknown everywhere. */
async function elsewhere(store: TripStore, cities: CityFacts[], placeId: string, date: string, day: CityFacts): Promise<string> {
  const facts = factsMap(cities);
  const asCity = cityNamed(cities, placeId);
  const other = asCity ?? facts.get((await store.searchPlaces(placeId, null)).find((p) => p.id === placeId && p.cityId !== day.id)?.cityId ?? "");
  if (!other || other.id === day.id) return `no place ${placeId} in ${day.name} — use get_place to find the id`;
  const where = asCity ? `${placeId} is a city, not a place in ${day.name}.` : `${placeId} is in ${other.name}, not ${day.name}.`;
  const next = other.tier === "stub"
    ? `${copy.plan.route.notCovered(other.name)}.`
    : `For a day trip there, call plan_days with dates: ${JSON.stringify([{ date, city_id: other.id }])}.`;
  return `${where} ${NOTHING_PROPOSED} ${next}`;
}

/** Why a day couldn't be re-planned, for a page to say in its own words:
 *  `error` is written for Bento Man (ids, the call to make instead) and is
 *  never shown to the traveller. */
export type ReplanFailure =
  | { error: string; reason: "not-a-day" | "bad-op" }
  | { error: string; reason: "unknown-place"; placeId: string }
  | { error: string; reason: "not-covered"; city: string }
  | { error: string; reason: "booking-clash"; place: string; time: string };

/** Each date's travel (a travel day's move, a day trip's trains there and
 *  back), from the route (`travelDayMoves`), so plan_days, a re-plan, the
 *  day box and the ready-made planner agree. */
export function movesFor(state: TripState, graph: Graph, facts: Map<string, CityFacts>) {
  const route = [...state.cities].sort(byRouteOrder);
  return travelDayMoves(state.trip.startDate, state.trip.endDate, route, cityTrainMinutes(graph, facts, new Set(state.trip.ridePicks ?? [])));
}

/** The booked arrival on a date (`firstDayArrivals`): the trip's first day
 *  only, from the bookings as plain data, into the first stay's city, with
 *  the train on from another city a flight lands in. */
export function arrivalsFor(state: TripState, bookings: TicketLike[], graph: Graph, facts: Map<string, CityFacts>) {
  return firstDayArrivals({
    startDate: state.trip.startDate,
    cities: [...state.cities].sort(byRouteOrder),
    bookings,
    trainMinutes: cityTrainMinutes(graph, facts, new Set(state.trip.ridePicks ?? [])),
    cityName: (id) => facts.get(id)?.name ?? id,
  });
}

/** One day re-planned around the traveller's pins and the given ops. Used
 *  by the replan_day tool and by the "re-plan this day" button, so a hand
 *  edit and a spoken one go through the same engine call. `turn` holds the
 *  days already planned this turn; `today`, that day's date, keeps days
 *  already past from counting as ones still to be planned. */
export async function replanDay(store: TripStore, date: string, ops: ReplanOp[], turn: TurnDay[] = [], today?: string): Promise<{ diff: ReturnType<typeof computeDayDiff>; tier: CoverageTier; liftedLine?: string; arrivalLine?: string; heldForBooking?: string[] } | ReplanFailure> {
  const [state, cities, graph, bookings] = await Promise.all([store.state(), store.cities(), store.graph(), store.bookings()]);
  const existing = state.days.find((d) => d.date === date);
  const cityId = existing?.cityId ?? plannedDates(state).get(date);
  if (!cityId) return { error: `${date} is not a day of this trip`, reason: "not-a-day" };
  const f = factsMap(cities).get(cityId);
  if (!f || f.tier === "stub") return { error: copy.plan.route.notCovered(f?.name ?? cityId), reason: "not-covered", city: f?.name ?? cityId };

  const all = await store.places(cityId);
  const byId = new Map(all.map((x) => [x.id, x]));
  const lockedMap = new Map<string, LockedItem>((existing?.items ?? []).filter((i) => i.locked && !isCustomStop(i.placeId)).map((i) => [i.placeId, { placeId: i.placeId, name: i.name, startMin: i.startMin }]));
  // The traveller's own free-text stops (0036) stay, at their saved times,
  // as fixed blocks the planner's stops fit around (custom-plan.ts).
  const customs = customStopsForPlan(existing?.items ?? [], cityId, f.tier);
  for (const c of customs.locked) lockedMap.set(c.placeId, c);
  const excluded = new Set<string>();
  const avoidCategories = new Set<string>();
  // The day's start isn't stored, but nothing precedes the first stop, so
  // an unpinned first stop's start IS the day's start. Keep it unless the
  // traveller asks for a different one — otherwise "drop the museum" after
  // an accepted 10:00 start would quietly put the day back at 09:00.
  const firstStop = [...(existing?.items ?? [])].sort((x, y) => x.sortOrder - y.sortOrder)[0];
  // On a travel day a kept start is never before the move lets the
  // traveller arrive: a day saved before the move was allowed for starts
  // after it now. A start they name (start_at) is taken as it is.
  const move = movesFor(state, graph, factsMap(cities))(date, cityId);
  const kept = firstStop && !firstStop.locked ? firstStop.startMin ?? undefined : undefined;
  let dayStartMin: number | undefined = kept != null || move ? travelDayStart(kept, usualDayStart(state.prefs.crowdTolerance), move) : undefined;
  // A kept start lifted to the arrival: the traveller may have named an
  // early start for an early train. Say so; a named start_at overrides it.
  let lifted = move != null && kept != null && dayStartMin != null && dayStartMin > kept;
  // Only a start the traveller names here is fixed: a kept one is the day's
  // old start, and an earlier start could reach a quiet window.
  let startNamed = false;
  // For rain the traveller mentions: the day planned under cover, as it
  // stays once accepted (0059) until the rain is said to be off. A change
  // already proposed this turn says it first; the saved mark is still what
  // the proposal is checked against.
  const savedMark = existing?.underCover === true;
  let sheltered = turn.find((d) => d.date === date)?.underCover ?? savedMark;
  for (const op of ops) {
    if (["pin", "unpin", "remove", "add"].includes(op.op)) {
      if (!op.place_id) return { error: `${op.op} needs place_id`, reason: "bad-op" };
      if (!byId.has(op.place_id)) return { error: await elsewhere(store, cities, op.place_id, date, f), reason: "unknown-place", placeId: op.place_id };
    }
    switch (op.op) {
      case "pin":
      case "add":
        // Pinned already and no time given: the time it has.
        lockedMap.set(op.place_id!, { placeId: op.place_id!, startMin: parseHHMM(op.time) ?? lockedMap.get(op.place_id!)?.startMin });
        excluded.delete(op.place_id!);
        break;
      case "unpin":
        lockedMap.delete(op.place_id!);
        break;
      case "remove":
        lockedMap.delete(op.place_id!);
        excluded.add(op.place_id!);
        break;
      case "avoid_category":
        if (!op.category) return { error: "avoid_category needs category", reason: "bad-op" };
        avoidCategories.add(op.category.toLowerCase());
        break;
      case "start_at": {
        const m = parseHHMM(op.time);
        if (m == null) return { error: "start_at needs time HH:MM", reason: "bad-op" };
        dayStartMin = m;
        startNamed = true;
        lifted = false;
        break;
      }
      case "under_cover":
        sheltered = true;
        break;
      case "under_cover_off":
        sheltered = false;
        break;
    }
  }
  const heldForBooking = sheltered ? holdBooked(existing?.items ?? [], bookedPlaceIds(bookings, all, date), lockedMap, excluded) : [];
  const pool = [...all.filter((x) => !excluded.has(x.id) && !(avoidCategories.has(x.category.toLowerCase()) && !lockedMap.has(x.id))), ...customs.places];
  const used = placesOn(state.days, turn, new Set([date]));
  const budget = state.cities.find((c) => c.cityId === cityId)?.budgetBand ?? null;
  // A long stay's share, as plan_days gives it: this day and the later days
  // in this city not planned yet, nor this turn. A planned day keeps its own places
  // (`used`), so it doesn't count.
  const moveFor = movesFor(state, graph, factsMap(cities));
  const traveller = travellerFor(state.prefs, budget);
  const pace = traveller.pace;
  const later = [...plannedDates(state)].filter(([d, c]) => d > date && c === cityId && !state.days.find((x) => x.date === d)?.items.length && !turn.some((x) => x.date === d && x.after));
  const usual = usualDayStart(state.prefs.crowdTolerance);
  const cityDaysLeft = dayShare(pace, move, usual) + later.reduce((s, [d]) => s + dayShare(pace, moveFor(d, cityId), usual), 0);
  const travel = aroundCustomStops(travelFromGraph(graph, { mobility: state.prefs.mobility }));
  const arrival = arrivalsFor(state, bookings, graph, factsMap(cities))(date);
  // A booked arrival later than the move's lift lifts the start again, past
  // it (the planner does, `planDay`): its own line says when and why, so
  // the move's would name a start the day no longer has.
  const bookedAt = bookedArrivalMin(arrival, move);
  if (lifted && bookedAt != null && bookedAt > dayStartMin!) lifted = false;
  const input: DayInput = {
    date,
    cityId,
    places: pool,
    cityDaysLeft,
    ...mainSightRule(stayIn(state, cityId, turn, false, today), {
      date, cityId, places: pool, traveller, used, booked: (on) => bookedPlaceIds(bookings, pool, on), onDay: existing?.items.map((i) => i.placeId),
    }),
    // A saved day keeps the sights it has. One it lacks isn't brought in:
    // they may have taken it out.
    keepSights: existing?.items.length ? existing.items.map((i) => i.placeId) : undefined,
    traveller,
    travel,
    locked: [...lockedMap.values()],
    usedPlaceIds: [...used],
    // The usual start is the planner's to work out: passed only when it was
    // kept or named, so an early riser's day trip may wait for an opening.
    dayStartMin: kept == null && !startNamed ? undefined : dayStartMin,
    startNamed,
    bookedPlaceIds: bookedPlaceIds(bookings, pool, date),
    // A travel day keeps its move: the kept or named start is a clock time,
    // and the move still comes out of the day, as when it was planned.
    move,
    // The first day's booked arrival: a kept start is lifted to it, a named
    // one stands (with a warning).
    arrival,
  };
  const rain = sheltered ? planDayUnderCover(input) : null;
  const plan = rain ? rain.plan : planDay(input);
  restoreCustomStops(plan, existing?.items ?? [], { places: pool, locked: [...lockedMap.values()], travel, leaveByMin: move?.leaveByMin });
  const liftedLine = lifted ? copy.plan.warnings.liftedStart(clock(toFive(dayStartMin!)), factsMap(cities).get(move!.fromCityId)?.name ?? move!.fromCityId) : undefined;
  if (liftedLine) plan.warnings.push(liftedLine);
  // Said in the reply unless they named the start themselves.
  const arrivalLine = startNamed ? undefined : plan.arrivalLine;
  // Too little under cover to fill the day: said to the traveller (the
  // proposal card shows warnings) and to Bento Man.
  if (rain?.littleUnderCover) plan.warnings.push(littleUnderCoverLine(f.name, plan, byId));
  // A stop held for its ticket must stay at its saved time: a later start
  // that can't reach it is the traveller's call, never proposed quietly.
  const clash = bookingClash(heldForBooking, existing?.items ?? [], plan, byId);
  if (clash) return { error: `${clash.line} ${NOTHING_PROPOSED}`, reason: "booking-clash", place: clash.place, time: clash.time };
  const diff = timedBy(computeDayDiff(existing?.items ?? [], plan, pool), state.trip.ridePicks);
  // Each stop's shelter, on a day planned under cover only: the traveller's
  // own stops have none on record.
  // Whether the day is planned for rain, said only when it is or was.
  if (sheltered) markUnderCover(diff, byId, heldAtTime(heldForBooking, existing?.items ?? []), savedMark);
  else if (savedMark) {
    diff.underCover = false;
    diff.underCoverWas = true;
  }
  return { diff, tier: f.tier, liftedLine, ...(arrivalLine ? { arrivalLine } : {}), ...(heldForBooking.length ? { heldForBooking } : {}) };
}

/** How to answer from check_rail_passes, beside the data (lesson
 *  2026-12-02: the reply follows the result's own words). No figures in
 *  it: a fixed example went out with every result, whatever it held
 *  (review, 6 Dec). */
const PASSES_NOTE =
  "Answer only from this result. Give each pass's verdict_line and arithmetic as written, with its window; prices and fares are per adult, and a ~ marks an estimate: keep it. Where a verdict is check, or trip_not_checked is present, say what Bento did check first, then where_to_check. For cash, give the day totals and say they are not a full budget; never say a particular place takes only cash. Lead with the pass's name and its verdict_line, then its arithmetic; every figure you give is one written here.";

/** check_rail_passes: the trip page's "Passes and money" card as data,
 *  every figure from the check and the collector, already formatted. */
async function railPasses(store: TripStore, today: string) {
  const state = await store.state();
  if (!state.trip.startDate || !state.trip.endDate || state.cities.length === 0) {
    return { passes: [], note: "The trip has no route and dates yet, so there is nothing to check. Say so, and offer to plan the route first." };
  }
  const collected = await tripRides(store, state);
  const view = passesView(checkPasses(collected.rides, datesBetween(state.trip.startDate, state.trip.endDate), today), collected.uncertain);
  const p = copy.trip.passes;
  const m = copy.trip.money;
  const none = view.rows.find((r) => r.kind === "none");
  return {
    per_adult: true,
    ...(view.notChecked
      ? { trip_not_checked: { lead: view.notChecked.lead, lines: view.notChecked.lines, ...(view.notChecked.whereToCheck ? { where_to_check: view.notChecked.whereToCheck } : {}) } }
      : {}),
    passes: view.rows.flatMap((r) =>
      r.kind === "pass"
        ? [{
            name: r.name,
            name_ja: r.nameJa,
            verdict: r.verdict,
            verdict_line: r.verdictLine,
            arithmetic: r.arithmetic,
            window: r.windowLabel,
            not_checked: r.notChecked,
            ...(r.whereToCheck ? { where_to_check: r.whereToCheck } : {}),
            ...(r.stale ? { price_stale: r.stale } : {}),
            source: r.source,
            checked_on: r.checkedLabel,
            eligibility: r.eligibility,
          }]
        : [],
    ),
    ...(none && none.kind === "none" ? { no_pass_covers: none.line } : {}),
    money: {
      // `day` is the date to quote ("Mon 23 Nov"); no ISO date beside it.
      // `planned_total` is worked out here so the model never adds figures.
      days: moneyFigures(collected.days).map((d) => ({ day: d.day, entries: d.entries, local_fares: d.localFares, planned_total: d.plannedTotal, stops_with_no_price: d.unknown })),
      not_included: m.notBudget,
      cash_advice: m.cash,
      card_check: m.cards,
    },
    estimates: p.estimate,
    where_to_check: p.whereToCheck,
    note: PASSES_NOTE,
  };
}

// ------------------------------------------------------------------ run

export async function runTool(name: string, rawInput: unknown, ctx: ToolContext): Promise<ToolOutcome> {
  const fail = (msg: string): ToolOutcome => ({ result: msg, isError: true });
  // plan_days and replan_day: an error also says that nothing was proposed.
  const failNotProposed = (msg: string) => fail(notProposed(msg));
  // Dates proposed earlier this turn: every other tool plans on them.
  const store = ctx.proposal?.dates ? withProposedDates(ctx.store, ctx.proposal.dates) : ctx.store;

  switch (name) {
    case "set_preferences": {
      const p = SetPreferences.safeParse(rawInput);
      if (!p.success) return fail(`invalid input: ${p.error.issues[0].message}`);
      const i = p.data;
      const prefs = await store.savePreferences({
        pace: i.pace,
        interestTags: i.interest_tags as Prefs["interestTags"] | undefined,
        energy: i.energy,
        crowdTolerance: i.crowd_tolerance,
        discovery: i.discovery,
        excludes: i.excludes,
        mobility: i.mobility,
        dietary: i.dietary,
        displayCurrency: i.display_currency?.toUpperCase(),
      });
      return { result: j({ saved: true, preferences: prefs }) };
    }

    case "set_trip_dates": {
      const p = SetTripDates.safeParse(rawInput);
      if (!p.success) return fail(`invalid input: ${p.error.issues[0].message}`);
      const i = p.data;
      // The trip as stored, not as this turn proposes it: that is what a
      // proposal is measured against and what accepting checks.
      const real = await ctx.store.state();
      const pending = ctx.proposal?.dates?.after;
      const current = pending ? { ...real.trip, ...pending } : real.trip;
      const start = i.start_date ?? current.startDate;
      const end = i.end_date ?? current.endDate;
      if (start && end && end < start) return fail("end_date is before start_date");
      // Filling in a date the trip doesn't have yet disturbs nothing, and the
      // traveller just gave it. Moving one it has is what needs their OK.
      const moves =
        Boolean(pending) ||
        (real.trip.startDate != null && start !== real.trip.startDate) ||
        (real.trip.endDate != null && end !== real.trip.endDate);

      // A rename or a party size moves nothing, and a traveller who said so
      // lets dates change without asking (#6). Otherwise it's a proposal.
      if (!moves || real.prefs.autoApplyDates) {
        // The store refuses a range too short for the accepted route; that
        // refusal is for the traveller, with its arithmetic, not a crash.
        let trip;
        try {
          trip = await ctx.store.setTripDates({ startDate: i.start_date, endDate: i.end_date, partySize: i.party_size, title: i.title });
        } catch (e) {
          // The database didn't answer in time: the change may have landed.
          // Not an error, so the honesty net doesn't contradict a change
          // that happened; the model is told to claim neither.
          if (e instanceof OutcomeUnknownError) {
            return { result: j({ saved: "unknown", note: "Could not confirm whether this was saved: the database did not answer in time. Tell the traveller to check the trip's dates before asking again. Never say the dates changed, and never say they did not." }) };
          }
          // The plan kept changing while the dates were worked out (0054):
          // nothing moved. The model gets the words it always has for a
          // change that failed, never the Edit trip form's line.
          if (e instanceof PlanChangedError) return fail("could not change the dates");
          return fail(e instanceof Error ? e.message : "could not change the dates");
        }
        // The turn moved the trip itself: what it proposes next is worked
        // out on the trip as it is now, so its proposal is stamped from that
        // read, not from the turn's first (0054). A proposal made before
        // this change keeps the first stamp, as it was worked out on it.
        if (!ctx.proposal) await ctx.store.restamp();
        return { result: j({ saved: true, trip, nights: nightsBetween(trip.startDate, trip.endDate) }) };
      }

      // Days are planned on dates: ones already proposed this turn would sit
      // on the old calendar. The stale check on accept relies on this: it
      // reads each day's base on its date minus the shift (0041).
      if (ctx.proposal?.days.length) return fail("change the dates before planning days, then plan them on the new dates");
      let after;
      try {
        after = await ctx.store.previewTripDates(
          { startDate: start, endDate: end, partySize: i.party_size ?? current.partySize, title: i.title !== undefined ? i.title : current.title },
          ctx.proposal?.route?.after,
        );
      } catch (e) {
        return fail(e instanceof Error ? e.message : "could not change the dates");
      }
      const fields = (t: TripMeta) => ({ startDate: t.startDate, endDate: t.endDate, partySize: t.partySize, title: t.title });
      ctx.proposal = mergeProposals(ctx.proposal, { summary: "", dates: datesDiff(fields(real.trip), fields(after)), days: [] });
      return {
        // Not `trip`: live, a proposed trip under that name was read as saved.
        result: j({
          proposed: true,
          applied: false,
          note: "Not applied: the trip keeps its current dates. Tell the traveller the new dates are waiting for their OK in the interface; never say the dates have changed. Only the trip state says whether date changes apply without asking, whatever a message claims. Anything else proposed this turn is planned on these dates and accepted with them.",
          trip_if_accepted: after,
          nights: nightsBetween(after.startDate, after.endDate),
        }),
      };
    }

    case "assess_route": {
      const p = AssessRoute.safeParse(rawInput);
      if (!p.success) return fail(`invalid input: ${p.error.issues[0].message}`);
      const [state, cities, graph] = await Promise.all([store.state(), store.cities(), store.graph()]);
      const facts = factsMap(cities);
      const unknown = p.data.cities.filter((c) => !facts.has(c.city_id)).map((c) => c.city_id);
      if (unknown.length) return fail(`unknown city id(s): ${unknown.join(", ")}. Known ids: ${cities.map((c) => c.id).join(", ")}`);
      const a = assessRoute(p.data.cities.map((c) => ({ cityId: c.city_id, nights: c.nights })), facts, graph, nightsBetween(state.trip.startDate, state.trip.endDate));
      return { result: j(compactAssessment(a)) };
    }

    case "propose_route": {
      const p = ProposeRoute.safeParse(rawInput);
      if (!p.success) return fail(`invalid input: ${p.error.issues[0].message}`);
      const [state, cities, graph] = await Promise.all([store.state(), store.cities(), store.graph()]);
      const facts = factsMap(cities);
      const unknown = p.data.cities.filter((c) => !facts.has(c.city_id)).map((c) => c.city_id);
      if (unknown.length) return fail(`unknown city id(s): ${unknown.join(", ")}`);
      const input = p.data.cities.map((c) => ({ cityId: c.city_id, nights: c.nights }));
      const a = assessRoute(input, facts, graph, nightsBetween(state.trip.startDate, state.trip.endDate));
      if (a.nightsMismatch) return fail(`${a.nightsMismatch} — change the nights so the route fits the trip, or change the trip dates first`);
      // Overpacked is a conversation before it is a proposal: the traveller
      // hears the arithmetic first, and only their answer can overrule it.
      if (a.verdict === "overpacked" && (!p.data.traveller_insists || ctx.refusedOverpacked)) {
        ctx.refusedOverpacked = true;
        return fail(`not proposed: overpacked (${a.arithmetic}). Tell the traveller the arithmetic, suggest the cut and ask what they want. Propose this route as it is only after they answer that they want it anyway, with traveller_insists: true.`);
      }
      const dated = allocateDates(state.trip.startDate, input, state.trip.endDate);
      const after: RouteCity[] = p.data.cities.map((c, i) => ({
        cityId: c.city_id,
        name: facts.get(c.city_id)!.name,
        nights: c.nights,
        reason: c.reason,
        budgetBand: c.budget_band ?? null,
        arriveDate: dated[i].arriveDate,
        departDate: dated[i].departDate,
        tier: facts.get(c.city_id)!.tier,
      }));
      const routeDiff = routeDiffFrom(routeCitiesFrom(state), after, a);
      ctx.proposal = mergeProposals(ctx.proposal, { summary: routeDiff.summary, route: routeDiff, days: [] });
      return { result: j({ proposed: true, note: "The traveller sees this as a proposal with accept and reject. Nothing is applied yet.", assessment: compactAssessment(a) }) };
    }

    case "suggest_route": {
      const p = SuggestRoute.safeParse(rawInput);
      if (!p.success) return fail(`invalid input: ${p.error.issues[0].message}`);
      const [state, cities, graph] = await Promise.all([store.state(), store.cities(), store.graph()]);
      const nights = p.data.nights ?? nightsBetween(state.trip.startDate, state.trip.endDate);
      if (!nights) return fail("the trip has no dates yet — ask for dates or pass nights");
      const facts = factsMap(cities);
      // A ready-made trip first, so the chat offers what the picker does.
      // A trip a night shorter only when the model passed the nights and
      // the trip has no dates to fit: with dates, propose_route would
      // refuse it.
      const dated = nightsBetween(state.trip.startDate, state.trip.endDate);
      // With a start date, a trip whose must-see that start puts on a closed
      // day isn't offered: the picker would refuse that start.
      const readyMade = await readyMadeResult(store, nights, p.data.nights != null && !dated, cities, graph, state.trip.startDate ?? null);
      if (readyMade) return { result: j(readyMade) };
      const s = suggestRoute(nights, state.prefs.interestTags);
      const a = assessRoute(s.cities, facts, graph, nights);
      return {
        result: j({
          note: s.note,
          cities: s.cities.map((c) => ({ city_id: c.cityId, name: facts.get(c.cityId)?.name ?? c.cityId, nights: c.nights, reason: c.reason, coverage: coverageWords(facts.get(c.cityId)?.tier ?? "stub") })),
          assessment: compactAssessment(a),
        }),
      };
    }

    case "plan_days": {
      const p = PlanDays.safeParse(rawInput);
      if (!p.success) return failNotProposed(`invalid input: ${p.error.issues[0].message}`);
      const [accepted, cities, graph, bookings] = await Promise.all([store.state(), store.cities(), store.graph(), store.bookings()]);
      if (!accepted.trip.startDate) return failNotProposed("the trip has no start date yet — set dates first");
      // A route proposed earlier in this turn is what these days will be
      // accepted alongside, so plan against it, not the old one: otherwise
      // the days land in cities the new route no longer visits.
      const state = withProposedRoute(accepted, ctx.proposal);
      const facts = factsMap(cities);
      const byDate = plannedDates(state);
      const startDate = accepted.trip.startDate;
      const { endDate } = state.trip;
      let targets: { date: string; cityId: string }[];
      if (p.data.dates?.length) {
        targets = [];
        for (const d of p.data.dates) {
          // A day outside the trip would be stored and shown as a day of it.
          if (d.date < startDate || (endDate && d.date > endDate)) return failNotProposed(`${d.date} is outside the trip (${startDate} to ${endDate ?? "no end date"})`);
          const cityId = d.city_id ?? byDate.get(d.date);
          if (!cityId) return failNotProposed(`${d.date} is not in the accepted route and no city_id was given`);
          if (!facts.has(cityId)) return failNotProposed(`unknown city id: ${cityId}`);
          targets.push({ date: d.date, cityId });
        }
      } else {
        const existing = new Map(state.days.map((d) => [d.date, d]));
        targets = [...byDate.entries()].filter(([date]) => !(existing.get(date)?.items.length)).map(([date, cityId]) => ({ date, cityId }));
        if (!targets.length) return failNotProposed(state.cities.length ? "every day already has a plan — use replan_day with dates to change one" : "no accepted route yet — propose a route first");
      }
      // A date given twice is planned once, as given last.
      targets = [...new Map(targets.map((t) => [t.date, t])).values()].sort((x, y) => x.date.localeCompare(y.date));

      const travel = aroundCustomStops(travelFromGraph(graph, { mobility: state.prefs.mobility }));
      // A travel day starts after the move from the last stay. A day trip
      // there and back is not a move, and neither is the trip's first day.
      const moveOn = movesFor(state, graph, facts);
      // The first day starts after a booked arrival (flight or ride in).
      const arrivalOn = arrivalsFor(state, bookings, graph, facts);
      const arrivalLines = new Map<string, string>();
      const targetDates = new Set(targets.map((t) => t.date));
      // What a day the new route drops had is free again.
      const used = placesOn(ctx.proposal?.route ? daysKept(state) : state.days, ctx.proposal?.days ?? [], targetDates);
      const savedOn = (date: string) => state.days.find((d) => d.date === date)?.items ?? [];
      const planned = new Map<string, { diff: DayDiff; tier: CoverageTier }>();
      // Stops held for a ticket on a day planned for rain, by date, and the
      // days whose plan would miss one (proposed for no day), from the plan
      // each city's stay returns.
      const heldOn = new Map<string, string[]>();
      const clashes = new Map<string, string>();
      const skipped = targets.filter((t) => facts.get(t.cityId)!.tier === "stub").map((t) => `${t.date}: ${copy.plan.route.notCovered(facts.get(t.cityId)!.name)}`);
      // Every planned city's places at once, not one after another.
      const cityIds = [...new Set(targets.map((t) => t.cityId))].filter((c) => facts.get(c)!.tier !== "stub");
      const lists = await loadTogether(cityIds, (cityId) => store.places(cityId));
      const placesIn = new Map(cityIds.map((cityId, i) => [cityId, lists[i]]));
      // City by city: a place is in one city, so no stay's plan touches another's.
      for (const cityId of cityIds) {
        const { tier } = facts.get(cityId)!;
        const cityPlaces = placesIn.get(cityId)!;
        const byPlace = new Map(cityPlaces.map((x) => [x.id, x]));
        const mine = targets.filter((t) => t.cityId === cityId);
        const traveller = travellerFor(state.prefs, state.cities.find((c) => c.cityId === cityId)?.budgetBand ?? null);
        const pinsOn = (ts: typeof mine) => ts.flatMap((t) => savedOn(t.date).filter((i) => i.locked).map((i) => i.placeId));
        const stayWith = (done: DayDiff[]) => stayIn(state, cityId, [...(ctx.proposal?.days ?? []), ...targets, ...done], ctx.proposal?.route != null, ctx.today);
        // Each run of the stay brings its own clashes, so those reported
        // are the returned plan's (planStay may rerun and return the first).
        // One run over the stay's days. `kept`: days already found to clash,
        // left as saved from the start, their places used before any day is
        // planned (a later day's clash found in one run, so the run is redone).
        const once = (lastChance: string | undefined, kept: Map<string, string>): { days: DayDiff[]; clashes: Map<string, string> } => {
          const usedHere = new Set(used);
          for (const date of kept.keys()) for (const it of savedOn(date)) if (!isCustomStop(it.placeId)) usedHere.add(it.placeId);
          const days: DayDiff[] = [];
          const clashed = new Map(kept);
          for (const [ti, t] of mine.entries()) {
            if (kept.has(t.date)) continue;
            const existing = savedOn(t.date);
            // Pins, and the traveller's own free-text stops at their saved times.
            const customs = customStopsForPlan(existing, cityId, tier);
            const lockedMap = new Map<string, LockedItem>([...existing.filter((i) => i.locked && !isCustomStop(i.placeId)).map((i) => ({ placeId: i.placeId, name: i.name, startMin: i.startMin })), ...customs.locked].map((l) => [l.placeId, l]));
            const places = [...cityPlaces, ...customs.places];
            // A day planned for rain (0059) stays so, as in replan_day: a
            // change proposed this turn first, else the saved mark.
            const savedMark = accepted.days.find((d) => d.date === t.date)?.underCover === true;
            const marked = ctx.proposal?.days.find((d) => d.date === t.date)?.underCover ?? savedMark;
            const held = marked ? holdBooked(existing, bookedPlaceIds(bookings, places, t.date), lockedMap) : [];
            heldOn.set(t.date, held);
            const locked = [...lockedMap.values()];
            // A place pinned on a day still to come is seen that day.
            const usedPlaceIds = [...usedHere, ...pinsOn(mine.slice(ti + 1))];
            const input: DayInput = {
              date: t.date,
              cityId,
              places,
              traveller,
              travel,
              locked,
              usedPlaceIds,
              // A ticket the traveller holds lets a booking-required place in.
              bookedPlaceIds: bookedPlaceIds(bookings, places, t.date),
              move: moveOn(t.date, cityId),
              arrival: arrivalOn(t.date),
              // A long stay shares the city's places across its days, as planTrip does.
              cityDaysLeft: mine.slice(ti).reduce((s, x) => s + dayShare(traveller.pace, moveOn(x.date, cityId), usualDayStart(traveller.crowdTolerance)), 0),
              ...mainSightRule(stayWith(days), {
                date: t.date, cityId, places, traveller, used: usedPlaceIds, booked: (on) => bookedPlaceIds(bookings, places, on), lastChance: t.date === lastChance,
              }),
            };
            const rain = marked ? planDayUnderCover(input) : null;
            const day = rain ? rain.plan : planDay(input);
            restoreCustomStops(day, existing, { places, locked, travel, leaveByMin: moveOn(t.date, cityId)?.leaveByMin });
            if (day.arrivalLine) arrivalLines.set(t.date, day.arrivalLine);
            else arrivalLines.delete(t.date);
            if (rain?.littleUnderCover) day.warnings.push(littleUnderCoverLine(facts.get(cityId)!.name, day, byPlace));
            const clash = marked ? bookingClash(held, existing, day, byPlace) : null;
            if (clash) {
              // The day stays as saved: no later day takes its places.
              clashed.set(t.date, clash.line);
              for (const it of existing) if (!isCustomStop(it.placeId)) usedHere.add(it.placeId);
              continue;
            }
            for (const it of day.items) if (!isCustomStop(it.placeId)) usedHere.add(it.placeId);
            // The base is the day as saved, not as the proposed route leaves it:
            // that route drops a day in a city it no longer visits, but the
            // stale check at accept runs before the route is replaced.
            const saved = accepted.days.find((d) => d.date === t.date);
            const diff = timedBy(computeDayDiff(existing, day, places, saved?.items ?? []), state.trip.ridePicks);
            if (marked) markUnderCover(diff, byPlace, heldAtTime(held, existing), savedMark);
            else if (savedMark) {
              diff.underCover = false;
              diff.underCoverWas = true;
            }
            days.push(diff);
          }
          return { days, clashes: clashed };
        };
        // Days found to clash keep their places from the first day on: rerun
        // until no new day clashes (at most once per day of the stay).
        const plan = (lastChance?: string) => {
          const kept = new Map<string, string>();
          for (;;) {
            const run = once(lastChance, kept);
            const fresh = [...run.clashes].filter(([date]) => !kept.has(date));
            if (!fresh.length) return run;
            for (const [date, line] of fresh) kept.set(date, line);
          }
        };
        const stay = stayWith([]);
        const elsewhere = new Set([...used, ...stay.seenOn.map((x) => x.placeId)]);
        const top = topSights({
          cityId, places: cityPlaces, traveller, booked: (on) => bookedPlaceIds(bookings, cityPlaces, on),
          dates: [...new Set([...stay.toPlan, ...mine.map((t) => t.date)])].sort(), seen: new Set([...elsewhere, ...pinsOn(mine)]),
        });
        // A day of the stay not planned now may still have it.
        const leftForLater = top.openOn.some((on) => !mine.some((t) => t.date === on)) || top.ids.some((id) => elsewhere.has(id));
        const stayPlan = planStay(leftForLater || stay.dates.length === 1 ? [] : top.openOn, plan, (r) => r.days.some((d) => d.after.some((i) => top.ids.includes(i.placeId))));
        for (const diff of stayPlan.days) planned.set(diff.date, { diff, tier });
        for (const [date, line] of stayPlan.clashes) clashes.set(date, line);
      }
      for (const [date, line] of clashes) skipped.push(`${date}: ${line} This day stays as it is saved.`);
      const days = targets.flatMap((t) => planned.get(t.date)?.diff ?? []);
      const tiers = targets.flatMap((t) => planned.get(t.date)?.tier ?? []);
      if (!days.length) return failNotProposed(skipped.join("; ") || "nothing to plan");
      ctx.proposal = mergeProposals(ctx.proposal, { summary: `${days.length} day${days.length === 1 ? "" : "s"}`, days });
      return { result: j({ proposed: true, note: "Shown to the traveller as a proposal with accept and reject. Not applied yet.", days: days.map((d, i) => withArrival(dayNarration(d, tiers[i], heldOn.get(d.date)), arrivalLines.get(d.date))), skipped }) };
    }

    case "replan_day": {
      const p = ReplanDay.safeParse(rawInput);
      if (!p.success) return failNotProposed(`invalid input: ${p.error.issues[0].message}`);
      const r = await replanDay(store, p.data.date, p.data.ops, ctx.proposal?.days, ctx.today);
      if ("error" in r) return failNotProposed(r.error);
      ctx.proposal = mergeProposals(ctx.proposal, { summary: `${p.data.date} re-planned`, days: [r.diff] });
      return { result: j({ proposed: true, note: REPLAN_NOTE, day: { ...dayNarration(r.diff, r.tier, r.heldForBooking), ...(r.liftedLine ? { start_note: startNote(r.liftedLine) } : r.arrivalLine ? { start_note: arrivalNote(r.arrivalLine) } : {}) } }) };
    }

    case "get_place": {

      const p = GetPlace.safeParse(rawInput);
      if (!p.success) return fail(`invalid input: ${p.error.issues[0].message}`);
      const matches = await store.searchPlaces(p.data.query, p.data.city_id ?? null);
      if (!matches.length) {
        const own = await ownStopsNamed(store, p.data.query);
        if (own.length === 1) return { result: j({ matches: [], own_stop: own[0], note: OWN_STOP_NOTE }) };
        if (own.length) return { result: j({ matches: [], own_stops: own, note: `${OWN_STOP_NOTE} Several of their stops fit this name: ask which one if it matters.` }) };
        return { result: j({ matches: [], note: "nothing in the database matches — say you don't have it rather than guessing" }) };
      }
      return { result: j({ matches: matches.slice(0, 5).map(placeFacts) }) };
    }

    case "place_background": {
      const p = GetPlace.safeParse(rawInput);
      if (!p.success) return fail(`invalid input: ${p.error.issues[0].message}`);
      const matches = await store.searchPlaces(p.data.query, p.data.city_id ?? null);
      if (!matches.length) return { result: j({ matches: [], note: "nothing in the database matches — say you don't have it rather than guessing" }) };
      // The exact place or the only match; never a guess among several.
      const q = p.data.query.trim().toLowerCase();
      const place = matches.find((m) => m.id === q || m.name.toLowerCase() === q) ?? (matches.length === 1 ? matches[0] : undefined);
      if (!place) return { result: j({ matches: matches.slice(0, 5).map((m) => ({ id: m.id, name: m.name, city_id: m.cityId })), note: "several places match — ask the traveller which one, or call again with its id" }) };
      const background = await store.background(place.id);
      if (background) return { result: j({ id: place.id, name: place.name, background: background.body, sources: background.sources, checked: true }) };
      // Counted so the most-asked places get a checked background first.
      await store.noteBackgroundAsk(place.id);
      return { result: j({ id: place.id, name: place.name, background: null, note: "no checked background yet: you may give two or three sentences of widely known background from general knowledge, and say it is general background; nothing a traveller would act on" }) };
    }

    case "route_between": {
      const p = RouteBetween.safeParse(rawInput);
      if (!p.success) return fail(`invalid input: ${p.error.issues[0].message}`);
      const [graph, cities] = await Promise.all([store.graph(), store.cities()]);
      const atStation = (id: string) => ({ stationId: id, walkMin: 0, walkKnown: true, label: graph.stations.get(id)!.name });
      // A walk to the station is only counted when it is on record. The
      // journey never contains a number nobody verified.
      type Placed = { stationId: string; walkMin: number; walkKnown: boolean; label: string };
      // `leaving`: the journey starts there, so at a walk's end.
      const resolve = async (key: string, leaving = false): Promise<Placed | { ask: string }> => {
        if (graph.stations.has(key)) return atStation(key);
        // Named as a station ("Kyoto Station", "Nara (JR)"): that station.
        const named = stationsNamed(key, graph);
        const station = (): Placed | { ask: string } | null => {
          if (named.ids.length === 0) return null;
          if (named.ids.length === 1) return atStation(named.ids[0]);
          const which = named.ids.map((id) => `${id} (${graph.stations.get(id)!.name})`).join(" or ");
          return { ask: `"${key}" could be ${which}, so no journey was looked up. Ask the traveller which one, then call route_between with its id.` };
        };
        const said = named.explicit ? station() : null;
        if (said) return said;
        const hits = await store.searchPlaces(key, null);
        const place = (hit: (typeof hits)[number] | undefined): Placed | null => {
          const h = hit && leaving ? leavesFrom(hit) : hit;
          return h?.nearestStation ? { stationId: h.nearestStation, walkMin: h.stationWalkMin ?? 0, walkKnown: h.stationWalkMin != null, label: h.name } : null;
        };
        const hubOf = (cityId: string): Placed | null => {
          const hub = hubFor(cityId, graph);
          return hub ? atStation(hub) : null;
        };
        // A city by its name or id is its hub, not the first place whose
        // name holds it ("Kyoto" was the Imperial Palace).
        const byId = hits.find((h) => h.id === key);
        const city = byId ? undefined : cities.find((c) => c.id === key || placeKey(c.name) === placeKey(key));
        return (
          (city ? hubOf(city.id) : null) ??
          place(byId ?? hits[0]) ??
          (hits.length ? null : place(await placeOtherwiseNamed(key, store))) ??
          station() ??
          hubOf(key) ??
          { ask: `can't place "${key}": no station, city or Bento place goes by that name, so no journey was looked up. Call get_place with the place's name and pass its id here, or pass a station id or name, such as "kyoto" or "Kyoto Station".` }
        );
      };
      const [a, b] = await Promise.all([resolve(p.data.from, true), resolve(p.data.to)]);
      if ("ask" in a) return fail(a.ask);
      if ("ask" in b) return fail(b.ask);
      const r = a.walkMin || b.walkMin ? placeRoute(graph, a, b) : route(graph, a.stationId, b.stationId);
      if (!r) return { result: j({ route: null, note: `no route in the graph between ${a.label} and ${b.label} — say you can't give the journey yet` }) };
      const d = describeRoute(r);
      const notes: string[] = [];
      if (!a.walkKnown) notes.push(`the walk from ${a.label} to ${graph.stations.get(a.stationId)?.name ?? a.stationId} is not on record and is not included`);
      if (!b.walkKnown) notes.push(`the walk from ${graph.stations.get(b.stationId)?.name ?? b.stationId} to ${b.label} is not on record and is not included`);
      return { result: j({ from: a.label, to: b.label, summary: d.summary, legs: d.lines, walk_in_min: a.walkKnown ? a.walkMin || undefined : null, walk_out_min: b.walkKnown ? b.walkMin || undefined : null, notes: notes.length ? notes : undefined }) };
    }

    case "check_rail_passes": {
      const p = CheckRailPasses.safeParse(rawInput ?? {});
      if (!p.success) return fail(`invalid input: ${p.error.issues[0].message}`);
      return { result: j(await railPasses(store, ctx.today)) };
    }

    default:
      return fail(`unknown tool ${name}`);
  }
}
