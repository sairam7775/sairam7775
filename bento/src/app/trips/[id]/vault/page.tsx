import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/app-header";
import { bookingRowOfVault, GAP_CITY_COLUMNS, gapCityOf, gapsFrom, loadBookings, type VaultBooking } from "@/lib/vault/store";
import { movedBookingNotes } from "@/lib/vault/gaps";
import { busyNotes } from "@/lib/trips/busy-seasons";
import { ARRIVAL_HIDDEN, arrivalList } from "@/lib/trips/arrival";
import { luggageNotes } from "@/lib/vault/luggage";
import { SupabaseStore } from "@/lib/bento-man/store.supabase";
import { canEncrypt } from "@/lib/vault/crypto";
import { vaultTotal, type VaultTotal } from "@/lib/vault/money";
import { ErrorNote, Notice } from "@/app/(auth)/ui";
import { ConfirmButton } from "@/components/form-controls";
import { BookingForm } from "./booking-form";
import { PageTour } from "@/components/tour/page-tour";
import { CoverageRibbon, DismissedGaps, GapList } from "./gap-cards";
import { LuggageCards } from "./luggage-cards";
import { loadTravelDays } from "./load-luggage";
import { deleteBooking } from "./actions";
import { withNext } from "@/lib/safe-next";
import { foundTrip } from "@/lib/trips/found-trip";
import { copy } from "@/copy";
import { addDays } from "@/lib/vault/gaps";
import { AnalyticsUser, TrackOnce } from "@/components/analytics/analytics";
import { bentoManTip } from "@/lib/vault/bento-man-tip";
import { BentoManCard } from "./bento-man-card";
import { tokyoToday } from "@/lib/japan-date";
import { bookingsCalm, plannedDays } from "@/lib/vault/calm";
import { BackToPlanLink, ScrollToForm, VaultCalm } from "./planning-links";
import { Chat } from "../chat";
import { namedProvider } from "@/lib/bento-man/provider";
import { TripChat } from "../trip-chat";
import { ROOM_FOR_ASK_DOCK } from "../ask-dock";
import { loadChat } from "../load-chat";

const t = copy.vault;

// Shown in this order.
const GROUPS: VaultBooking["type"][] = ["flight", "transport", "accommodation", "activity", "restaurant", "other"];

const when = (b: VaultBooking) => {
  // A date given without a time shows as the date alone, never as 00:00.
  const f = (ts: string, timed: boolean) =>
    new Date(ts).toLocaleString(copy.locale, { day: "numeric", month: "short", ...(timed ? { hour: "2-digit", minute: "2-digit" } : {}), timeZone: "UTC" });
  if (!b.startsAt) return null;
  return b.endsAt ? `${f(b.startsAt, b.startTimeKnown)} → ${f(b.endsAt, b.endTimeKnown)}` : f(b.startsAt, b.startTimeKnown);
};

const money = (b: VaultBooking) =>
  b.costAmount == null ? null : `${b.costCurrency ?? "JPY"} ${b.costAmount.toLocaleString(copy.locale)}`;

/** "~¥48,200 at rates from 10 Oct, plus GBP 120 with no rate on record".
 *  A converted sum is an estimate and says so with the tilde. */
