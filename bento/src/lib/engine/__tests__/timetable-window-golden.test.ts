// Plans inside the dates a ride's times are published for stay exactly as
// they were before rides outside those dates were said to be unconfirmed:
// the golden file holds each plan's JSON as the planner on main made it
// (31 December 2026, at 69148df8). To write it again, on purpose only:
// WRITE_GOLDEN=1 npx vitest run src/lib/engine/__tests__/timetable-window-golden.test.ts
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildGraph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";
import { planDay } from "@/lib/engine/schedule";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes, travelAround, travelAsMove } from "@/lib/engine/travel-day";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { onwardNote, rideNotes } from "@/lib/trips/ride-choice";

const FILE = fileURLToPath(new URL("./fixtures/timetable-window-golden.json", import.meta.url));
const g = buildGraph(stations, edges);
const trains = cityTrainMinutes(g);
const trav = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [] };
const inputs = new Map(["narai", "kiso-valley"].map((c) => [c, allPlaces.filter((x) => x.city === c).map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }))]));

// [city of the day, bed, where they woke (a travel day) or null]
const DAYS: [string, string, string | null][] = [
  ["narai", "narai", null], ["narai", "matsumoto", null], ["narai", "kiso-valley", null], ["narai", "nagoya", null],
  ["narai", "narai", "matsumoto"], ["narai", "matsumoto", "narai"], ["narai", "narai", "kiso-valley"], ["narai", "kiso-valley", "narai"],
  ["kiso-valley", "kiso-valley", null], ["kiso-valley", "narai", null], ["kiso-valley", "nagoya", null],
  ["kiso-valley", "kiso-valley", "narai"], ["kiso-valley", "narai", "kiso-valley"], ["matsumoto", "matsumoto", "narai"],
];
// Inside both the trains' dates (to 12 March 2027) and the buses' (to 31
// March), New Year's own bus times included.
const DATES = ["2026-12-31", "2027-01-02", "2027-01-20", "2027-02-17", "2027-03-10", "2027-03-12"];
const PACES = ["relaxed", "standard", "packed"] as const;

function outputs(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const date of DATES) for (const [city, bed, origin] of DAYS) for (const pace of PACES) {
    const move = travelAsMove(travelAround(bed, origin, city, trains, date), city, trains);
    const plan = planDay({
      date, cityId: city, places: inputs.get(city) ?? allPlaces.filter((x) => x.city === city).map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" })),
      travel: travelFromGraph(g), locked: [], bookedPlaceIds: [], onlyDay: true, ...(move ? { move } : {}),
      traveller: { ...trav, pace, interestTags: [] },
    } as never);
    const items = plan.items.map((i) => ({ name: i.name, startMin: i.startMin ?? null, durationMin: i.durationMin ?? null }));
    const card = rideNotes({ note: null, slower: false, items, move: move ?? null, usualStart: 9 * 60, plan: null });
    const onward = onwardNote({ fasterBy: null, items, move: move ?? null, usualStart: 9 * 60 });
    out[`${date} ${city} bed=${bed} from=${origin ?? "-"} ${pace}`] = JSON.stringify({ move, plan, card, onward });
  }
  return out;
}

const digest = (s: string) => createHash("sha256").update(s).digest("hex");

describe("plans inside a published timetable", () => {
  it("are exactly what the planner on main made", () => {
    const got = outputs();
    if (process.env.WRITE_GOLDEN === "1") writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(Object.entries(got).map(([k, v]) => [k, digest(v)])), null, 1)}\n`);
    const want = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, string>;
    expect(Object.keys(got)).toEqual(Object.keys(want));
    const changed = Object.keys(want).filter((k) => digest(got[k]) !== want[k]);
    expect(changed).toEqual([]);
    expect(Object.keys(want).length).toBe(DATES.length * DAYS.length * PACES.length);
  });
});
