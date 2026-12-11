/** The arrival checklist: what a first-time visitor sorts out before they
 *  fly and as they land. See docs/bento/10-product/arrival-checklist.md.
 *  Pure: the trip's dates and its ticks in, the list out.
 *
 *  A tick is a row in `gap_dismissals` under `arrival:<step>`, as a busy
 *  season's dismissal is: no table of its own. It is never a gap, so it
 *  changes no count of missing bookings. */
import { copy } from "@/copy";
import { addDays } from "@/lib/vault/gaps";

const GROUPS = [
  { id: "before", steps: ["visa", "forms", "medicine", "data"] },
  { id: "landing", steps: ["ic", "cash", "hotel", "passport"] },
] as const;

export type ArrivalStep = (typeof GROUPS)[number]["steps"][number];

export const ARRIVAL_STEPS: readonly ArrivalStep[] = GROUPS.flatMap((g) => [...g.steps]);

export const isArrivalStep = (s: string): s is ArrivalStep => (ARRIVAL_STEPS as readonly string[]).includes(s);

/** What a tick is kept under. */
export const arrivalKey = (step: ArrivalStep): string => `arrival:${step}`;

/** What hiding the whole list is kept under. */
export const ARRIVAL_HIDDEN = "arrival:hidden";

/** The list opens by itself this many days before the trip. */
const OPEN_DAYS = 30;

/** Official pages, checked 12 December 2026. */
const LINKS: Partial<Record<ArrivalStep, string>> = {
  visa: "https://www.japan.travel/en/plan/visa-info/",
  forms: "https://services.digital.go.jp/en/visit-japan-web/",
  medicine: "https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iyakuhin/kojinyunyu/topics/tp010401-1_00001.html",
  ic: "https://www.japan.travel/en/plan/ic-card/",
};

export interface ArrivalList {
  hidden: boolean;
  open: boolean;
  done: number;
  total: number;
  groups: {
    id: (typeof GROUPS)[number]["id"];
    title: string;
    steps: { id: ArrivalStep; done: boolean; title: string; detail: string; link: { href: string; label: string } | null }[];
  }[];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const t = copy.trips.arrival;

/** The trip's list, or null when it has none: no dates yet, or the day
 *  after arriving is past. */
export function arrivalList(trip: {
  start: string | null;
  end: string | null;
  /** Today in Japan, "YYYY-MM-DD". */
  today: string;
  /** The name of the first city they sleep in. */
  firstCity: string | null;
  /** The trip's dismissal keys. */
  dismissed: Set<string>;
}): ArrivalList | null {
  if (!trip.start || !DATE.test(trip.start) || trip.today > addDays(trip.start, 1)) return null;
  if (trip.end && trip.end < trip.today) return null;
  const groups = GROUPS.map((g) => ({
    id: g.id,
    title: t.groups[g.id],
    steps: g.steps.map((id) => {
      const href = LINKS[id];
      const title = id === "hotel" && trip.firstCity ? t.hotelIn(trip.firstCity) : t.steps[id].title;
      return { id, done: trip.dismissed.has(arrivalKey(id)), title, detail: t.steps[id].detail, link: href ? { href, label: t.links[id as keyof typeof t.links] } : null };
    }),
  }));
  const done = groups.flatMap((g) => g.steps).filter((s) => s.done).length;
  return {
    hidden: trip.dismissed.has(ARRIVAL_HIDDEN),
    open: done < ARRIVAL_STEPS.length && trip.today >= addDays(trip.start, -OPEN_DAYS),
    done,
    total: ARRIVAL_STEPS.length,
    groups,
  };
}
