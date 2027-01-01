/** 0048: 2027's closed days after a public holiday, set by id on the rows
 *  the draft-only seed upsert can't reach. Read as text: no database runs
 *  here. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { allPlaces } from "@/lib/places/seed";

const code = readFileSync(join(process.cwd(), "supabase/migrations/0048_holiday_shifts.sql"), "utf8").replace(/\r\n/g, "\n").replace(/--[^\n]*/g, "");
const ADD = /update places set closed_dates = array\(select distinct d from unnest\(closed_dates \|\| array\[([^\]]*)\]::date\[\]\) as d order by d\)\s+where id in \(([^)]*)\);/g;
const list = (s: string) => s.split(",").map((x) => x.trim().replace(/^'|'$/g, ""));
const set = new Map([...code.matchAll(ADD)].flatMap(([, dates, ids]) => list(ids).map((id) => [id, list(dates)] as const)));

it("adds the seeds' dates, to each place once, 0049's, 0050's and 0053's aside", () => {
  const ids = [...code.matchAll(ADD)].flatMap(([, , x]) => list(x));
  expect([ids.length, set.size, [...set.values()].flat().length]).toEqual([54, 54, 277]);
  // A date added to one of these seeds later needs a migration too: the
  // loaded rows don't get it from the seed.
  const later = readFileSync(join(process.cwd(), "supabase/migrations/0049_maintenance_closures.sql"), "utf8").split(";");
  for (const [id, dates] of set) {
    const more = later.find((x) => x.includes(`id = '${id}'`) && x.includes("closed_dates"))?.match(/\d{4}-\d\d-\d\d/g) ?? [];
    // 0050's and 0053's runs of days: himeji-closures.test.ts and
    // western-art-closures.test.ts hold them to the seed.
    const own = (allPlaces.find((p) => p.id === id)?.closedDates ?? [])
      .filter((d) => id !== "hmj-history-museum" || d > "2027-01-04")
      .filter((d) => id !== "tky-western-art-museum" || d < "2027-02-22" || d > "2027-03-19");
    expect([...own].sort(), id).toEqual([...dates, ...more].sort());
  }
});

it("covers every place with a 2027 holiday date but those not on live when it was written", () => {
  const later = new Set(["hmj-city-art-museum", "ash-city-museum", "nah-fukushuen", "nah-museum", "nah-shikinaen", "mtb-dream-center", "mtb-oceanic-culture-museum", "ngn-art-museum", "ish-yaeyama-museum", "otr-nitori-museum", "toy-volcano-museum", "tym-art-museum", "ise-chokokan", "ngy-tokugawa-museum", "ngy-tokugawaen", "ngy-toyota-museum", "ngy-aquarium", "ngy-zoo", "ngy-ghibli-park", "nri-kiso-shikkikan", "kwe-honmaru-goten", "kwe-city-museum"]);
  // Set by id in a migration of its own instead: 0056 (sagano-train-hours.test.ts).
  const own = new Set(["kyt-sagano-train"]);
  const missing = allPlaces.filter((p) => p.closedWeekdays?.length && p.closedDates?.some((d) => d > "2027-01-04") && !set.has(p.id) && !later.has(p.id) && !own.has(p.id)).map((p) => p.id);
  expect(missing).toEqual([]);
});

it("does nothing else: no other statement, and no row chosen by its status", () => {
  expect(code.replace(ADD, "").trim()).toBe("");
  expect(code).not.toMatch(/verification_status|delete|insert|alter|drop/i);
});
