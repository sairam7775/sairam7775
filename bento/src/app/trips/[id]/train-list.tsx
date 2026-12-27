/** The trip page's ride cards: a list of rides, and a day trip's two. */
import { copy } from "@/copy";
import type { RouteLegAssessment } from "@/lib/engine/route";
import { journeyMapUrl } from "@/lib/maps/links";
import { showsEstimate } from "@/lib/trips/travel-days";
import { RideChoiceForm } from "./ride-choice-card";

const t = copy.trip;

type TrainLeg = Pick<RouteLegAssessment, "fromCityId" | "toCityId" | "summary" | "lines" | "fromStation" | "toStation" | "choice">;

/** A day's trains: each leg's summary, its lines and a directions link. */
export function TrainList({ legs, tripId, date, cityName, justPicked }: { legs: TrainLeg[]; tripId: string; date: string; cityName: (cityId: string) => string; justPicked: string | null }) {
  return (
    <ul className="mt-2 flex flex-col gap-3">
      {legs.map((l) => (
        <li key={`${l.fromCityId}-${l.toCityId}`}>
          <p className="text-[0.95rem] font-medium leading-snug">{l.summary}</p>
          {l.lines.map((line) => <p key={line} className="mono mt-1 text-[0.76rem] leading-snug text-ink-2">{line}</p>)}
          {l.fromStation && l.toStation && (
            <a
              href={journeyMapUrl({ from: l.fromStation, to: l.toStation })}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t.travelDay.openDirections(l.fromStation.name, l.toStation.name)}
              className="mt-0.5 inline-flex min-h-6 items-center text-[0.82rem] font-medium text-accent-ink hover:underline"
            >
              {t.travelDay.directions}
            </a>
          )}
          <RideChoiceForm tripId={tripId} date={date} fromName={cityName(l.fromCityId)} toName={cityName(l.toCityId)} leg={l} saved={justPicked === `${l.fromCityId}>${l.toCityId}`} />
        </li>
      ))}
    </ul>
  );
}

/** A day trip's ride there, above the day's stops, or its ride back, below
 *  them. It goes as Bento suggests, with no choice (`cityTrainMinutes`). */
export function DayTripCard({ way, leg, tripId, date, cityName }: { way: "there" | "back"; leg: RouteLegAssessment; tripId: string; date: string; cityName: (cityId: string) => string }) {
  const there = way === "there";
  const heading = `day-trip-${way}`;
  return (
    <section aria-labelledby={heading} className={`tile up px-5 py-4 ${there ? "mb-3" : "mt-3"}`}>
      <h3 id={heading} className="mono text-[0.62rem] font-normal uppercase tracking-[0.1em] text-ink-3">
        {there ? t.travelDay.dayTripThere(cityName(leg.fromCityId)) : t.travelDay.dayTripBack(cityName(leg.toCityId))}
      </h3>
      <TrainList legs={[leg]} tripId={tripId} date={date} cityName={cityName} justPicked={null} />
      {showsEstimate([leg]) && <p className="mt-3 text-[0.78rem] text-ink-3">{t.travelDay.estimate}</p>}
    </section>
  );
}
