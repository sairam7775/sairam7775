/** The trip store with no database: the drafted corridor treated as
 *  verified, the hand-seeded graph, and state in memory. What the eval set
 *  and the tests run against. Never used by the product. */
import type { PlaceInput } from "@/lib/engine/types";
import { CITY_HUBS, type CityFacts } from "@/lib/engine/route";
import { buildGraph, type Graph } from "@/lib/transit/graph";
import { stations, edges } from "@/lib/transit/seed/kansai-sanyo";
import { kyoto } from "@/lib/places/seed/kyoto";
import { osaka } from "@/lib/places/seed/osaka";
import { nara } from "@/lib/places/seed/nara";
import { hiroshima } from "@/lib/places/seed/hiroshima";
import { miyajima } from "@/lib/places/seed/miyajima";
import { himeji } from "@/lib/places/seed/himeji";
import type { PlaceSeed } from "@/lib/places/seed/types";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import type { CoverageTier } from "@/lib/types";
import { baseMatches, ridePicksMatch, type DayBaseItem, type Proposal } from "./diff";
import { isCustomStop } from "./custom-stop";
import { copy } from "@/copy";
import { allocateDates } from "@/lib/engine/route";
import { DEFAULT_PREFS, nightsBetween, planDateChange, shiftDate, StaleDayError, type ChatTurn, type SwapRoute, type SwapWrite, type DayCheck, type DayRow, type Prefs, type PrefsPatch, type TripCityRow, type TripMeta, type TripPatch, type TripState, type TripStore, swapRouteOf } from "./store";
import type { TicketLike } from "@/lib/vault/match";
import type { PlaceBackground } from "@/lib/places/backgrounds";
import { shiftConflicts, shiftRefusal, staleDayDates } from "./shift";

const CORRIDOR: { id: string; name: string; tier: CoverageTier }[] = [
  { id: "kyoto-city", name: "Kyoto", tier: "deep" },
  { id: "osaka-city", name: "Osaka", tier: "deep" },
  { id: "nara-city", name: "Nara", tier: "deep" },
  { id: "hiroshima-city", name: "Hiroshima", tier: "deep" },
  { id: "miyajima", name: "Miyajima", tier: "outline" },
  { id: "himeji", name: "Himeji", tier: "outline" },
];

/** Cities Bento lists but does not know — so "plan my days in Takayama"
 *  has something honest to bounce off. */
const STUBS: { id: string; name: string }[] = [
  { id: "tokyo-city", name: "Tokyo" },
  { id: "takayama", name: "Takayama" },
  { id: "kanazawa", name: "Kanazawa" },
  { id: "hakone", name: "Hakone" },
  { id: "nikko", name: "Nikko" },
  { id: "kobe", name: "Kobe" },
];

const SEEDS = { "kyoto-city": kyoto, "osaka-city": osaka, "nara-city": nara, "hiroshima-city": hiroshima, miyajima, himeji } as const;

export interface WiderWorld {
  cities: { id: string; name: string; tier: CoverageTier }[];
  graph: Graph;
  places: Record<string, PlaceSeed[]>;
}

export interface MemorySetup {
  trip?: Partial<TripMeta>;
  prefs?: Partial<Prefs>;
  cities?: { cityId: string; nights: number; reason?: string; budgetBand?: TripCityRow["budgetBand"] }[];
  days?: DayRow[];
  bookings?: TicketLike[];
  /** Override a city's tier — e.g. make Kyoto a stub to test the refusal. */
  tiers?: Record<string, CoverageTier>;
  /** Earlier turns. An assistant turn may carry a proposal and its status,
   *  so a scenario can start with a proposal waiting for an answer. */
  history?: (ChatTurn & { proposal?: Proposal; status?: "proposed" | "accepted" | "rejected" })[];
  /** Checked backgrounds by place id. */
  backgrounds?: Record<string, { body: string; sources: string[] }>;
  /** Cities, trains and places beyond the corridor, for the scenarios that
   *  need them (evals/flown.ts). Its graph replaces the corridor's. */
  wider?: WiderWorld;
  /** A scenario's own facts for a place, over its seed (dated hours, 0046). */
  placeOverrides?: Record<string, Partial<PlaceInput>>;
}