const totalLine = (v: VaultTotal) => {
  const day = (ts: string) => new Date(ts).toLocaleDateString(copy.locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const parts: string[] = [];
  if (v.jpy > 0) {
    parts.push(t.total.jpy(v.jpy.toLocaleString(copy.locale), v.converted) + (v.oldestRateAt ? t.total.ratesFrom(day(v.oldestRateAt)) : ""));
  }
  for (const m of v.missing) parts.push(t.total.noRate(m.currency, m.amount.toLocaleString(copy.locale), parts.length === 0));
  return parts.join(t.total.join);
};

/** A booking whose dates all fall before the trip starts or after it ends.
 *  Said only while the page is calm, where no gap card would; a booking
 *  with no dates, or a trip with none, is never said to be outside. A
 *  flight or a ride may leave home the day before the trip's first day (an
 *  overnight flight, or no arrival entered) or land the day after its
 *  last, so those get a day's grace either side. */
export function outsideTrip(b: { type: string; startsAt: string | null; endsAt: string | null }, start: string | null, end: string | null): boolean {
  if (!start || !end || !b.startsAt) return false;
  const from = b.startsAt.slice(0, 10);
  const to = (b.endsAt ?? b.startsAt).slice(0, 10);
  const grace = b.type === "flight" || b.type === "transport" ? 1 : 0;
  return to < addDays(start, -grace) || from > addDays(end, grace);
}

/** The vault: everything the traveller has booked, and what is still
 *  missing. Nothing here is fetched from an airline or a hotel — which is
 *  also why it can hold reference numbers safely (§11). */
export default async function VaultPage({ params, searchParams }: PageProps<"/trips/[id]/vault">) {
  const { id } = await params;
  const sp = await searchParams;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(withNext("/sign-in", `/trips/${id}/vault`));
  // An address from when a first route opened this page (`?welcome=1&accepted=`):
  // the same page, with those two taken out and anything else kept.
  if (sp.welcome !== undefined || sp.accepted !== undefined) {
    const rest = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (k !== "welcome" && k !== "accepted" && typeof v === "string") rest.set(k, v);
    redirect(`/trips/${id}/vault${rest.size ? `?${rest}` : ""}`);
  }

  const reveal = typeof sp.reveal === "string" ? sp.reveal : undefined;
  const today = tokyoToday();
  // Every read needs only the trip's id, so they go at once; RLS answers
  // nothing for a trip that isn't theirs. The route and the bookings serve
  // both the page and the gap check. A missing trip is a 404 before any
  // other read's failure counts, as when the trip was read first.
  // With each city's coverage, so calm words never promise planned days on a
  // route Bento can't plan anywhere yet.
  const cityRead = Promise.resolve(db.from("trip_cities").select(GAP_CITY_COLUMNS).eq("trip_id", id).order("sort_order"));
  // The luggage cards' trains start now too, but the page waits for them only
  // beside the gap check; a failure leaves the cards off (null).
  const travelRead = loadTravelDays(new SupabaseStore(db, id, user.id));
  const settled = <T,>(p: PromiseLike<T>) => Promise.resolve(p).then((value) => ({ value }), (error: unknown) => ({ error }));
  const [tripRead, bookingsRead, cityRows, dayRows, dismissals, fxRows, chatRead] = await Promise.all([
    db.from("trips").select("id, start_date, end_date").eq("id", id).maybeSingle(),
    settled(loadBookings(db, id, reveal)),
    cityRead,
    db.from("itinerary_days").select("date, itinerary_items(place_id)").eq("trip_id", id),
    db.from("gap_dismissals").select("gap_key").eq("trip_id", id),
    db.from("fx_rates").select("currency, jpy_per_unit, fetched_at"),
    settled(loadChat(db, id, cityRead.then((r) => (r.data ?? []).map((c) => { const g = gapCityOf(c); return { id: g.cityId, name: g.name }; })))),
  ]);
  const trip = foundTrip(tripRead);
  if (!trip) notFound();
  if ("error" in bookingsRead) throw bookingsRead.error;
  if (cityRows.error) throw cityRows.error;
  const bookings = bookingsRead.value;

  const route = (cityRows.data ?? []).map(gapCityOf);
  const cities = route.map((c) => ({ id: c.cityId, name: c.name }));
  const dismissed = new Set((dismissals.data ?? []).map((d) => d.gap_key));
  const [report, travelDays] = await Promise.all([
    gapsFrom(db, {
      startDate: trip.start_date,
      endDate: trip.end_date,
      cities: route,
      days: dayRows.error ? null : (dayRows.data ?? []).map((d) => ({ date: d.date, placeIds: (d.itinerary_items ?? []).map((i) => i.place_id) })),
      bookings: bookings.map(bookingRowOfVault),
      dismissed,
    }, today, travelRead),
    travelRead,
  ]);
  // Kept out of the report: a note is never a gap, so it can't make a fully
  // booked trip look as if something is missing.
  const luggage = travelDays ? luggageNotes({ cities: route, travelDays, today, dismissed }) : { live: [], dismissed: [] };
  // The trip page shows the busy seasons; here they can be brought back.
  const busy = busyNotes({ start: trip.start_date, end: trip.end_date, today, dismissed });
  // So can the arrival checklist, once hidden.
  const arrival = arrivalList({ start: trip.start_date, end: trip.end_date, today, firstCity: null, dismissed });
  // Bookings whose stop is now on another date: marked in the list too.
  const moved = movedBookingNotes([...report.gaps, ...report.dismissed]);
  if ("error" in chatRead) throw chatRead.error;
  const chat = chatRead.value;
  // A gap's "Ask Bento Man" (or a question on his card) puts its question
  // in the chat box; the key comes in the address, the words from the gap.
  const askKey = typeof sp.ask === "string" ? sp.ask : null;
  const ask = askKey
    ? [...report.gaps, ...report.dismissed].find((g) => g.key === askKey)?.actions.find((a) => a.kind === "ask_bento_man")?.hint
    : undefined;
  // A side page: until a day has a stop (and while nothing is booked, and
  // the trip isn't about to start), unbooked nights aren't shown as
  // blocking (calm.ts).
  const calm = bookingsCalm({
    startDate: trip.start_date,
    endDate: trip.end_date,
    today,
    plannedDays: dayRows.error ? null : plannedDays((dayRows.data ?? []).map((d) => (d.itinerary_items ?? []).length)),
    bookings: bookings.length,
    incomplete: report.incomplete,
  });
  const tiers = (cityRows.data ?? []).map((c) => ((Array.isArray(c.cities) ? c.cities[0] : c.cities) as { coverage_tier?: string | null } | null)?.coverage_tier ?? "stub");
  const plannable = !tiers.length || tiers.some((tier) => tier !== "stub");
  const tip = bentoManTip(report, { calm, hasRoute: route.length > 0, plannable, booked: bookings.length > 0 });

  const spent = totalLine(vaultTotal(
    bookings,
    (fxRows.data ?? []).map((r) => ({ currency: r.currency, jpyPerUnit: Number(r.jpy_per_unit), fetchedAt: r.fetched_at })),
  ));
  const error = typeof sp.error === "string" ? sp.error : null;
  const warning = typeof sp.warning === "string" ? sp.warning : null;
  const saved = sp.saved === "1";
  // Opened straight onto the form (the chat's "Add a booking", a gap's).
  const fromQuestion = typeof sp.add === "string";
  // A ticket gap's "Add a booking" sends the place's id; its name comes
  // from the gap, not the address.
  const place = typeof sp.place === "string" ? sp.place : undefined;
  const placeTitle = place
    ? report.gaps.flatMap((g) => g.actions).find((a) => a.placeId === place)?.title
    : undefined;

  return (
    // Room at the bottom on a phone, so the page ends above the Ask Bento Man dock.
    <main className={`mx-auto w-full max-w-[1680px] px-4 pt-6 sm:px-6 lg:px-10 ${ROOM_FOR_ASK_DOCK}`}>
      {/* Opened onto the form (the chat's question) or back from saving:
          the tour waits for a later plain visit. */}
      <PageTour id="vault" hold={fromQuestion || saved || Boolean(warning)} />
      <AnalyticsUser id={user.id} />
      <AppHeader back={{ href: `/trips/${id}`, label: t.back }}>
        {!calm && report.blocking > 0 && (
          <span className="mono pop rounded-full bg-ume px-2 py-1.5 sm:px-3 text-[0.78rem] text-on-ume">{t.blocking(report.blocking)}</span>
        )}
      </AppHeader>

      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,34%)] lg:items-start">
        <div className="min-w-0">
          <BentoManCard tripId={id} tip={tip} />
          {/* The main way out, right under his words: near the top on a phone,
              well above the Ask Bento Man dock at the foot of the screen. */}
          <div className="mt-4"><BackToPlanLink tripId={id} calm={calm} /></div>

          <header className="settle mt-7" style={{ animationDelay: ".05s" }}>
            <h1 className="text-[2.2rem] font-extrabold leading-none sm:text-[2.8rem]">{calm ? t.calm.heading : t.title}</h1>
            <p className="mt-2.5 max-w-[62ch] text-[0.98rem] leading-relaxed text-ink-2">
              {calm ? t.calm.intro : t.intro}
            </p>
          </header>

          <div className="mt-5 flex flex-col gap-2">
            <ErrorNote message={error} />

        {(saved || warning) && <TrackOnce event="booking_saved" props={{ type: typeof sp.kind === "string" ? sp.kind : null, from_paste: sp.pasted === "1", reference_kept: !warning }} consume={["saved", "warning", "kind", "pasted"]} />}
            {!canEncrypt() && (
              // The server has no BENTO_BOOKING_REF_KEY (openssl rand -base64 32).
              <Notice>{t.noReferences}</Notice>
            )}
          </div>

          {calm && <VaultCalm plannable={plannable} booked={bookings.length > 0} sameDay={report.sameDay} />}

          {/* Calm, the hatched nights stay off; the no-dates line stays, with its link (a same-day trip's line, without one). */}
          {(!calm || report.nights.length === 0) && (
            <section aria-label={t.coverageLabel} className="mt-5">
              <CoverageRibbon tripId={id} nights={report.nights} covered={report.coveredNights} sameDay={report.sameDay} arrivalOnly={report.arrivalOnly} />
            </section>
          )}

          {!calm && <GapList tripId={id} gaps={report.gaps} incomplete={report.incomplete} />}

          <LuggageCards tripId={id} notes={luggage.live} />

          <DismissedGaps tripId={id} gaps={[...report.dismissed, ...luggage.dismissed, ...busy.dismissed, ...(arrival?.hidden ? [{ key: ARRIVAL_HIDDEN, title: copy.trips.arrival.label }] : [])]} />

          <section aria-label={t.bookingsLabel} className="mt-10">
            <div id="add-booking" data-tour="add-booking" className="scroll-mt-6">
              {/* At the top of the block both arrivals scroll to (the
                  chat's question, a save): the confirmation, then the way
                  back on its own line, at the left, well above the Ask
                  Bento Man dock at the foot of a phone's screen. */}
              {(saved || warning || fromQuestion) && <ScrollToForm />}
              {(saved || warning || fromQuestion) && (
                <div role="status" className="mb-6 flex flex-col items-start gap-3">
                  {warning ? <Notice>{warning}</Notice> : saved && <Notice>{t.saved}</Notice>}
                  <BackToPlanLink tripId={id} calm={calm} beside />
                </div>
              )}
              <BookingForm
                heading={
                  <>
                    <h2 className="text-[1.5rem] font-bold">{t.everything}</h2>
                    <p className="mono mt-1 text-[0.76rem] text-ink-2">
                      {t.recorded(bookings.length)}{spent && ` · ${spent}`}
                    </p>
                  </>
                }
                tripId={id}
                cities={cities}
                defaultType={typeof sp.add === "string" ? sp.add : undefined}
                defaultDate={typeof sp.on === "string" ? sp.on : undefined}
                defaultPlaceId={place}
                defaultTitle={placeTitle}
                defaultFromCityId={typeof sp.from === "string" ? sp.from : undefined}
                defaultToCityId={typeof sp.to === "string" ? sp.to : undefined}
              />
            </div>

            {bookings.length > 0 ? (
              <div className="box up mt-4 grid gap-2.5 p-3 sm:grid-cols-2">
                {GROUPS.filter((g) => bookings.some((b) => b.type === g)).map((g) => (
                  <div key={g} className="tile up p-5">
                    <span className="mono text-[0.6rem] uppercase tracking-[0.1em] text-ink-3">{t.groups[g]}</span>
                    <ul className="mt-3 flex flex-col gap-3">
                      {bookings.filter((b) => b.type === g).map((b) => (
                        <li key={b.id} id={b.id} className="scroll-mt-24 border-b border-rule pb-3 last:border-b-0 last:pb-0">
                          <div className="flex items-start justify-between gap-2">
                            <span className="disp min-w-0 pt-1.5 text-[1rem] font-bold leading-snug">{b.title}</span>
                            {/* Apart from the reference, and it asks: a slip here loses a booking. */}
                            <form action={deleteBooking} className="-mr-2 shrink-0">
                              <input type="hidden" name="tripId" value={id} />
                              <input type="hidden" name="id" value={b.id} />
                              <ConfirmButton message={t.removeConfirm(b.title)} pending={copy.common.saving} className="min-h-9 rounded-full px-3 text-[0.8rem] text-ink-2 hover:bg-ume-soft hover:text-ume">
                                {t.remove}
                              </ConfirmButton>
                            </form>
                          </div>
                          <p className="mono mt-0.5 text-[0.74rem] leading-relaxed text-ink-2">
                            {[b.provider, when(b), money(b)].filter(Boolean).join(" · ") || t.noDates}
                          </p>
                          {moved.has(b.id) && <p className="mt-1 text-[0.84rem] font-medium text-ume">{moved.get(b.id)}</p>}
                          {calm && outsideTrip(b, trip.start_date, trip.end_date) && <p className="mt-1 text-[0.84rem] text-ink-2">{t.outsideTrip}</p>}
                          {b.notes && <p className="mt-1 text-[0.84rem] text-ink-2">{b.notes}</p>}
                          {(b.reference || b.referenceMasked) && (
                            <p className="mt-2 flex flex-wrap items-center gap-2 text-[0.8rem] text-ink-2">
                              <span>{t.referenceLabel}</span>
                              {b.reference ? (
                                <span className="mono rounded-full bg-lacquer px-2.5 py-1 text-[0.76rem] text-rice">{b.reference}</span>
                              ) : (
                                <Link href={`/trips/${id}/vault?reveal=${b.id}#${b.id}`} className="inline-flex min-h-9 items-center gap-2 rounded-full bg-sunk px-3 hover:bg-rule">
                                  <span className="mono text-[0.76rem]">{b.referenceMasked}</span>
                                  <span className="font-medium underline underline-offset-2">{t.referenceShow}</span>
                                </Link>
                              )}
                            </p>
                          )}
                          {b.referenceError && <p className="mt-1 text-[0.8rem] text-ume">{b.referenceError}</p>}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : !calm && (
              // Calm, the empty state above already says nothing is booked.
              <p className="tile up mt-4 px-5 py-8 text-center text-[0.92rem] text-ink-2">
                {t.empty}
              </p>
            )}
          </section>
        </div>

        <TripChat>
          <Chat tripId={id} cityNames={chat.cityNames} cityTiers={chat.cityTiers} initial={chat.messages} ask={ask} provider={namedProvider()} onBookings />
        </TripChat>
      </div>
    </main>
  );
}
