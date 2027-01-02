/** The drafted place seeds as SQL, for scripts/export-places-seed.ts.
 *
 *  Every row lands as a draft. Re-running refreshes DRAFT rows only: a
 *  record a human has verified is never overwritten by a re-export — the
 *  signature stands until someone withdraws it in /admin. (A fact that must
 *  reach verified rows too goes in a migration, as 0032 does for
 *  closed_yearly.) closed_dates and dated_hours, one-off dates, are written the same way,
 *  and part_closures (0055). shelter (0059) is written only where a seed
 *  has its own: null leaves its category's default. */
import { isCalendarDate } from "@/lib/calendar-date";
import { isYearlyRange } from "@/lib/engine/closures";
import { CATEGORY_SHELTER, SHELTER_LEVELS } from "@/lib/engine/shelter";
import type { PlaceSeed } from "./seed/types";

/** Refuses duplicate ids, links to places not in the batch, malformed
 *  closures (yearly, dated, part closures) and dated hours, and a shelter
 *  that isn't a level or only repeats its category's default. */
export function checkSeeds(all: readonly PlaceSeed[]): void {
  const seen = new Set<string>();
  for (const p of all) {
    if (seen.has(p.id)) throw new Error(`duplicate place id ${p.id}`);
    seen.add(p.id);
    for (const c of p.conflicts ?? []) if (!all.some((q) => q.id === c)) throw new Error(`${p.id} conflicts_with unknown ${c}`);
    for (const c of p.pairs ?? []) if (!all.some((q) => q.id === c)) throw new Error(`${p.id} pairs_with unknown ${c}`);
    for (const r of p.closedYearly ?? []) if (!isYearlyRange(r)) throw new Error(`${p.id} closed_yearly "${r}" is not MM-DD or MM-DD..MM-DD`);
    for (const d of p.closedDates ?? []) if (!isCalendarDate(d)) throw new Error(`${p.id} closed_dates "${d}" is not a YYYY-MM-DD date`);
    const dated = new Set<string>();
    for (const h of p.datedHours ?? []) {
      if (!isCalendarDate(h.date)) throw new Error(`${p.id} dated_hours "${h.date}" is not a YYYY-MM-DD date`);
      if (!isClock(h.opens) || !isClock(h.closes)) throw new Error(`${p.id} dated_hours ${h.date}: "${h.opens}"–"${h.closes}" are not HH:MM times`);
      if (h.closes <= h.opens) throw new Error(`${p.id} dated_hours ${h.date}: closes ${h.closes} is not after opens ${h.opens}`);
      if (dated.has(h.date)) throw new Error(`${p.id} dated_hours gives ${h.date} twice`);
      if ((p.closedDates ?? []).includes(h.date)) throw new Error(`${p.id} dated_hours ${h.date} is also a closed date`);
      dated.add(h.date);
    }
    if (p.shelter !== undefined) {
      if (!SHELTER_LEVELS.includes(p.shelter)) throw new Error(`${p.id} shelter "${p.shelter}" is not one of ${SHELTER_LEVELS.join(", ")}`);
      if (p.shelter === CATEGORY_SHELTER[p.category]) throw new Error(`${p.id} shelter "${p.shelter}" is already the default for a ${p.category}: leave it out`);
    }
    const parts = new Set<string>();
    for (const c of p.partClosures ?? []) {
      if (!c.part.trim()) throw new Error(`${p.id} part_closures has an entry without a part's name`);
      if (parts.has(c.part)) throw new Error(`${p.id} part_closures gives "${c.part}" twice`);
      if (!c.dates.length) throw new Error(`${p.id} part_closures "${c.part}" has no dates`);
      for (const d of c.dates) if (!isCalendarDate(d)) throw new Error(`${p.id} part_closures "${c.part}": "${d}" is not a YYYY-MM-DD date`);
      if (new Set(c.dates).size !== c.dates.length) throw new Error(`${p.id} part_closures "${c.part}" gives a date twice`);
      parts.add(c.part);
    }
  }
}