export class MemoryStore implements TripStore {
  trip: TripMeta;
  prefs: Prefs;
  tripCities: TripCityRow[] = [];
  days: DayRow[] = [];
  ticketRows: TicketLike[] = [];
  messages: (ChatTurn & { id: string; proposal: Proposal | null; status: "proposed" | "accepted" | "rejected" | null })[] = [];
  readonly tiers: Record<string, CoverageTier>;
  /** Place ids asked about with no checked background, in order. */
  asks: string[] = [];
  private readonly backgrounds: Record<string, { body: string; sources: string[] }>;
  private readonly placeOverrides: Record<string, Partial<PlaceInput>>;
  private readonly known: typeof CORRIDOR;
  private readonly stubs: typeof STUBS;
  private readonly seeds: Record<string, PlaceSeed[]>;
  private g: Graph | null = null;
  private placeCache = new Map<string, PlaceInput[]>();
  private seq = 0;

  constructor(setup: MemorySetup = {}) {
    this.trip = { id: "trip-mem", title: "Test trip", startDate: null, endDate: null, partySize: 1, status: "planning", ...setup.trip };
    // Deep copies throughout: in SupabaseStore the stored answers are a
    // database row, which no caller's list can change, and each request
    // builds a new store. Here the stored answers are this object, so no
    // caller's list may be shared with it or with DEFAULT_PREFS.
    this.prefs = structuredClone({ ...DEFAULT_PREFS, ...setup.prefs, set: setup.prefs ? (setup.prefs.set ?? true) : false });
    this.known = [...CORRIDOR, ...(setup.wider?.cities ?? [])];
    this.stubs = STUBS.filter((c) => !this.known.some((k) => k.id === c.id));
    this.seeds = { ...SEEDS, ...setup.wider?.places };
    this.g = setup.wider?.graph ?? null;
    this.tiers = { ...Object.fromEntries(this.known.map((c) => [c.id, c.tier])), ...setup.tiers };
    this.backgrounds = { ...setup.backgrounds };
    this.placeOverrides = structuredClone(setup.placeOverrides ?? {});
    if (setup.cities) this.setRoute(setup.cities.map((c) => ({ cityId: c.cityId, nights: c.nights, reason: c.reason ?? null, budgetBand: c.budgetBand ?? null })));
    this.days = setup.days ? setup.days.map((d) => ({ ...d, items: d.items.map((i) => ({ ...i })) })) : [];
    this.ticketRows = setup.bookings ? setup.bookings.map((b) => ({ ...b })) : [];
    for (const h of setup.history ?? []) this.messages.push({ role: h.role, content: h.content, id: `m${++this.seq}`, proposal: h.proposal ?? null, status: h.status ?? null });
  }

  private cityName(id: string) {
    return this.known.find((c) => c.id === id)?.name ?? this.stubs.find((c) => c.id === id)?.name ?? id;
  }

  /** A known city's name and coverage; null for an id the catalogue lacks. */
  private dayCity(id: string): { name: string; tier: CoverageTier } | null {
    const known = this.known.some((c) => c.id === id) || this.stubs.some((c) => c.id === id);
    return known ? { name: this.cityName(id), tier: this.tiers[id] ?? "stub" } : null;
  }

  private setRoute(list: { cityId: string; nights: number; reason: string | null; budgetBand: TripCityRow["budgetBand"] }[]) {
    const dated = allocateDates(this.trip.startDate, list, this.trip.endDate);
    this.tripCities = list.map((c, i) => ({
      cityId: c.cityId,
      name: this.cityName(c.cityId),
      tier: this.tiers[c.cityId] ?? "stub",
      nights: c.nights,
      sortOrder: i,
      budgetBand: c.budgetBand,
      reason: c.reason,
      arriveDate: dated[i].arriveDate,
      departDate: dated[i].departDate,
    }));
  }

