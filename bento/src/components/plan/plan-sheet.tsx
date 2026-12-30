import { nightsBetween, type TripMeta } from "@/lib/bento-man/store";
import { bookingWhen, type DocEntry, type PlanDocument } from "@/lib/trips/plan-document";
import { copy } from "@/copy";

const t = copy.print;
const bk = copy.bookings;
const fmt = (d: string, opts: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00:00Z`).toLocaleDateString(copy.locale, { ...opts, timeZone: "UTC" });
const longDate = (d: string) => fmt(d, { weekday: "short", day: "numeric", month: "short" });
const kind = (type: string) => (bk.kinds as Record<string, string>)[type] ?? bk.kinds.other;

/** The whole plan as one sheet, for the download (/trips/[id]/print) and
 *  for companions with the shared link (/shared/[token]): the route, every
 *  day with its bookings and stops, and the bookings list. Never a booking
 *  reference: neither leaves it in Bento's hands. `link` is the address
 *  printed under the title, written out in full so it works on paper.
 *  Companions can't change the plan or open its bookings, so their sheet
 *  doesn't tell them to. */
export function PlanSheet({ trip, doc, today, link, companion = false }: { trip: TripMeta; doc: PlanDocument; today: string; link: { label: string; url: string }; companion?: boolean }) {
  const nights = nightsBetween(trip.startDate, trip.endDate);
  const savedOn = fmt(today, { day: "numeric", month: "long", year: "numeric" });
  return (
    <article className="tile p-5 text-ink sm:p-8 print:p-0">
      <header className="border-b-2 border-ink pb-4">
        <h1 className="text-[2rem] font-extrabold leading-tight">{trip.title ?? copy.trips.untitled}</h1>
        <p className="mono mt-1.5 text-[0.85rem] text-ink-2">
          {trip.startDate && trip.endDate
            ? copy.trip.dateRange(fmt(trip.startDate, { day: "numeric", month: "short", year: "numeric" }), fmt(trip.endDate, { day: "numeric", month: "short", year: "numeric" }), nights ?? 0)
            : copy.trips.noDates}
          {trip.partySize > 1 && ` · ${t.people(trip.partySize)}`}
        </p>
        <p className="mt-1 text-[0.8rem] text-ink-3">{companion ? copy.share.saved(savedOn) : t.saved(savedOn)}</p>
        {/* Written out in full: on paper the address is the link. */}
        <p className="mt-0.5 text-[0.8rem] text-ink-3">
          {link.label}{" "}
          <a href={link.url} className="break-all font-medium text-ink-2 underline underline-offset-2">{link.url}</a>
        </p>
      </header>

      <section className="mt-6 break-inside-avoid">
        <h2 className="break-after-avoid text-[1.15rem] font-bold">{t.route}</h2>
        {doc.route.length ? (
          <p className="mt-1.5 text-[0.95rem]">{doc.route.map((c) => (c.nights ? copy.trip.cityNights(c.city, c.nights) : copy.trip.cityDayTrip(c.city))).join(copy.trip.routeJoin)}</p>
        ) : (
          <p className="mt-1.5 text-[0.95rem] text-ink-2">{copy.trip.noRoute}</p>
        )}
      </section>

      {doc.days.length > 0 && (
        <section className="mt-8">
          <h2 className="break-after-avoid text-[1.15rem] font-bold">{t.days}</h2>
          {doc.days.map((d) => (
            <div key={d.date} className="mt-5">
              <h3 className="break-after-avoid border-b border-rule pb-1.5 text-[1rem] font-bold">{t.day(d.number, longDate(d.date), d.city)}</h3>
              {d.mainSights && <p className="mt-1.5 break-after-avoid text-[0.84rem] text-ink-2">{copy.mainSightsDay}</p>}
              {d.journey && <p className="mt-1.5 break-after-avoid text-[0.84rem] font-medium text-ume">{d.journey}</p>}
              {d.entries.length ? (
                <ol className="mt-2 flex flex-col gap-3">
                  {d.entries.map((e, i) => <Entry key={i} e={e} />)}
                </ol>
              ) : (
                <p className="mt-2 text-[0.9rem] text-ink-3">{t.nothingPlanned}</p>
              )}
            </div>
          ))}
        </section>
      )}

      <section className="mt-10">
        <h2 className="break-after-avoid text-[1.15rem] font-bold">{t.bookings}</h2>
        {doc.bookings.length ? (
          <ul className="mt-2 flex flex-col">
            {doc.bookings.map((b, i) => (
              <li key={i} className="flex break-inside-avoid flex-wrap items-baseline gap-x-3 border-b border-rule py-2 text-[0.92rem]">
                <span className="mono w-24 shrink-0 text-[0.72rem] uppercase tracking-[0.08em] text-ink-3">{kind(b.type)}</span>
                <span className="flex-1 font-medium">{b.title}</span>
                <span className="mono text-[0.8rem] text-ink-2">
                  {bookingWhen(b, longDate)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[0.9rem] text-ink-2">{t.noBookings}</p>
        )}
        <p className="mt-3 text-[0.82rem] text-ink-3">{companion ? copy.share.referencesNote : t.referencesNote}</p>
      </section>

      <footer className="mt-10 break-inside-avoid border-t border-rule pt-4">
        <p className="text-[0.82rem] leading-relaxed text-ink-3">{t.checkNote}</p>
      </footer>
    </article>
  );
}

function Entry({ e }: { e: DocEntry }) {
  if (e.kind === "lunch") {
    return (
      <li className="flex break-inside-avoid gap-4">
        <span className="mono w-12 shrink-0 pt-0.5 text-[0.82rem] text-ink-2">{e.time}</span>
        <div className="flex-1 pl-3.5">
          <p className="text-[0.98rem] font-bold">
            {copy.day.lunch}
            <span className="mono ml-2 text-[0.76rem] font-normal text-ink-3">{copy.time.duration(e.durationMin)} · {e.time}–{e.end}</span>
          </p>
          <p className="mt-0.5 text-[0.84rem] text-ink-2">{copy.day.lunchNote}</p>
        </div>
      </li>
    );
  }
  if (e.kind === "booking") {
    const stay = e.type === "accommodation";
    const note = e.part === "ends" ? (stay ? bk.checkOut : bk.ends) : e.part === "all-day" ? (stay ? bk.staying : bk.allDay) : stay ? bk.checkIn : null;
    return (
      <li className="flex break-inside-avoid gap-4">
        <span className="mono w-12 shrink-0 pt-0.5 text-[0.82rem] text-ink-2">{e.time ?? "—"}</span>
        <div className="flex-1 border-l-2 border-ink pl-3">
          <p className="mono text-[0.66rem] uppercase tracking-[0.1em] text-ink-3">
            {[kind(e.type), note, e.time && e.end ? t.timeSpan(e.time, e.end) : null].filter(Boolean).join(" · ")}
          </p>
          <p className="text-[0.95rem] font-medium">{e.title}</p>
          {e.time == null && e.part !== "all-day" && <p className="text-[0.82rem] text-ink-3">{bk.timeNotGiven}</p>}
        </div>
      </li>
    );
  }
  const facts = [
    e.station ? t.station(e.station, e.stationWalkMin) : null,
    e.hours ? (e.hours.thatDay ? t.hoursThatDay : e.hours.varies ? t.hoursVary : t.hours)(e.hours.opens, e.hours.closes) : null,
  ].filter(Boolean);
  return (
    <li className="flex break-inside-avoid gap-4">
      <span className="mono w-12 shrink-0 pt-0.5 text-[0.82rem] text-ink-2">{e.time ?? "--:--"}</span>
      <div className="flex-1 pl-3.5">
        {e.getThere && (
          <p className="mono mb-1 text-[0.74rem] text-ink-3">
            {t.getThere(e.getThere)}{e.getThereMin != null && ` · ${copy.time.minutes(e.getThereMin)}`}
          </p>
        )}
        <p className="text-[0.98rem] font-bold">
          {e.name}
          {e.durationMin != null && <span className="mono ml-2 text-[0.76rem] font-normal text-ink-3">{copy.time.duration(e.durationMin)}{e.end ? ` · ${e.time}–${e.end}` : ""}</span>}
        </p>
        {e.clashesWith.length > 0 && <p className="mt-0.5 text-[0.84rem] font-medium text-ume">{copy.day.clashesWith(e.clashesWith.join(", "))}</p>}
        {e.unchecked && <p className="mt-0.5 text-[0.84rem] text-ink-2">{copy.day.unchecked}</p>}
        {/* What's off about it, as the day box says it. */}
        {e.problems.map((x) => <p key={x} className="mt-0.5 text-[0.84rem] font-medium text-ume">{x.replace(/^./, (c) => c.toUpperCase())}</p>)}
        {facts.length > 0 && <p className="mt-0.5 text-[0.84rem] text-ink-2">{facts.join(" · ")}</p>}
        {e.crowdNote && <p className="mt-0.5 text-[0.84rem] text-ink-2">{e.crowdNote}</p>}
        {e.tip && <p className="mt-0.5 text-[0.84rem] text-ink-2">{e.tip}</p>}
        {e.why && <p className="mt-0.5 text-[0.8rem] text-ink-3">{t.why(e.why)}</p>}
      </div>
    </li>
  );
}