/** "HH:MM" on a 24-hour clock, 00:00 to 23:59 (parseClock is laxer). */
export function isClock(s: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s);
}

const q = (v: unknown) => (v == null ? "null" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const arr = (a: readonly unknown[] | undefined, cast: string) => `array[${(a ?? []).map(q).join(", ")}]::${cast}`;

const cols = [
  "id", "city_id", "name", "name_ja", "category", "coords", "nearest_station", "station_walk_min",
  "interest_tags", "energy", "crowd_level", "discovery", "signature", "physical_demand",
  "duration_taste_min", "duration_typical_min", "duration_full_min", "best_window", "crowd_note",
  "worth_it_if", "skip_if", "local_tip", "cost_jpy", "booking_req", "booking_lead_days",
  "opens_at", "closes_at", "hours_vary", "closed_weekdays", "closed_yearly", "closed_dates", "dated_hours", "evening_only", "many_closed_weekdays", "part_closures", "conflicts_with", "pairs_with", "seasons", "sources", "shelter",
  "verification_status",
];

const row = (p: PlaceSeed) => [
  q(p.id), q(p.city), q(p.name), q(p.nameJa), q(p.category),
  `extensions.ST_SetSRID(extensions.ST_MakePoint(${p.lon}, ${p.lat}), 4326)::extensions.geography`,
  q(p.station), q(p.walk),
  arr(p.tags, "interest_tag[]"), q(p.energy), q(p.crowd), q(p.discovery), q(p.signature), q(p.physical ?? null),
  q(p.taste), q(p.typical), q(p.full), arr(p.window, "text[]"), q(p.crowdNote),
  arr(p.worthIf, "text[]"), arr(p.skipIf, "text[]"), q(p.tip), q(p.cost), q(p.booking ?? "none"), q(p.lead ?? null),
  q(p.opens ?? null), q(p.closes ?? null), p.hoursVary ? "true" : "false", arr(p.closedWeekdays, "int[]"), arr(p.closedYearly, "text[]"), arr(p.closedDates, "date[]"), `${q(JSON.stringify(p.datedHours ?? []))}::jsonb`, p.eveningOnly ? "true" : "false", arr(p.manyClosedWeekdays, "int[]"),
  `${q(JSON.stringify(p.partClosures ?? []))}::jsonb`,
  arr(p.conflicts, "text[]"), arr(p.pairs, "text[]"),
  arr(p.seasons, "text[]"), arr(p.sources, "text[]"), q(p.shelter ?? null),
  "'draft'",
];

const updates = cols.filter((c) => c !== "id").map((c) => `${c} = excluded.${c}`).join(", ");

/** The whole seed file: one guarded upsert per city. */
export function placesSeedSql(all: readonly PlaceSeed[]): string {
  checkSeeds(all);
  const byCity = new Map<string, PlaceSeed[]>();
  for (const p of all) (byCity.get(p.city) ?? byCity.set(p.city, []).get(p.city)!).push(p);

  const out: string[] = [
    "-- Bento · seed · drafted places for the Kansai–Sanyo corridor and Tokyo",
    "-- Generated by scripts/export-places-seed.ts from src/lib/places/seed/*.ts.",
    "-- Every row is a DRAFT. Judgement fields stay hidden until verified in /admin.",
    "-- Re-applying refreshes drafts only; verified records are never overwritten.",
    "",
  ];
  for (const [city, places] of byCity) {
    out.push(`-- ${city} · ${places.length} records`);
    out.push(`insert into places (${cols.join(", ")}) values`);
    out.push(places.map((p) => `  (${row(p).join(", ")})`).join(",\n"));
    out.push(`on conflict (id) do update set ${updates}\nwhere places.verification_status = 'draft';`);
    out.push("");
  }
  return out.join("\n");
}