  async state(): Promise<TripState> {
    const pending = [...this.messages].reverse().find((m) => m.status === "proposed");
    return {
      trip: { ...this.trip },
      prefs: structuredClone(this.prefs),
      cities: this.tripCities.map((c) => ({ ...c })),
      // Each day's own city, as SupabaseStore reads it with the day.
      days: this.days.map((d) => ({ ...d, city: d.cityId ? this.dayCity(d.cityId) : null, items: d.items.map((i) => ({ ...i })) })).sort((a, b) => a.date.localeCompare(b.date)),
      pendingProposal: pending ? { id: pending.id, summary: pending.proposal!.summary } : null,
    };
  }

  async setAutoApplyDates(on: boolean): Promise<void> {
    this.prefs = { ...this.prefs, autoApplyDates: on };
  }

  async savePreferences(p: PrefsPatch): Promise<Prefs> {
    const clean = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined));
    this.prefs = structuredClone({ ...this.prefs, ...clean, set: true });
    return structuredClone(this.prefs);
  }

  /** The same refusals as the Supabase store, nothing written. */
  private async checkDates(p: TripPatch, route: { nights: number }[] = this.tripCities) {
    const planned = this.days.filter((d) => d.items.length);
    const change = planDateChange(this.trip, p, route, planned.map((d) => d.date));
    if (change.error) throw new Error(change.error);
    if (change.changed && change.shift && planned.length) {
      const cityIds = [...new Set(planned.map((d) => d.cityId).filter((c): c is string => Boolean(c)))];
      const lists = await Promise.all(cityIds.map((c) => this.places(c)));
      const conflicts = shiftConflicts(planned, new Map(lists.flat().map((x) => [x.id, x])), this.ticketRows, change.shift);
      if (conflicts.length) throw new Error(shiftRefusal(conflicts));
    }
    return change;
  }

  async previewTripDates(p: TripPatch, route?: { nights: number }[]): Promise<TripMeta> {
    const change = await this.checkDates(p, route);
    return {
      ...this.trip,
      ...(change.changed ? { startDate: change.startDate, endDate: change.endDate } : {}),
      ...(p.partySize !== undefined ? { partySize: p.partySize } : {}),
      ...(p.title !== undefined ? { title: p.title } : {}),
    };
  }

  /** `keep` is a proposal being accepted, never closed here. */
  async setTripDates(p: TripPatch, route?: { nights: number }[], keep?: string): Promise<TripMeta> {
    const change = await this.checkDates(p, route);
    if (p.partySize !== undefined) this.trip.partySize = p.partySize;
    if (p.title !== undefined) this.trip.title = p.title;
    if (!change.changed) return { ...this.trip };
    this.trip.startDate = change.startDate;
    this.trip.endDate = change.endDate;
    if (change.shift) for (const d of this.days) d.date = shiftDate(d.date, change.shift);
    if (this.tripCities.length) this.setRoute(this.tripCities.map((c) => ({ cityId: c.cityId, nights: c.nights, reason: c.reason, budgetBand: c.budgetBand })));
    // As SupabaseStore's prepareDates: day plans are written against
    // particular dates, so open ones are closed; an open route stays open
    // only while it still fits the new dates.
    const tripNights = nightsBetween(change.startDate, change.endDate);
    for (const m of this.messages) {
      if (m.status !== "proposed" || !m.proposal || m.id === keep) continue;
      const routeNights = m.proposal.route?.after.reduce((s, c) => s + c.nights, 0);
      const misfit = routeNights !== undefined && tripNights != null && routeNights > tripNights;
      if (m.proposal.days.length > 0 || misfit) m.status = "rejected";
    }
    return { ...this.trip };
  }

  async cities(): Promise<CityFacts[]> {
    const corridor = this.known.map((c) => ({
      id: c.id,
      name: c.name,
      tier: this.tiers[c.id] ?? c.tier,
      verifiedPlaces: (this.tiers[c.id] ?? c.tier) === "stub" ? 0 : (this.seeds[c.id]?.length ?? 0),
      transitNote: null,
      hubStation: CITY_HUBS[c.id] ?? null,
    }));
    const stubs = this.stubs.map((c) => ({ id: c.id, name: c.name, tier: (this.tiers[c.id] ?? "stub") as CoverageTier, verifiedPlaces: 0, transitNote: null, hubStation: null }));
    return [...corridor, ...stubs];
  }

  async places(cityId: string): Promise<PlaceInput[]> {
    if (!this.placeCache.has(cityId)) {
      const seeds = this.seeds[cityId] ?? [];
      const tier = this.tiers[cityId] ?? "stub";
      this.placeCache.set(cityId, seeds.map((s) => ({ ...seedToPlaceInput(s, { tier, status: "verified" }), ...this.placeOverrides[s.id] })));
    }
    return this.placeCache.get(cityId)!;
  }

  async searchPlaces(query: string, cityId?: string | null): Promise<PlaceInput[]> {
    const q = query.toLowerCase().trim();
    const ids = cityId ? [cityId] : Object.keys(this.seeds);
    const out: PlaceInput[] = [];
    for (const id of ids) for (const p of await this.places(id)) {
      if (p.id === q || p.name.toLowerCase().includes(q) || p.id.includes(q.replace(/\s+/g, "-"))) out.push(p);
    }
    return out.sort((a, b) => (a.id === q ? -1 : b.id === q ? 1 : b.signature - a.signature)).slice(0, 8);
  }

  async bookings(): Promise<TicketLike[]> {
    return this.ticketRows.map((b) => ({ ...b }));
  }

  async graph(): Promise<Graph> {
    if (!this.g) this.g = buildGraph(stations, edges);
    return this.g;
  }

  async background(placeId: string): Promise<PlaceBackground | null> {
    const b = this.backgrounds[placeId];
    return b ? { placeId, body: b.body, sources: [...b.sources] } : null;
  }

  async noteBackgroundAsk(placeId: string): Promise<void> {
    this.asks.push(placeId);
  }

  async history(limit: number): Promise<ChatTurn[]> {
    return this.messages.slice(-limit).map((m) => ({ role: m.role, content: m.content }));
  }

  async append(role: "user" | "assistant", content: string, proposal?: Proposal | null): Promise<{ id: string }> {
    const id = `m${++this.seq}`;
    this.messages.push({ id, role, content, proposal: proposal ?? null, status: proposal ? "proposed" : null });
    return { id };
  }

  async saveDay(day: DayRow, expect?: DayCheck): Promise<void> {
    const items = day.items.map((i, idx) => ({ ...i, sortOrder: idx }));
    const existing = this.days.find((x) => x.date === day.date);
    // As replace_day_items_checked (0038): only onto the day the edit read,
    // its stops and its saved city.
    if (expect && (!baseMatches(expect.base, existing?.items ?? []) || (existing?.cityId ?? null) !== expect.wasCity)) throw new StaleDayError(copy.day.addPlace.errors.dayChanged);
    if (existing) {
      existing.cityId = day.cityId;
      existing.items = items;
    } else this.days.push({ date: day.date, cityId: day.cityId, items });
  }

  async swapDays(days: [SwapWrite, SwapWrite], route: SwapRoute): Promise<void> {
    // As swap_day_plans (0037): the route and both days checked, then both written.
    if (JSON.stringify(swapRouteOf(await this.state())) !== JSON.stringify(route)) throw new StaleDayError(copy.day.swap.errors.changed);
    for (const w of days) {
      const existing = this.days.find((x) => x.date === w.day.date);
      if (!baseMatches(w.base, existing?.items ?? []) || (existing?.cityId ?? null) !== w.wasCity) throw new StaleDayError(copy.day.swap.errors.changed);
    }
    for (const w of days) await this.saveDay(w.day);
  }

  async chooseRide(picks: string[], was: string[]): Promise<void> {
    if (JSON.stringify(this.trip.ridePicks ?? []) !== JSON.stringify(was)) throw new StaleDayError(copy.trip.travelDay.choice.changed);
    this.trip.ridePicks = [...picks];
  }

  async applyProposal(p: Proposal, messageId?: string): Promise<void> {
    const message = messageId ? this.messages.find((m) => m.id === messageId) : this.messages.find((m) => m.proposal === p && m.status === "proposed");
    if (messageId && message?.status !== "proposed") throw new Error(copy.trip.proposals.answered);
    if (p.dates && (this.trip.startDate !== p.dates.before.startDate || this.trip.endDate !== p.dates.before.endDate)) {
      throw new Error("the trip dates changed while this was open. Ask again.");
    }
    // Only what the proposal changes, as in the database store.
    const datePatch: TripPatch | null = p.dates ? {
      startDate: p.dates.after.startDate,
      endDate: p.dates.after.endDate,
      ...(p.dates.after.partySize !== p.dates.before.partySize ? { partySize: p.dates.after.partySize } : {}),
      ...(p.dates.after.title !== p.dates.before.title ? { title: p.dates.after.title } : {}),
    } : null;
    if (p.dates && datePatch) {
      const d = p.dates;
      // In memory there is no transaction: check everything first, so a
      // refusal leaves the trip as it was, the way the database does. The
      // date move is checked before the days, as the database store checks
      // it (prepareDates) before the RPC compares them; such a refusal
      // leaves the proposal open.
      if (p.route) {
        const tripNights = nightsBetween(d.after.startDate, d.after.endDate);
        const routeNights = p.route.after.reduce((s, c) => s + c.nights, 0);
        if (tripNights != null && routeNights > tripNights) throw new Error(`the route is ${routeNights} nights and the trip is now ${tripNights}`);
      }
      await this.checkDates(datePatch, p.route?.after);
    }
    // A date proposal's days are planned on its new dates (set_trip_dates
    // refuses to come after plan_days in a turn), so each base is the day
    // saved now on its date before the shift (0041).
    const shift = p.dates && this.trip.startDate && p.dates.after.startDate ? nightsBetween(this.trip.startDate, p.dates.after.startDate)! : 0;
    if (!ridePicksMatch(p, this.trip.ridePicks) || p.days.some((d) => d.base !== undefined &&
      !baseMatches(d.base, this.days.find((x) => x.date === shiftDate(d.date, -shift))?.items ?? []))) {
      if (message) message.status = "rejected";
      throw new Error(copy.trip.proposals.staleDay);
    }
    if (datePatch) await this.setTripDates(datePatch, p.route?.after, message?.id);
    if (p.route) {
      this.setRoute(p.route.after.map((c) => ({ cityId: c.cityId, nights: c.nights, reason: c.reason, budgetBand: c.budgetBand })));
      // Same rule as apply_proposal in the database: a day the new route no
      // longer gives to its city is dropped, not left to out-vote the route.
      const stale = new Set(staleDayDates(this.days, this.tripCities));
      this.days = this.days.filter((d) => !stale.has(d.date));
    }
    for (const d of p.days) {
      const items = d.after.map((it, i) => ({
        placeId: it.placeId,
        ...(isCustomStop(it.placeId) ? { customName: it.name } : {}),
        name: it.name,
        sortOrder: i,
        startMin: it.startMin,
        durationMin: it.durationMin,
        locked: it.locked,
        reason: it.reason,
        reasonTerms: it.reasonTerms,
        arriveMode: it.arriveMode,
        arriveMinutes: it.arriveMinutes,
        arriveDetail: it.arriveDetail,
      }));
      const existing = this.days.find((x) => x.date === d.date);
      if (existing) {
        existing.cityId = d.cityId;
        existing.items = items;
      } else this.days.push({ date: d.date, cityId: d.cityId, items });
    }
    // As apply_proposal (0036): this proposal is accepted, and every other
    // open one described a trip that no longer exists, so it is closed.
    if (message) message.status = "accepted";
    for (const m of this.messages) if (m.status === "proposed") m.status = "rejected";
  }
}
