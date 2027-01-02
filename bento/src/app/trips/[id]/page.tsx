import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { siteOrigin } from "@/lib/site-origin";
import { PageTour } from "@/components/tour/page-tour";
import { AppHeader } from "@/components/app-header";
import { ConfirmButton, DateRangeInputs, SubmitButton } from "@/components/form-controls";
import { fieldInput, fieldLabel } from "@/components/form-styles";
import { SupabaseStore } from "@/lib/bento-man/store.supabase";
import { nightsBetween } from "@/lib/bento-man/store";
import { buildTripView, dayCoverage, dayTripRides, startLiftedLine, travelMoveLine, tripArrival, tripMoves, tripTravelDays } from "@/lib/bento-man/trip-view";
import { fillPercent } from "@/lib/engine/day-stats";
import { showsEstimate, travelDayParts } from "@/lib/trips/travel-days";
import { bookingRowOf, gapSourceOf, gapsFrom, ticketOfRow } from "@/lib/vault/store";
import { movedBookingNotes } from "@/lib/vault/gaps";
import { loadBackgrounds, withBackgrounds } from "@/lib/places/backgrounds";
import { savedStopWarnings, stopWarningPlaces } from "@/lib/trips/stop-warnings";
import { shelterOf } from "@/lib/engine/shelter";
import { ErrorNote } from "@/app/(auth)/ui";
import { updateTrip } from "../actions";
import { writesPaused } from "@/lib/maintenance/switches";
import { renewShareLink, setDatePermission, shareTrip, stopSharing } from "./actions";
import { ShareLink } from "./share-link";
import { ShareExpiryField } from "./share-expiry-field";
import { shareIsActive } from "@/lib/trips/share-expiry";
import { TripActions } from "./trip-actions";
import { DayStrip } from "./day-strip";
import { SwapDays, SwapWithButton } from "./swap-days";
import { SwapWarning } from "./swap-warning";
import { noUndoUnderstood } from "./no-undo";
import { TripChat } from "./trip-chat";
import { ROOM_FOR_ASK_DOCK } from "./ask-dock";
import { UseSeason } from "@/components/seasonal/background";
import { seasonOf } from "@/components/seasonal/season";
import { Chat } from "./chat";
import { namedProvider } from "@/lib/bento-man/provider";
import { readTrip } from "./load-trip";
import { DayBox } from "./day-box";
import { daySeen } from "@/lib/trips/day-seen";
import type { PlanBooking } from "./bookings-column";
import { withNext } from "@/lib/safe-next";
import { bookingsCalm, plannedDays } from "@/lib/vault/calm";
import { nextStep, PLAN_DAYS_ASK } from "@/lib/trips/next-step";
import { afterRoute, BOOKINGS_ASKED_KEY } from "@/lib/trips/after-route";
import { BookingsBar } from "./bookings-bar";
import { NextStepCard } from "./next-step-card";
import { copy } from "@/copy";
import { AnalyticsUser, TrackOnce } from "@/components/analytics/analytics";
import { datesBetween, reviewFromRow, reviewOpen, snapshotCities, snapshotFromRow } from "@/lib/trips/review";
import { TripReviewCard } from "./trip-review";
import { tokyoToday } from "@/lib/japan-date";
import { checkPasses } from "@/lib/engine/passes";
import { tripRides } from "@/lib/trips/trip-rides";
import { moneyRows, passesView } from "@/lib/trips/passes-view";
import { busyNotes } from "@/lib/trips/busy-seasons";
import { arrivalList } from "@/lib/trips/arrival";
import { ArrivalCard } from "./arrival-card";
import { ReminderOffer } from "./reminder-offer";
import { readTripReminders, reminderOffer } from "@/lib/account/trip-reminders";
import { BusyCards } from "./busy-cards";
import { PassesCard } from "./passes-card";
import { FocusNote } from "./focus-note";
import { RideRetimeForm } from "./ride-choice-card";
import { DayTripCard, TrainList } from "./train-list";
import { closedDayLine, onwardNote, rideNotes, rideRetime } from "@/lib/trips/ride-choice";
import { fasterByMin, slowerPicked } from "@/lib/engine/route";
import { usualDayStart } from "@/lib/engine/schedule";
import { lateMove, moveWait } from "@/lib/engine/travel-day";

