/** The trip store over Supabase, as the signed-in user. Every read and
 *  write goes through RLS; places arrive through places_public, so a draft
 *  is as invisible to Bento Man as it is to the traveller. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlaceInput } from "@/lib/engine/types";
import { PLACE_COLUMNS, rowToPlace } from "@/lib/engine/load";
import { allocateDates, type CityFacts } from "@/lib/engine/route";
import { SupabaseCatalogue } from "@/lib/places/catalogue";
import { isSupabaseTimeout } from "@/lib/supabase/timeout";
import type { Graph } from "@/lib/transit/graph";
import type { CoverageTier } from "@/lib/types";
import { foundTrip } from "@/lib/trips/found-trip";
import { PREF_COLUMNS, prefsFromRow } from "./prefs-row";
import { clock, ProposalSchema, ridePicksMatch, type DatesDiff, type Proposal } from "./diff";
import { shiftConflicts, shiftRefusal } from "./shift";
import { customStopKey, isCustomStop } from "./custom-stop";
import { DEFAULT_PREFS, OutcomeUnknownError, PlanChangedError, StaleDayError, TripNotFoundError, planDateChange, type ChatTurn, type DayCheck, type DayRow, type Prefs, type PrefsPatch, type SwapRoute, type SwapWrite, type TripMeta, type TripPatch, type TripState, type TripSeen, type TripStore } from "./store";
import type { TicketLike } from "@/lib/vault/match";
import { loadBackgrounds, type PlaceBackground } from "@/lib/places/backgrounds";
import { copy } from "@/copy";

const toMin = (t: string | null): number | null => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null);

/** A day's own city from the join on `itinerary_days`, whichever shape
 *  the client gives it (one row or a one-row list). */
function dayCity(c: unknown): { name: string; tier: CoverageTier } | null {
  const row = (Array.isArray(c) ? c[0] : c) as { name?: string; coverage_tier?: string } | null | undefined;
  if (!row?.name) return null;
  return { name: row.name, tier: (row.coverage_tier ?? "stub") as CoverageTier };
}

/** Why a route cannot be laid on the trip's dates, or null if it can. */
/** The route as replace_trip_route takes it, laid on `trip`'s dates, or
 *  null. Refused when the route doesn't fit those dates. */
function routeRows(p: Proposal, trip: { startDate: string | null; endDate: string | null }): unknown {
  if (!p.route) return null;
  const misfit = routeMisfit(trip, p.route.after);
  if (misfit) throw new Error(misfit);
  const dated = allocateDates(trip.startDate, p.route.after, trip.endDate);
  return p.route.after.map((c, i) => ({
    city_id: c.cityId,
    nights: c.nights,
    sort_order: i,
    budget_band: c.budgetBand ?? "",
    reason: c.reason ?? "",
    arrive_date: dated[i].arriveDate ?? "",
    depart_date: dated[i].departDate ?? "",
  }));
}

/** Postgres's undefined column (42703), as PostgREST passes it on, for
 *  under_cover: the database is from before 0059. */
const lacksUnderCover = (e: unknown) => e != null && typeof e === "object" &&
  (e as { code?: unknown }).code === "42703" && /\bunder_cover\b/.test(String((e as { message?: unknown }).message ?? ""));
/** Said once per server process, as a warning: expected while 0059 waits. */
let saidNoUnderCover = false;

function dayRows(p: Proposal) {
  return p.days.map((d) => ({
    date: d.date,
    city_id: d.cityId ?? "",
    ...(d.base !== undefined ? { base: d.base } : {}),
    // Planned for rain, or no longer (0059): sent only when the proposal
    // says, so every other proposal's days are as before.
    ...(d.underCover !== undefined ? { under_cover: d.underCover } : {}),
    // The mark it was made against: a day whose mark changed since is stale.
    ...(d.underCoverWas !== undefined ? { under_cover_was: d.underCoverWas } : {}),
    items: d.after.map((it, i) => dayItemRow({
      // A kept free-text stop (0036) is written back as itself.
      placeId: it.placeId, customName: isCustomStop(it.placeId) ? it.name : null, startMin: it.startMin, durationMin: it.durationMin, locked: it.locked, reason: it.reason,
      reasonTerms: it.reasonTerms, arriveMode: it.arriveMode, arriveMinutes: it.arriveMinutes, arriveDetail: it.arriveDetail,
    }, i)),
  }));
}

function routeMisfit(trip: { startDate: string | null; endDate: string | null }, cities: { nights: number }[]): string | null {
  if (!trip.startDate || !trip.endDate) return null;
  const tripNights = Math.round((Date.parse(trip.endDate) - Date.parse(trip.startDate)) / 86_400_000);
  const routeNights = cities.reduce((s, c) => s + c.nights, 0);
  return routeNights > tripNights
    ? copy.plan.dates.routeLonger(routeNights, tripNights)
    : null;
}

/** An error's text as the chat loop words a tool that threw. */
const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** PostgREST's answer when the database has no function with the argument
 *  names sent (PGRST202): nothing ran. Until 0054 is live the new checked
 *  functions are missing, so each write then makes the call from before,
 *  which is safe because the first one did nothing. */
function missingFunction(error: { code?: string } | null): boolean {
  return error?.code === "PGRST202";
}

/** The answer to selecting trip_seen from a database without 0054: an
 *  undefined column (42703) naming it. Anything else is a real failure. */
function missingSeen(error: { code?: string; message?: string } | null): boolean {
  return error?.code === "42703" && /trip_seen/.test(error.message ?? "");
}

/** Says, in the server log, that a write or read took the path from
 *  before 0054 (unchecked for the plan): names only, never a value of the
 *  traveller's. */
function fellBack(what: string): void {
  console.warn(`0054 missing on the database: ${what}, used the version from before`);
}

/** Two fingerprints are the same trip (0054's itinerary_seen: two dates
 *  and two hashes). Null or missing is never the same as anything. */
function sameSeen(a: TripSeen | null | undefined, b: TripSeen | null | undefined): boolean {
  if (!a || !b) return false;
  return (["start", "end", "route", "days"] as const).every((k) => (a[k] ?? null) === (b[k] ?? null));
}

const TRIP_COLUMNS = "id, title, start_date, end_date, party_size, status, ride_picks";

export class SupabaseStore implements TripStore {
  // Each request owns its store. Share in-flight reads too; trip writes
  // discard state so a later tool sees the accepted change.
  private stateCache: Promise<TripState> | null = null;
  // Cities, places and the graph: the shared reader, one per store.
  private readonly catalogue: SupabaseCatalogue;
  /** The fingerprint of the FIRST state this request read (0054), which
   *  a proposal it stores is stamped with: never a later read, which could
   *  include a change the tools never saw. Undefined until a state read;
   *  null from a database without 0054. */
  private firstSeen: TripSeen | null | undefined = undefined;
  /** What this request's last date change left the trip as (0054's
   *  update_trip_dates returns it), for restamp. */
  private leftSeen: TripSeen | null = null;

  constructor(
    private readonly db: SupabaseClient,
    readonly tripId: string,
    readonly userId: string,
    /** Where the train network comes from (see `SupabaseCatalogue`). */
    graph?: () => Promise<Graph>,
  ) {
    this.catalogue = new SupabaseCatalogue(db, graph);
  }

  /** One read per request, but each caller gets its own copy: a trial (a
   *  proposal, a re-plan, a preview) may change what it read, and the next
   *  reader still sees the trip as saved, as MemoryStore's copies do. */
  async state(): Promise<TripState> {
    const shared = this.stateCache ??= this.loadState().catch((error) => {
      this.stateCache = null;
      throw error;
    });
    return structuredClone(await shared);
  }

  /** The trip's days with their stops, and each day's rain mark (0059). A
   *  database from before 0059 has no under_cover: read again without it
   *  (an undefined column, 42703, naming it), every day unmarked. */
  private async readDays() {
    const marked = await this.db.from("itinerary_days").select("id, date, city_id, under_cover, cities(name, coverage_tier), itinerary_items(id, place_id, custom_name, sort_order, start_time, duration_min, locked, reason, reason_terms, arrive_mode, arrive_minutes, arrive_detail)").eq("trip_id", this.tripId).order("date");
    if (!lacksUnderCover(marked.error)) return marked;
    if (!saidNoUnderCover) console.warn("itinerary_days has no under_cover yet (migration 0059): days planned for rain aren't remembered.");
    saidNoUnderCover = true;
    const plain = await this.db.from("itinerary_days").select("id, date, city_id, cities(name, coverage_tier), itinerary_items(id, place_id, custom_name, sort_order, start_time, duration_min, locked, reason, reason_terms, arrive_mode, arrive_minutes, arrive_detail)").eq("trip_id", this.tripId).order("date");
    return { ...plain, data: plain.data?.map((d) => ({ ...d, under_cover: false })) ?? null };
  }