const t = copy.trip;

const fmt = (d: string, opts: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00:00Z`).toLocaleDateString(copy.locale, { ...opts, timeZone: "UTC" });
const dur = copy.time.duration;

/** The trip. Every date is a box; the selected one is open. Bento Man sits
 *  beside it. The boxes show accepted state only — proposals live in the
 *  conversation until the traveller says yes (§08). */
export default async function TripPage({ params, searchParams }: PageProps<"/trips/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(withNext("/sign-in", `/trips/${id}`));

  const store = new SupabaseStore(db, id, user.id);
  const requested = typeof sp.day === "string" ? sp.day : null;
  const today = tokyoToday();

  // Everything that needs only the trip's id is read at once (`readTrip`); a
  // trip that isn't there is a 404, whatever the other reads did.
  const read = await readTrip(db, store, id);
  if (!read) notFound();
  const { state, chat, bookingRows, reviewRow, reviewUnread, share, dismissals } = read;
  const { messages, cityNames, cityTiers } = chat;

  // The selected day doesn't depend on the moves (only its measure does),
  // so its stops are known now.
  const firstView = buildTripView(state, requested);
  const selectedItems = firstView.dayItems ?? [];
  // Then what needs the trip: each travel day's move as the planner allowed
  // it (a failure leaves every day measured as a whole day), each travel
  // day's trains and the selected day trip's rides (a failure only leaves them off
  // the page), the day's checked backgrounds (0027; none shown if they can't
  // be read), the gaps (a failure leaves the bookings bar off), the selected
  // day's own places for what's off about its stops (none said if they can't
  // be read), and the trip's rides and day money for the passes card (a
  // failure leaves the card off). The travel reads share the store's city and
  // graph reads.
  const travelRead = tripTravelDays(store, state).catch(() => null);
  const [moves, travel, backgrounds, gaps, warnPlaces, rides, dayTrip, bookedArrival, reminders] = await Promise.all([
    tripMoves(store, state).catch(() => null),
    travelRead,
    loadBackgrounds(db, selectedItems.map((i) => i.placeId)),
    gapsFrom(db, gapSourceOf(state, (bookingRows ?? []).map(bookingRowOf), (dismissals ?? []).map((d) => d.gap_key)), today, travelRead).catch(() => null),
    stopWarningPlaces(db, state, firstView.selected).catch(() => null),
    tripRides(store, state).catch(() => null),
    dayTripRides(store, state, firstView.selected).catch(() => null),
    // The first day's booked arrival, for what's off about its stops.
    firstView.selected === state.trip.startDate ? tripArrival(store, state, (bookingRows ?? []).map(ticketOfRow)).catch(() => null) : null,
    // Whether to offer trip reminders (0062); unreadable, no offer.
    readTripReminders(db, user.id).catch(() => null),
  ]);

  const { dayList, statsByDate, selected, selectedDay, dayItems, selectedMeta, stats } = buildTripView(state, requested, moves);
  const move = selected ? moves?.get(selected) ?? null : null;
  // Worked out from what is already read: the booking rows, the move.
  let stopWarnings: Map<string, string[]> | null = null;
  try {
    if (warnPlaces) stopWarnings = savedStopWarnings({ state, date: selected, places: warnPlaces, bookings: (bookingRows ?? []).map(bookingRowOf), moveMin: move?.minutes, leaveByMin: move?.leaveByMin, arrival: bookedArrival });
  } catch {
    stopWarnings = null;
  }
  const fromName = move ? state.cities.find((c) => c.cityId === move.fromCityId)?.name ?? move.fromCityId : "";
  // An edit lifted the day's start to the arrival; the address says only that.
  const lifted = sp.note === "start-lifted" ? startLiftedLine(move, selectedDay?.items ?? [], fromName) : null;
  // How well Bento knows the selected day's own city, for its heading and box.
  const cover = selectedMeta ? dayCoverage(selectedMeta, selectedDay?.items.length ?? 0) : null;
  // The day's trains in the day's order: the ride there above the stops, a
  // ride on out of the day's city (Himeji, then Hiroshima) below them.
  const trains = selected && travel?.get(selected) ? travelDayParts(travel.get(selected)!, selectedMeta?.cityId ?? "") : null;
  const slower = Boolean(trains?.there.some((l) => l.choice && slowerPicked(l.choice)));
  // Where the ride there has two ways: the stops the slower one is too late
  // for, and the day timed again for the picked one, offered, never done by
  // itself (a failure only leaves the offer off).
  const ridePlan = selected && trains?.there.some((l) => l.choice) ? await rideRetime(store, state, selected).catch(() => null) : null;
  const ride = rideNotes({ note: trains?.there.length ? sp.note : null, slower, items: selectedDay?.items ?? [], move: trains?.there.length ? move : null, usualStart: usualDayStart(state.prefs.crowdTolerance), plan: ridePlan });
  const shut = closedDayLine(move, Boolean(trains?.there.length));
  const onwardLate = trains?.onward.length ? onwardNote({ fasterBy: trains.onward[0].choice ? fasterByMin(trains.onward[0].choice) : null, items: selectedDay?.items ?? [], move, usualStart: usualDayStart(state.prefs.crowdTolerance) }) : null;
  const justPicked = sp.note === "ride-changed" && typeof sp.ride === "string" ? sp.ride : null;
  const cityName = (cityId: string) => state.cities.find((c) => c.cityId === cityId)?.name ?? cityId;

  // Whether each JR pass pays on this plan, and each day's money: worked
  // out from the rides read above, with the travel Bento couldn't work out
  // carried through; anything failing leaves the card off.
  let passesCard: { view: ReturnType<typeof passesView>; money: ReturnType<typeof moneyRows> } | null = null;
  if (rides && state.trip.startDate && state.trip.endDate && state.cities.length > 0) {
    try {
      passesCard = {
        view: passesView(checkPasses(rides.rides, datesBetween(state.trip.startDate, state.trip.endDate), today), rides.uncertain),
        money: moneyRows(rides.days),
      };
    } catch {
      passesCard = null;
    }
  }

  const nights = nightsBetween(state.trip.startDate, state.trip.endDate);
  const error = typeof sp.error === "string" ? sp.error : null;
  // An answer already given stays on the page, and changeable, whatever the
  // trip does after: it is about the plan saved with it.
  const review = reviewFromRow(reviewRow);
  // One that can't be read may be there already: not asked for again.
  // UTC, like the database's own check on when an answer is accepted (0019).
  const utcToday = new Date().toISOString().slice(0, 10);
  const reviewing = Boolean(review) || (!reviewUnread && reviewOpen(state.trip, state.cities.length > 0, utcToday));
  // An answered trip's hard days are chosen from the plan saved with the
  // first answer, even if the trip has moved since; a new answer, from today's.
  const reviewedPlan = review ? snapshotFromRow(reviewRow?.plan) : null;
  const dayWord = (date: string) => fmt(date, { weekday: "short", day: "numeric", month: "short" });
  const reviewedCities = reviewedPlan ? snapshotCities(reviewedPlan) : null;
  const reviewDays = reviewedPlan
    ? datesBetween(reviewedPlan.start, reviewedPlan.end).map((date, i) => {
        const city = reviewedCities?.get(date);
        return { date, label: city ? copy.review.hardDay(i + 1, dayWord(date), city) : copy.review.hardDayNoCity(i + 1, dayWord(date)) };
      })
    : dayList.map(([date, meta], i) => ({ date, label: copy.review.hardDay(i + 1, dayWord(date), meta.cityName) }));
  // A booking whose stop is now on another date (two days swapped): said
  // on the booking's date and on the stop's new one, from the gap report.
  const moved = gaps && selected ? movedBookingNotes([...gaps.gaps, ...gaps.dismissed], selected) : new Map<string, string>();
  const bookings: PlanBooking[] = (bookingRows ?? []).map((b) => ({
    id: b.id, type: b.type, title: b.title, startsAt: b.starts_at, endsAt: b.ends_at, plannedOn: b.planned_on,
    startTimeKnown: b.starts_time_known !== false, endTimeKnown: b.ends_time_known !== false,
    notMatching: b.planned_on === selected ? moved.get(b.id) ?? null : null,
  }));
  // The rest of them (not planned into this day) go above the box.
  const movedHere = [...moved].filter(([bid]) => !bookings.some((b) => b.id === bid && b.notMatching)).map(([, note]) => note);
  const swapOptions = dayList.map(([date, meta], i) => ({ date, label: copy.day.swap.option(i + 1, fmt(date, { weekday: "short", day: "numeric", month: "short" }), meta.cityName) }));
  const shareUrl = share ? `${siteOrigin(await headers())}/shared/${share.token}` : null;
  const shareActive = shareIsActive(share, state.trip.endDate, new Date());
  const shareDay = (at: string) => new Intl.DateTimeFormat(copy.locale, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(at));
  const shareExpiryLabel = share?.until_trip_end && state.trip.endDate
    ? copy.share.worksUntilTripEnd(shareDay(`${state.trip.endDate}T00:00:00Z`))
    : share?.expires_at
      ? copy.share.worksUntil(shareDay(share.expires_at))
      : copy.share.worksUntilOff;
  // Changing or ending a link is quiet and asks first: whoever has it loses it.
  const quiet = "min-h-9 rounded-full px-3.5 text-[0.84rem] font-medium text-ink-2";
  const sharePanel = (
    <div className="tile flex flex-col gap-3 p-5">
      {share ? (
        <>
          {shareActive && shareUrl
            ? <ShareLink url={shareUrl} title={state.trip.title ?? copy.trips.untitled} />
            : <p className="text-[0.92rem] leading-relaxed text-ink-2">{copy.share.expired}</p>}
          {shareActive && <p className="text-[0.86rem] leading-relaxed text-ink-2">{shareExpiryLabel}</p>}
          <p className="text-[0.86rem] leading-relaxed text-ink-2">{copy.share.who}</p>
          <div className="flex flex-col gap-3 border-t border-rule pt-3">
            <form action={renewShareLink} className="flex w-full flex-wrap items-end gap-3">
              <input type="hidden" name="tripId" value={id} />
              <ShareExpiryField endDate={state.trip.endDate} />
              <ConfirmButton message={copy.share.renewConfirm} pending={copy.common.saving} className={`${quiet} hover:bg-sunk`}>{copy.share.renew}</ConfirmButton>
            </form>
            <form action={stopSharing}>
              <input type="hidden" name="tripId" value={id} />
              <ConfirmButton message={copy.share.stopConfirm} pending={copy.common.saving} className={`${quiet} hover:bg-ume-soft hover:text-ume`}>{copy.share.stop}</ConfirmButton>
            </form>
          </div>
        </>
      ) : (
        <>
          <p className="text-[0.92rem] leading-relaxed text-ink-2">{copy.share.intro}</p>
          <p className="text-[0.86rem] leading-relaxed text-ink-2">{copy.share.who}</p>
          <form action={shareTrip} className="flex flex-col items-start gap-3">
            <input type="hidden" name="tripId" value={id} />
            <ShareExpiryField endDate={state.trip.endDate} />
            <SubmitButton pending={copy.common.saving} className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-on-accent hover:bg-accent-deep">
              {copy.share.turnOn}
            </SubmitButton>
          </form>
        </>
      )}
    </div>
  );
  const busy = busyNotes({ start: state.trip.startDate, end: state.trip.endDate, today, dismissed: new Set((dismissals ?? []).map((d) => d.gap_key)) });
  const arrival = arrivalList({ start: state.trip.startDate, end: state.trip.endDate, today, firstCity: state.cities.find((c) => c.nights > 0)?.name ?? null, dismissed: new Set((dismissals ?? []).map((d) => d.gap_key)) });
  // A gap card's "Ask Bento Man" sends the gap's key, never text: the
  // question is looked up here, so nothing a traveller reads ends up in an
  // address (or in analytics, which records addresses).
  // The next-step card's "Plan my days" sends its own key the same way.
  const askKey = typeof sp.ask === "string" ? sp.ask : null;
  const ask = askKey === PLAN_DAYS_ASK
    ? copy.chat.examples.days
    : askKey
      ? [...(gaps?.gaps ?? []), ...(gaps?.dismissed ?? [])].find((g) => g.key === askKey)?.actions.find((a) => a.kind === "ask_bento_man")?.hint
      : undefined;
  // A route and no planned day: one prompt on what to do next, and Bookings
  // quiet until then (lib/trips/next-step.ts, lib/vault/calm.ts).
  const hasDates = Boolean(state.trip.startDate && state.trip.endDate);
  const planned = plannedDays(state.days.map((d) => d.items.length));
  const allUncovered = state.cities.length > 0 && state.cities.every((c) => c.tier === "stub");
  // What the chat says by itself after the first route: dates, one bookings
  // question, then the places (lib/trips/after-route.ts). The card defers to
  // it while it carries the step, so there is one prompt at a time; neither
  // is ever sent to the model.
  const after = afterRoute({
    messages,
    hasDates,
    plannedDays: planned,
    bookings: (bookingRows ?? []).length,
    asked: (dismissals ?? []).some((d) => d.gap_key === BOOKINGS_ASKED_KEY),
    allUncovered,
    cities: state.cities,
  });
  const step = nextStep({
    hasRoute: state.cities.length > 0,
    hasDates,
    plannedDays: planned,
    daysWaiting: messages.some((m) => m.status === "proposed" && (m.proposal?.days.length ?? 0) > 0),
    allUncovered,
    flow: after?.step ?? null,
  });
  const stepCard = step ? <NextStepCard tripId={id} step={step} cities={state.cities.map((c) => c.name)} /> : null;
  const calm = bookingsCalm({ startDate: state.trip.startDate, endDate: state.trip.endDate, today, plannedDays: planned, bookings: (bookingRows ?? []).length, incomplete: gaps?.incomplete });

  // Room at the bottom on a phone, so the plan's last lines end above the
  // Ask Bento Man dock.
  return (
    <main className={`mx-auto w-full max-w-[1680px] px-4 pt-6 sm:px-6 lg:px-10 ${ROOM_FOR_ASK_DOCK}`}>
      {state.trip.startDate && <UseSeason season={seasonOf(state.trip.startDate)} />}
      <PageTour id="trip" />
      <AnalyticsUser id={user.id} />
      <AppHeader back={{ href: "/trips", label: copy.common.yourTrips }}>
        {state.trip.startDate && state.trip.endDate && (
          <span className="mono hidden rounded-full bg-lacquer px-3 py-1.5 text-[0.78rem] text-rice sm:inline">
            {t.dateRange(fmt(state.trip.startDate, { day: "numeric", month: "short" }), fmt(state.trip.endDate, { day: "numeric", month: "short" }), nights ?? 0)}
          </span>
        )}
      </AppHeader>

      <div className="mt-6 grid lg:items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,34%)]">
        <section aria-label={t.planLabel} className="min-w-0">
          <SwapWarning understood={await noUndoUnderstood()}>
          <SwapDays tripId={id} days={swapOptions}>
          <header className="settle" style={{ animationDelay: ".05s" }}>
            <h1 className="text-[2.4rem] font-extrabold leading-none sm:text-[3rem]">{state.trip.title ?? copy.trips.untitled}</h1>
            {/* On a phone the dates leave the header, which has no room for them. */}
            {state.trip.startDate && state.trip.endDate && (
              <p className="mono mt-2 text-[0.8rem] text-ink-3 sm:hidden">
                {t.dateRange(fmt(state.trip.startDate, { day: "numeric", month: "short" }), fmt(state.trip.endDate, { day: "numeric", month: "short" }), nights ?? 0)}
              </p>
            )}
            <p className="mt-2.5 max-w-[60ch] text-[0.98rem] leading-relaxed text-ink-2">
              {state.cities.length
                ? t.route(state.cities.map((c) => (c.nights ? t.cityNights(c.name, c.nights) : t.cityDayTrip(c.name))).join(t.routeJoin))
                : t.noRoute}
              {state.trip.partySize > 1 && ` ${t.travelling(state.trip.partySize)}`}
              {state.prefs.set && ` ${t.pace[state.prefs.pace]}`}
            </p>
            <TripActions
              // No dates: the card goes above the dates panel, open there.
              lead={step === "add-dates" ? stepCard : null}
              editLabel={state.trip.startDate && state.trip.endDate ? t.edit.open : t.edit.addDates}
              initial={!state.trip.startDate || !state.trip.endDate ? "edit" : sp.share === "1" ? "share" : null}
              downloadHref={state.cities.length > 0 ? `/trips/${id}/print` : null}
              shared={shareActive}
              edit={
                <>
                  <form
                    key={`${state.trip.title ?? ""}|${state.trip.startDate ?? ""}|${state.trip.endDate ?? ""}|${state.trip.partySize}`}
                    action={updateTrip}
                    className="tile flex flex-col gap-4 p-5">
                    <input type="hidden" name="id" value={id} />
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="title" className={fieldLabel}>{t.edit.name}</label>
                      <input id="title" name="title" defaultValue={state.trip.title ?? ""} placeholder={copy.trips.new.namePlaceholder} className={fieldInput} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-3">
                      <DateRangeInputs startLabel={copy.trips.new.arrive} endLabel={copy.trips.new.leave} defaultStart={state.trip.startDate} defaultEnd={state.trip.endDate} labelClass={fieldLabel} inputClass={fieldInput} />
                      <div className="flex flex-col gap-1.5 sm:col-start-3 sm:row-start-1">
                        <label htmlFor="partySize" className={fieldLabel}>{copy.trips.new.people}</label>
                        <input id="partySize" name="partySize" type="number" min={1} max={20} defaultValue={state.trip.partySize} className={fieldInput} />
                      </div>
                    </div>
                    {state.cities.length > 0 && (
                      <p className="text-[0.84rem] text-ink-3">{t.edit.moveNote}</p>
                    )}
                    {/* Read-only (lib/maintenance): a refusal would come back
                        without what was typed, so the button is off and says why. */}
                    {writesPaused() && <p id="edit-trip-paused" className="text-[0.84rem] text-ink-2">{copy.maintenance.formPaused}</p>}
                    <SubmitButton pending={copy.common.saving} off={writesPaused()} describedBy={writesPaused() ? "edit-trip-paused" : undefined} className="self-start rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-on-accent hover:bg-accent-deep">{t.edit.save}</SubmitButton>
                  </form>
                  <form action={setDatePermission} className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.86rem] text-ink-2">
                    <input type="hidden" name="tripId" value={id} />
                    <input type="hidden" name="allow" value={state.prefs.autoApplyDates ? "off" : "on"} />
                    <span>
                      {state.prefs.autoApplyDates ? t.edit.datesAuto : t.edit.datesAsk}
                    </span>
                    <SubmitButton pending={copy.common.saving} className="min-h-9 rounded-full border border-rule bg-surface px-4 text-[0.84rem] font-medium hover:bg-sunk">
                      {state.prefs.autoApplyDates ? t.edit.askFirst : t.edit.dontAsk}
                    </SubmitButton>
                  </form>
                </>
              }
              /* Shown while shared even with no route, so a link can always be switched off. */
              share={state.cities.length > 0 || shareUrl ? sharePanel : null}
            />
          </header>

          <div className="mt-4"><ErrorNote message={error} /></div>
          {step !== "add-dates" && stepCard}

          {reviewing && (
            <TripReviewCard
              tripId={id}
              review={review}
              days={reviewDays}
            />
          )}
          {typeof sp.reviewed === "string" && (
            <TrackOnce event="trip_reviewed" props={{ challenges: Number(sp.rc) || 0, hard_days: Number(sp.rd) || 0, has_note: sp.rn === "1" }} consume={["reviewed", "rc", "rd", "rn"]} />
          )}

          <BusyCards tripId={id} day={selected} notes={busy.live} />
          {arrival && <ArrivalCard tripId={id} day={selected} list={arrival} />}
          {(() => {
            const offer = reminderOffer({ reminders, start: state.trip.startDate, today, dismissed: new Set((dismissals ?? []).map((d) => d.gap_key)), justTurnedOn: sp.note === "reminders-on" });
            return offer && <ReminderOffer tripId={id} day={selected} done={offer.show === "done" ? offer.coming : null} />;
          })()}

          {dayList.length > 0 && (
            <DayStrip label={t.daysLabel} selected={selected}>
              <ol className="flex w-max gap-2 pb-1">
                {dayList.map(([date, meta], i) => {
                  const s = statsByDate.get(date) ?? null;
                  const pct = s ? fillPercent(s.activeMin, s.budgetMin) : 0;
                  const active = date === selected;
                  return (
                    <li key={date}>
                      <Link
                        href={`/trips/${id}?day=${date}`}
                        aria-current={active ? "page" : undefined}
                        data-swap-day={date}
                        className={`lift flex w-[7.2rem] select-none flex-col gap-1.5 rounded-tile px-3 py-2.5 shadow-tile [-webkit-touch-callout:none] data-[swap=lifted]:ring-2 data-[swap=lifted]:ring-accent motion-safe:data-[swap=lifted]:scale-105 data-[swap=target]:outline-2 data-[swap=target]:outline-offset-2 data-[swap=target]:outline-dashed data-[swap=target]:outline-accent-ink ${active ? "bg-lacquer text-rice" : "bg-surface text-ink"}`}
                      >
                        <span className="mono text-[0.62rem] uppercase tracking-[0.1em] opacity-70">{t.dayTab(i + 1, fmt(date, { weekday: "short" }))}</span>
                        <span className="disp text-[0.95rem] font-bold leading-tight">
                          {travel?.has(date) && <><span aria-hidden>→ </span><span className="sr-only">{t.travelDay.label}: </span></>}
                          {meta.cityName}
                        </span>
                        <span className={`mono text-[0.62rem] ${active ? "text-rice/70" : "text-ink-3"}`}>{fmt(date, { day: "numeric", month: "short" })}</span>
                        <span className={`mt-0.5 h-1.5 w-full overflow-hidden rounded-full ${active ? "bg-rice/20" : "bg-rule"}`} aria-hidden>
                          <span className={`grow block h-full rounded-full ${s && s.overBy > 0 ? "bg-ume" : "bg-accent"}`} style={{ width: `${pct}%` }} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </DayStrip>
          )}
          {/* Under the days, still near the top: Bookings is a side page. */}
          {gaps && <BookingsBar tripId={id} gaps={gaps} calm={calm} booked={(bookingRows ?? []).length} />}

          {selected && selectedMeta ? (
            <div className="mt-4">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 px-1">
                <h2 className="text-[1.5rem] font-bold">
                  {fmt(selected, { weekday: "long", day: "numeric", month: "long" })}
                  {/* One piece, so a narrow screen moves it down whole rather than splitting it. */}
                  <span className="mono ml-3 inline-block text-[0.72rem] font-normal text-ink-3">{selectedMeta.cityName} · {cover!.words}</span>
                </h2>
                {stats && selectedDay && selectedDay.items.length > 0 && (
                  <span className="mono text-[0.72rem] text-ink-3">{t.dayStats(selectedDay.items.length, dur(stats.activeMin))}</span>
                )}
              </div>
              {dayList.length > 1 && (
                <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
                  <SwapWithButton date={selected} />
                  <span className="text-[0.8rem] text-ink-2 [@media(any-pointer:fine)]:hidden">{copy.day.swap.holdHint}</span>
                </div>
              )}
              {movedHere.length > 0 && (
                <ul className="mb-3 flex flex-col gap-1 rounded-xl bg-tamago-soft px-4 py-3 text-[0.88rem] leading-snug text-ink">
                  {movedHere.map((note) => <li key={note}>{note}</li>)}
                </ul>
              )}
              {shut && <p className="mb-3 rounded-xl bg-tamago-soft px-4 py-3 text-[0.88rem] leading-snug text-ink">{shut}</p>}
              {trains && trains.there.length > 0 && (
                <section aria-label={t.travelDay.label} className="tile up mb-3 px-5 py-4">
                  <p className="mono text-[0.62rem] uppercase tracking-[0.1em] text-ink-3">{t.travelDay.label}</p>
                  {move && !lateMove(usualDayStart(state.prefs.crowdTolerance), move) && (
                    <p className="mt-2 text-[0.86rem] leading-snug text-ink-2">
                      {travelMoveLine(move, fromName, trains.there.some((l) => l.flies), moveWait(usualDayStart(state.prefs.crowdTolerance), move))}
                    </p>
                  )}
                  {lifted && <p role="status" className="mt-1 text-[0.86rem] font-medium leading-snug text-ink">{lifted}</p>}
                  {ride.lines.map((line, i) => <FocusNote key={line} arrived={i === 0 && sp.note === "ride-retimed"}>{line}</FocusNote>)}
                  <TrainList legs={trains!.there} tripId={id} date={selected} cityName={cityName} justPicked={justPicked} />
                  {ride.retime && <RideRetimeForm tripId={id} date={selected} seen={daySeen(selectedDay)} startMin={ridePlan!.startMin} />}
                  <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <Link href={`/trips/${id}/vault`} className="text-[0.86rem] font-medium text-accent-ink hover:underline">{t.travelDay.tickets}</Link>
                    {showsEstimate(trains.there) && (
                      <p className="text-[0.78rem] text-ink-3">{t.travelDay.estimate}</p>
                    )}
                  </div>
                </section>
              )}
              {dayTrip && <DayTripCard way="there" leg={dayTrip.there} tripId={id} date={selected} cityName={cityName} />}
              <DayBox
                key={selected}
                tripId={id}
                date={selected}
                cityId={selectedMeta.cityId ?? ""}
                cityName={selectedMeta.cityName}
                tier={cover!.words}
                seen={daySeen(selectedDay)}
                items={withBackgrounds(dayItems ?? [], backgrounds).map((it) => ({
                  ...it,
                  problems: stopWarnings?.get(it.placeId) ?? [],
                  // On a day planned for rain, each Bento place's shelter for its cue.
                  ...(selectedDay?.underCover && warnPlaces?.has(it.placeId) ? { shelter: shelterOf(warnPlaces.get(it.placeId)!) } : {}),
                }))}
                budgetMin={stats?.budgetMin ?? 480}
                fillPct={stats ? fillPercent(stats.activeMin, stats.budgetMin) : 0}
                activeMin={stats?.activeMin ?? 0}
                overBy={stats?.overBy ?? 0}
                overFromIndex={stats?.overFromIndex ?? null}
                lunch={stats?.lunch ?? null}
                freeTime={stats?.freeTime ?? []}
                editable={cover!.editable}
                uncovered={cover!.uncovered}
                mainSights={cover!.mainSights}
                underCover={selectedDay?.underCover === true}
                bookings={bookings}
                tripDays={dayList.map(([d]) => d)}
              />
              {dayTrip && <DayTripCard way="back" leg={dayTrip.back} tripId={id} date={selected} cityName={cityName} />}
              {trains && trains.onward.length > 0 && (
                <section aria-label={t.travelDay.onward(cityName(trains.onward[0].toCityId))} className="tile up mt-3 px-5 py-4">
                  <p className="mono text-[0.62rem] uppercase tracking-[0.1em] text-ink-3">{t.travelDay.onward(cityName(trains.onward[0].toCityId))}</p>
                  {onwardLate && <p className="mt-1 text-[0.86rem] font-medium leading-snug text-ink">{onwardLate}</p>}
                  <TrainList legs={trains.onward} tripId={id} date={selected} cityName={cityName} justPicked={justPicked} />
                  {showsEstimate(trains.onward) && (
                    <p className="mt-3 text-[0.78rem] text-ink-3">{t.travelDay.estimate}</p>
                  )}
                </section>
              )}
            </div>
          ) : (
            <div className="box up mt-4 p-3">
              <div className="tile px-6 py-10 text-center">
                <p className="disp text-[1.2rem] font-bold">{t.emptyBox.title}</p>
                <p className="mx-auto mt-2 max-w-[38ch] text-[0.92rem] text-ink-2">
                  {t.emptyBox.body}
                </p>
              </div>
            </div>
          )}
          {passesCard && <PassesCard view={passesCard.view} money={passesCard.money} />}
          </SwapDays>
          </SwapWarning>
        </section>

        <TripChat>
          <Chat tripId={id} cityNames={cityNames} cityTiers={cityTiers} initial={messages} ask={ask} provider={namedProvider()} afterRoute={after} />
        </TripChat>
      </div>
    </main>
  );
}