  private async loadState(): Promise<TripState> {
    // The trip and its fingerprint FIRST, the plan after (0054): a proposal
    // stamped with it, or a date change sent with it, is then judged against
    // a plan no newer than the one worked from. Read alongside, a newer
    // fingerprint could pass an older plan off as current.
    const trip = await this.readTrip();
    const [prefs, cities, days, pending] = await Promise.all([
      this.db.from("user_preferences").select(PREF_COLUMNS).eq("user_id", this.userId).maybeSingle(),
      this.db.from("trip_cities").select("city_id, nights, sort_order, budget_band, reason, arrive_date, depart_date, cities(name, coverage_tier)").eq("trip_id", this.tripId).order("sort_order"),
      this.readDays(),
      this.db.from("chat_messages").select("id, proposed_diff").eq("trip_id", this.tripId).eq("diff_status", "proposed").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const found = foundTrip(trip);
    if (!found) throw new TripNotFoundError();
    if (prefs.error) throw prefs.error;
    if (cities.error) throw cities.error;
    if (days.error) throw days.error;

    // Item names come from the gate, not a join on places (no user grant).
    const placeIds = [...new Set((days.data ?? []).flatMap((d) => (d.itinerary_items ?? []).map((i) => i.place_id)).filter(Boolean))] as string[];
    const names = new Map<string, { name: string; nameJa: string | null }>();
    if (placeIds.length) {
      const { data } = await this.db.from("places_public").select("id, name, name_ja").in("id", placeIds);
      for (const p of data ?? []) names.set(p.id, { name: p.name, nameJa: p.name_ja ?? null });
    }

    const seen = (found as { trip_seen?: TripSeen | null }).trip_seen ?? null;
    if (this.firstSeen === undefined) this.firstSeen = seen;

    const p = prefs.data;
    const dayRows: DayRow[] = (days.data ?? []).map((d) => ({
      id: d.id,
      date: d.date,
      cityId: d.city_id,
      city: dayCity(d.cities),
      // Only a day planned for rain carries it, so others keep their shape.
      ...(d.under_cover ? { underCover: true } : {}),
      items: [...(d.itinerary_items ?? [])]
        // A tie (never written: each save numbers the stops 0, 1, 2…) is
        // still read in one order.
        .sort((a, b) => a.sort_order - b.sort_order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        .map((i) => ({
          id: i.id,
          // A free-text stop (0036) has no place: its key is its name's.
          placeId: i.place_id ?? (i.custom_name ? customStopKey(i.custom_name) : null) ?? `${i.id}`,
          customName: i.custom_name ?? null,
          name: i.custom_name ?? names.get(i.place_id)?.name ?? copy.plan.day.savedStop,
          mapName: names.get(i.place_id)?.name ?? null,
          nameJa: names.get(i.place_id)?.nameJa ?? null,
          sortOrder: i.sort_order,
          startMin: toMin(i.start_time),
          durationMin: i.duration_min,
          locked: i.locked,
          reason: i.reason,
          reasonTerms: i.reason_terms ?? [],
          arriveMode: i.arrive_mode,
          arriveMinutes: i.arrive_minutes,
          arriveDetail: i.arrive_detail,
        })),
    }));

    return {
      trip: { id: found.id, title: found.title, startDate: found.start_date, endDate: found.end_date, partySize: found.party_size, status: found.status, ridePicks: found.ride_picks ?? [] },
      prefs: p ? prefsFromRow(p) : { ...DEFAULT_PREFS },
      cities: (cities.data ?? []).map((c) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const city = c.cities as any;
        return {
          cityId: c.city_id,
          name: city?.name ?? c.city_id,
          tier: (city?.coverage_tier ?? "stub") as CoverageTier,
          nights: c.nights,
          sortOrder: c.sort_order,
          budgetBand: c.budget_band,
          reason: c.reason,
          arriveDate: c.arrive_date,
          departDate: c.depart_date,
        };
      }),
      days: dayRows,
      pendingProposal: pending.data?.proposed_diff ? { id: pending.data.id, summary: String((pending.data.proposed_diff as { summary?: string }).summary ?? "proposal") } : null,
      seen,
    };
  }

  /** The trip row with its fingerprint (trip_seen, 0054). A database
   *  without 0054 has no such column: the row is read again without it,
   *  and every write then goes to the functions from before. */
  private async readTrip() {
    const read = await this.db.from("trips").select(`${TRIP_COLUMNS}, trip_seen`).eq("id", this.tripId).maybeSingle();
    if (!missingSeen(read.error)) return read;
    fellBack("trips.trip_seen");
    return this.db.from("trips").select(TRIP_COLUMNS).eq("id", this.tripId).maybeSingle();
  }

  async savePreferences(p: PrefsPatch): Promise<Prefs> {
    const row: Record<string, unknown> = { user_id: this.userId, onboarded: true };
    if (p.pace !== undefined) row.pace = p.pace;
    if (p.interestTags !== undefined) row.interest_tags = p.interestTags;
    if (p.energy !== undefined) row.energy = p.energy;
    if (p.crowdTolerance !== undefined) row.crowd_tolerance = p.crowdTolerance;
    if (p.discovery !== undefined) row.discovery = p.discovery;
    if (p.excludes !== undefined) row.excludes = p.excludes;
    if (p.mobility !== undefined) row.mobility = p.mobility;
    if (p.dietary !== undefined) row.dietary = p.dietary;
    if (p.displayCurrency !== undefined) row.display_currency = p.displayCurrency;
    const { error } = await this.db.from("user_preferences").upsert(row, { onConflict: "user_id" });
    // A write that timed out may have landed, and one that can't be read
    // back has: neither may be reported as unchanged. The message stays the
    // database's, so the tool result the model reads is the same.
    if (error) throw isSupabaseTimeout(error) ? this.unknownOutcome(messageOf(error)) : error;
    this.stateCache = null;
    try {
      return (await this.state()).prefs;
    } catch (e) {
      throw this.unknownOutcome(messageOf(e));
    }
  }

  async setAutoApplyDates(on: boolean): Promise<void> {
    const { error } = await this.db.from("user_preferences").upsert({ user_id: this.userId, apply_dates_without_asking: on }, { onConflict: "user_id" });
    if (error) throw error;
    this.stateCache = null;
  }

  async setTripDates(p: TripPatch): Promise<TripMeta> {
    for (let attempt = 1; ; attempt++) {
      // Worked out from the trip as it is now, never from a read made
      // earlier in the request (a Bento Man turn reads at its start): a stop
      // added since would otherwise refuse a change that is still fine,
      // and every retry the same way.
      this.stateCache = null;
      const before = await this.state();
      const prepared = await this.prepareDates(before, p);
      if (!prepared) return before.trip;
      // Only a change that moves a date is checked against the plan.
      const moves = "start_date" in prepared.patch || "end_date" in prepared.patch;

      // One transaction: the dates, the days' shift, the closed proposals
      // and the re-laid route all land together or not at all. The shift
      // was worked out from the dates read here, so the database refuses it
      // if they moved meanwhile (0028), and a second change at once can't
      // move the days twice; nor if the stops or route the checks above
      // read changed meanwhile (0054, p_seen).
      let { data: left, error } = await this.db.rpc("update_trip_dates", {
        p_trip: this.tripId,
        p_patch: prepared.patch,
        p_shift: prepared.shift,
        p_cities: prepared.cities,
        p_reject: prepared.reject,
        p_expect: { start_date: before.trip.startDate, end_date: before.trip.endDate },
        // Always sent, null when not checked: a key left out would match
        // the six-argument function from before.
        p_seen: moves ? before.seen ?? null : null,
      });
      if (missingFunction(error)) {
        // A database without 0054: the change as it was made before.
        fellBack("update_trip_dates(p_seen)");
        const old = await this.db.rpc("update_trip_dates", {
          p_trip: this.tripId,
          p_patch: prepared.patch,
          p_shift: prepared.shift,
          p_cities: prepared.cities,
          p_reject: prepared.reject,
          p_expect: { start_date: before.trip.startDate, end_date: before.trip.endDate },
        });
        // Returns nothing: no fingerprint to stamp with.
        left = null;
        error = old.error;
      }
      if (error) {
        // It may have committed after the client stopped waiting.
        if (isSupabaseTimeout(error)) throw this.unknownOutcome(copy.plan.dates.outcomeUnknown);
        if (/trip dates changed meanwhile/.test(error.message)) throw new Error(copy.plan.dates.changedMeanwhile);
        // Something changed between this read and the write: once more from
        // a fresh read, whose own checks say why if it no longer fits.
        if (/plan changed meanwhile/.test(error.message)) {
          if (attempt < 2) continue;
          this.stateCache = null;
          throw new PlanChangedError();
        }
        throw error;
      }
      // The fingerprint the write left, worked out under its trip lock
      // (0054), for restamp: only when the write moved a date and was
      // checked against a read equal to this request's FIRST one, so
      // nothing but this write changed the trip since the turn began.
      // Otherwise something else changed it too (another tab), and the
      // turn never saw that: the first stamp stays. Only an object counts:
      // the function from before returns nothing (null, or "" as void).
      this.leftSeen = moves && left && typeof left === "object" && sameSeen(before.seen, this.firstSeen) ? (left as TripSeen) : null;
      this.stateCache = null;
      return (await this.state()).trip;
    }
  }

  async previewTripDates(p: TripPatch, route?: { nights: number }[]): Promise<TripMeta> {
    const before = await this.state();
    await this.prepareDates(before, p, { route });
    const change = planDateChange(before.trip, p, route ?? before.cities);
    return {
      ...before.trip,
      ...(change.changed ? { startDate: change.startDate, endDate: change.endDate } : {}),
      ...(p.partySize !== undefined ? { partySize: p.partySize } : {}),
      ...(p.title !== undefined ? { title: p.title } : {}),
    };
  }

  /** Everything update_trip_dates needs, decided before anything is
   *  written, or null when nothing would change. Throws the refusal the
   *  traveller sees. `route` checks the range against a route proposed
   *  alongside; `keep` is a proposal being accepted, never closed here. */
  private async prepareDates(before: TripState, p: TripPatch, opts: { route?: { nights: number }[]; keep?: string } = {}) {
    // Decide before writing: a range too short for the route is refused
    // outright, and a "change" to the same dates is no change.
    const change = planDateChange(before.trip, p, opts.route ?? before.cities, before.days.filter((d) => d.items.length).map((d) => d.date));
    if (change.error) throw new Error(change.error);

    // Planned days move with the start, but a stop's opening days and the
    // traveller's tickets don't: refuse a move that would break them.
    const planned = before.days.filter((d) => d.items.length);
    if (change.changed && change.shift && planned.length) {
      const cityIds = [...new Set(planned.map((d) => d.cityId).filter((c): c is string => Boolean(c)))];
      const [lists, bookings] = await Promise.all([Promise.all(cityIds.map((c) => this.places(c))), this.bookings()]);
      const conflicts = shiftConflicts(planned, new Map(lists.flat().map((x) => [x.id, x])), bookings, change.shift);
      if (conflicts.length) throw new Error(shiftRefusal(conflicts));
    }

    const patch: Record<string, unknown> = {};
    if (change.changed) {
      patch.start_date = change.startDate;
      patch.end_date = change.endDate;
    }
    if (p.partySize !== undefined) patch.party_size = p.partySize;
    if (p.title !== undefined) patch.title = p.title;
    if (!Object.keys(patch).length) return null;

    let cities: unknown = null;
    let reject: string[] = [];
    if (change.changed) {
      // Dates moved: re-lay the accepted route on the calendar.
      if (before.cities.length) {
        const dated = allocateDates(change.startDate, before.cities, change.endDate);
        cities = before.cities.map((c, i) => ({ city_id: c.cityId, arrive_date: dated[i].arriveDate ?? "", depart_date: dated[i].departDate ?? "" }));
      }
      // A pending route survives a date change as long as it still fits.
      // Day plans are written against particular dates and cannot; close
      // those rather than let them be accepted into a contradiction.
      const { data: pending } = await this.db
        .from("chat_messages")
        .select("id, proposed_diff")
        .eq("trip_id", this.tripId)
        .eq("diff_status", "proposed");
      reject = (pending ?? [])
        .filter((m) => {
          const prop = ProposalSchema.safeParse(m.proposed_diff);
          return !prop.success || prop.data.days.length > 0 || (prop.data.route && routeMisfit({ startDate: change.startDate, endDate: change.endDate }, prop.data.route.after));
        })
        .map((m) => m.id)
        .filter((id) => id !== opts.keep);
    }
    return { patch, shift: change.changed ? change.shift : 0, cities, reject };
  }

  cities(): Promise<CityFacts[]> {
    return this.catalogue.cities();
  }

  private tierOf(cityId: string): Promise<CoverageTier> {
    return this.catalogue.tierOf(cityId);
  }

  places(cityId: string): Promise<PlaceInput[]> {
    return this.catalogue.places(cityId);
  }

  async searchPlaces(query: string, cityId?: string | null): Promise<PlaceInput[]> {
    const q = query.trim();
    let sel = this.db.from("places_public").select(PLACE_COLUMNS).or(`id.eq.${q.toLowerCase().replace(/[^a-z0-9-]/g, "")},name.ilike.%${q.replace(/[%,()]/g, "")}%`).limit(8);
    if (cityId) sel = sel.eq("city_id", cityId);
    const { data, error } = await sel;
    if (error) throw error;
    const out: PlaceInput[] = [];
    for (const r of data ?? []) out.push(rowToPlace(r, await this.tierOf(r.city_id)));
    return out.sort((a, b) => (a.id === q ? -1 : b.id === q ? 1 : b.signature - a.signature));
  }

  async background(placeId: string): Promise<PlaceBackground | null> {
    return (await loadBackgrounds(this.db, [placeId])).get(placeId) ?? null;
  }

  async noteBackgroundAsk(placeId: string): Promise<void> {
    const { error } = await this.db.rpc("note_background_ask", { p_place_id: placeId });
    if (error) console.error("background ask not counted", placeId, error.message);
  }

  async bookings(): Promise<TicketLike[]> {
    // RLS scopes bookings to the owner. The reference is not selected.
    const { data, error } = await this.db.from("bookings").select("id, type, title, starts_at, starts_time_known, planned_on, place_id").eq("trip_id", this.tripId);
    if (error) throw error;
    // starts_at is the wall time at the place stored as UTC, so its date
    // part is the local date (see vault/actions.ts stamp).
    return (data ?? []).map((b) => ({
      id: b.id, type: b.type, title: b.title, startsOn: b.starts_at ? String(b.starts_at).slice(0, 10) : null, placeId: b.place_id,
      startsAt: b.starts_at ? String(b.starts_at) : null, startTimeKnown: b.starts_time_known !== false, plannedOn: b.planned_on ?? null,
    }));
  }

  graph(): Promise<Graph> {
    return this.catalogue.graph();
  }

  async history(limit: number): Promise<ChatTurn[]> {
    const { data, error } = await this.db.from("chat_messages").select("role, content").eq("trip_id", this.tripId).order("created_at", { ascending: false }).limit(limit);
    if (error) throw error;
    return (data ?? []).reverse().map((m) => ({ role: m.role, content: m.content }));
  }

  async append(role: "user" | "assistant", content: string, proposal?: Proposal | null, id?: string): Promise<{ id: string }> {
    if (proposal) ProposalSchema.parse(proposal);
    const { data, error } = await this.db
      .from("chat_messages")
      // A proposal carries what the request first read of the trip (0054),
      // so accepting it later can tell what changed since.
      .insert({ ...(id && { id }), trip_id: this.tripId, role, content, proposed_diff: proposal ?? null, diff_status: proposal ? "proposed" : null, ...(proposal && this.firstSeen ? { proposal_seen: this.firstSeen } : {}) })
      .select("id")
      .single();
    if (error) throw error;
    if (proposal) this.stateCache = null;
    return { id: data.id };
  }

  async applyProposal(p: Proposal, messageId?: string): Promise<void> {
    if (!messageId) throw new Error("applyProposal needs the stored proposal's id");
    if (p.dates) return this.applyWithDates(p, p.dates, messageId);
    // The dates on a route proposal are for showing; the route is laid on
    // the calendar as the trip stands now, which may have moved since.
    let meta: { startDate: string | null; endDate: string | null } = { startDate: null, endDate: null };
    if (p.route || p.days.length) {
      const { data: trip, error: tripError } = await this.db.from("trips").select("start_date, end_date, ride_picks").eq("id", this.tripId).single();
      if (tripError) throw tripError;
      await this.refuseOtherTrain(p, messageId, trip.ride_picks as string[] | null);
      if (p.route) meta = { startDate: trip.start_date as string | null, endDate: trip.end_date as string | null };
    }

    // One transaction: judging the proposal by what changed since it was
    // made (0054), claiming it, the route (and the days it orphans), every
    // day, and closing the older proposals. A failure anywhere leaves the
    // trip, and the proposal, exactly as they were.
    const route = routeRows(p, meta);
    const days = dayRows(p);
    let { data: outcome, error } = await this.db.rpc("accept_proposal", {
      p_trip: this.tripId,
      p_message: messageId,
      p_route: route,
      p_days: days,
      p_expect_start: meta.startDate,
      p_expect_end: meta.endDate,
    });
    if (missingFunction(error)) {
      // A database without 0054: accepted as it was before.
      fellBack("accept_proposal");
      const old = await this.db.rpc("apply_proposal", {
        p_trip: this.tripId,
        p_message: messageId,
        p_route: route,
        p_days: days,
        p_expect_start: meta.startDate,
        p_expect_end: meta.endDate,
      });
      outcome = old.data;
      error = old.error;
    }
    // Timed out: it may have committed after the client stopped waiting.
    if (error) throw isSupabaseTimeout(error) ? this.unknownOutcome(copy.trip.proposals.outcomeUnknown) : error;
    this.stateCache = null;
    // No value, with no error: the database doesn't have 0031 yet. That
    // function returns void and either raises or has applied and
    // committed, so no value means applied. A void result is null, or ""
    // where it is sent as an empty string (Postgres prints void as "").
    // 0031's function never returns null or "".
    if (outcome == null || outcome === "" || outcome === "applied") return;
    // A day changed since the proposal was made: the RPC returns (so its
    // close of the proposal commits) instead of raising, and applied nothing.
    if (outcome === "stale_day") throw new Error(copy.trip.proposals.staleDay);
    // Anything else: the call finished but we can't say what it did, so
    // claim neither success nor failure.
    throw new OutcomeUnknownError(copy.trip.proposals.outcomeUnknown);
  }

  /** Another train picked since the days were worked out: the proposal is
   *  closed, as the database closes one whose day changed. Read just before
   *  the write, not under its lock: a pick in that moment is left to the
   *  travel card, which checks the saved day against the train on every view. */
  private async refuseOtherTrain(p: Proposal, messageId: string, picks: string[] | null | undefined): Promise<void> {
    if (ridePicksMatch(p, picks)) return;
    const closed = await this.db.from("chat_messages").update({ diff_status: "rejected", resolved_at: new Date().toISOString() })
      .eq("id", messageId).eq("trip_id", this.tripId).eq("diff_status", "proposed");
    if (closed.error) throw closed.error;
    this.stateCache = null;
    throw new Error(copy.trip.proposals.staleDay);
  }

  /** A proposal that moves the dates: the date change (as setTripDates
   *  would make it), then the route laid on the NEW dates and the days, in
   *  one transaction (0016). Refused if the trip has moved since. */
  private async applyWithDates(p: Proposal, d: DatesDiff, messageId: string): Promise<void> {
    this.stateCache = null;
    const before = await this.state();
    if (before.trip.startDate !== d.before.startDate || before.trip.endDate !== d.before.endDate) {
      throw new Error(copy.plan.dates.changedWhileOpen);
    }
    await this.refuseOtherTrain(p, messageId, before.trip.ridePicks);
    // Only what the proposal itself changes: a title or party size edited
    // while it was open must survive accepting it.
    const prepared = await this.prepareDates(
      before,
      {
        startDate: d.after.startDate,
        endDate: d.after.endDate,
        ...(d.after.partySize !== d.before.partySize ? { partySize: d.after.partySize } : {}),
        ...(d.after.title !== d.before.title ? { title: d.after.title } : {}),
      },
      { route: p.route?.after, keep: messageId },
    );
    // Refused, as stale, if anything in the plan changed since it was
    // proposed (0054): a date proposal moves every day.
    const route = routeRows(p, d.after);
    const days = dayRows(p);
    let { data: outcome, error } = await this.db.rpc("accept_proposal_with_dates", {
      p_trip: this.tripId,
      p_message: messageId,
      p_expect_start: before.trip.startDate,
      p_expect_end: before.trip.endDate,
      p_patch: prepared?.patch ?? {},
      p_shift: prepared?.shift ?? 0,
      p_cities: prepared?.cities ?? null,
      p_reject: prepared?.reject ?? [],
      p_route: route,
      p_days: days,
    });
    if (missingFunction(error)) {
      // A database without 0054: accepted as it was before.
      fellBack("accept_proposal_with_dates");
      const old = await this.db.rpc("apply_proposal_with_dates", {
        p_trip: this.tripId,
        p_message: messageId,
        p_expect_start: before.trip.startDate,
        p_expect_end: before.trip.endDate,
        p_patch: prepared?.patch ?? {},
        p_shift: prepared?.shift ?? 0,
        p_cities: prepared?.cities ?? null,
        p_reject: prepared?.reject ?? [],
        p_route: route,
        p_days: days,
      });
      outcome = old.data;
      error = old.error;
    }
    if (error) throw isSupabaseTimeout(error) ? this.unknownOutcome(copy.trip.proposals.outcomeUnknown) : error;
    this.stateCache = null;
    // Read as applyProposal reads apply_proposal: no value is the void
    // function from before 0041, which raises or has applied.
    if (outcome == null || outcome === "" || outcome === "applied") return;
    // A day changed since: the proposal is closed and nothing moved (0041).
    if (outcome === "stale_day") throw new Error(copy.trip.proposals.staleDay);
    throw new OutcomeUnknownError(copy.trip.proposals.outcomeUnknown);
  }

  /** A write timed out: it may have landed, so nothing read before it stands. */
  private unknownOutcome(message: string): OutcomeUnknownError {
    this.stateCache = null;
    return new OutcomeUnknownError(message);
  }

  async saveDay(day: DayRow, expect?: DayCheck): Promise<void> {
    if (!expect) {
      await this.writeDay(day.date, day.cityId, day.items);
      return;
    }
    // Only if the day is still what the edit was worked out from: its
    // stops and its saved city (0038; "" for none, as swap_day_plans takes
    // it), and the route and dates the same read gave it, the date inside
    // them (0054).
    const items = day.items.map((it, i) => dayItemRow(it, i));
    let { data, error } = await this.db.rpc("replace_day_items_checked", {
      p_trip: this.tripId,
      p_date: day.date,
      p_city: day.cityId,
      p_items: items,
      p_base: expect.base,
      p_was_city: expect.wasCity ?? "",
      // Always sent, null at worst (which refuses): a key left out would
      // match the six-argument function from before, unchecked.
      p_route: expect.route ?? null,
    });
    if (missingFunction(error)) {
      // A database without 0054: checked as before, the day alone.
      fellBack("replace_day_items_checked(p_route)");
      const old = await this.db.rpc("replace_day_items_checked", {
        p_trip: this.tripId,
        p_date: day.date,
        p_city: day.cityId,
        p_items: items,
        p_base: expect.base,
        p_was_city: expect.wasCity ?? "",
      });
      data = old.data;
      error = old.error;
    }
    if (error) throw isSupabaseTimeout(error) ? this.unknownOutcome(copy.day.saveUnknown) : error;
    this.stateCache = null;
    if (data === "stale_day") throw new StaleDayError(copy.day.addPlace.errors.dayChanged);
    // Anything else but "applied": it may or may not have been written.
    if (data !== "applied") throw this.unknownOutcome(copy.day.saveUnknown);
  }

  async swapDays(days: [SwapWrite, SwapWrite], route: SwapRoute): Promise<void> {
    const { data, error } = await this.db.rpc("swap_day_plans", {
      p_trip: this.tripId,
      p_route: route,
      p_days: days.map((w) => ({
        date: w.day.date,
        city_id: w.day.cityId ?? "",
        was_city: w.wasCity ?? "",
        base: w.base,
        items: w.day.items.map((it, i) => dayItemRow(it, i)),
      })),
    });
    // A write that timed out may have committed after the app gave up.
    if (error) throw isSupabaseTimeout(error) ? this.unknownOutcome(copy.day.saveUnknown) : error;
    this.stateCache = null;
    if (data === "stale_day") throw new StaleDayError(copy.day.swap.errors.changed);
    if (data !== "applied") throw this.unknownOutcome(copy.day.saveUnknown);
  }

  /** Adopts the fingerprint this request's own date change left, under
   *  its trip lock, never a read taken after it: another tab's save in
   *  between would then count as seen. Nothing to adopt (no change was
   *  written, or a database without 0054): the first stamp stays. */
  async restamp(): Promise<void> {
    if (this.leftSeen) this.firstSeen = this.leftSeen;
  }

  async chooseRide(picks: string[], was: string[]): Promise<void> {
    // The old picks are in the update's own filter, so a pick made in another
    // tab meanwhile matches no row and nothing is written. Their shape (0044)
    // holds no quote or backslash to escape.
    const { data, error } = await this.db.from("trips").update({ ride_picks: picks })
      .eq("id", this.tripId).eq("ride_picks", `{${was.map((p) => `"${p}"`).join(",")}}`).select("id");
    if (error) throw isSupabaseTimeout(error) ? this.unknownOutcome(copy.day.saveUnknown) : error;
    this.stateCache = null;
    if (!data?.length) throw new StaleDayError(copy.trip.travelDay.choice.changed);
  }

  private async writeDay(
    date: string,
    cityId: string | null,
    items: {
      placeId: string; customName?: string | null; startMin: number | null; durationMin: number | null; locked: boolean; reason: string | null;
      reasonTerms: string[]; arriveMode: string | null; arriveMinutes: number | null; arriveDetail: string | null;
    }[],
  ): Promise<void> {
    const { error } = await this.db.rpc("replace_day_items", {
      p_trip: this.tripId,
      p_date: date,
      p_city: cityId,
      p_items: items.map((it, i) => dayItemRow(it, i)),
    });
    // A write that timed out may have committed after the app gave up.
    if (error) throw isSupabaseTimeout(error) ? this.unknownOutcome(copy.day.saveUnknown) : error;
    this.stateCache = null;
  }
}

/** One stop as replace_day_items takes it (empty strings stand for null). */
function dayItemRow(
  it: {
    placeId: string; customName?: string | null; startMin: number | null; durationMin: number | null; locked: boolean; reason: string | null;
    reasonTerms: string[]; arriveMode: string | null; arriveMinutes: number | null; arriveDetail: string | null;
  },
  i: number,
) {
  return {
    // A free-text stop (0036) is no place: place_id null, its name kept.
    ...(it.customName && isCustomStop(it.placeId) ? { place_id: "", custom_name: it.customName } : { place_id: it.placeId }),
    sort_order: i,
    start_time: it.startMin == null ? "" : clock(it.startMin),
    duration_min: it.durationMin == null ? "" : String(it.durationMin),
    locked: it.locked,
    reason: it.reason ?? "",
    reason_terms: it.reasonTerms,
    arrive_mode: it.arriveMode ?? "",
    arrive_minutes: it.arriveMinutes == null ? "" : String(it.arriveMinutes),
    arrive_detail: it.arriveDetail ?? "",
  };
}
