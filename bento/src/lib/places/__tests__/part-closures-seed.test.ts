/** The parts shut while the place is open, as their own pages publish them
 *  (0055): Nijo Castle's two palaces and the Western Art Museum's
 *  collection. Dates written out here by hand from the pages, so a wrong
 *  rule in the seed can't pass by agreeing with itself. */
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { savedDayProblems } from "@/lib/engine/fit";
import { PLACE_COLUMNS } from "@/lib/engine/load";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";

const seed = (id: string) => allPlaces.find((p) => p.id === id)!;
const parts = (id: string) => new Map((seed(id).partClosures ?? []).map((c) => [c.part, c.dates]));
const days = (from: string, to: string) => Array.from({ length: (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1 },
  (_, i) => new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10));
const traveller = { pace: "standard" as const, interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null };
/** What the day box says about a 10:00 visit on `date`, with the place's part closures. */
function lines(id: string, date: string): string[] {
  const s = seed(id);
  const p = { ...seedToPlaceInput(s), partClosures: s.partClosures };
  return savedDayProblems({ date, items: [{ placeId: id, startMin: 10 * 60, durationMin: 60 }], places: new Map([[id, p]]), traveller, dayEnd: false })[0];
}
const C = copy.plan;

describe("Nijo Castle (nijo-jocastle.city.kyoto.lg.jp/guide/annai/)", () => {
  const nijo = parts("kyt-nijo-castle");

  it("lists only its two palaces", () => {
    expect([...nijo.keys()]).toEqual(["Ninomaru Palace", "Honmaru Palace"]);
  });

  it("shuts the Ninomaru Palace every Tuesday in January, July, August and December 2027, and at New Year", () => {
    // No such Tuesday is a holiday in 2027, so none moves to the Wednesday.
    expect(nijo.get("Ninomaru Palace")).toEqual([
      "2027-01-01", "2027-01-02", "2027-01-03",
      "2027-01-05", "2027-01-12", "2027-01-19", "2027-01-26",
      "2027-07-06", "2027-07-13", "2027-07-20", "2027-07-27",
      "2027-08-03", "2027-08-10", "2027-08-17", "2027-08-24", "2027-08-31",
      "2027-12-07", "2027-12-14", "2027-12-21",
      "2027-12-26", "2027-12-27", "2027-12-28",
    ]);
  });

  it("shuts the Honmaru Palace each third Monday and the day after in 2027, except on holidays, and at New Year", () => {
    // 19 July and 20 September are holidays (Marine Day, Respect for the
    // Aged Day): the palace opens those Mondays.
    expect(nijo.get("Honmaru Palace")).toEqual([
      "2027-01-01", "2027-01-02", "2027-01-03",
      "2027-01-18", "2027-01-19", "2027-02-15", "2027-02-16", "2027-03-15", "2027-03-16",
      "2027-04-19", "2027-04-20", "2027-05-17", "2027-05-18", "2027-06-21", "2027-06-22",
      "2027-07-20", "2027-08-16", "2027-08-17", "2027-09-21", "2027-10-18", "2027-10-19",
      "2027-11-15", "2027-11-16", "2027-12-20", "2027-12-21",
      "2027-12-26", "2027-12-27", "2027-12-28",
    ]);
  });

  it("warns on those days, and says only closed when the whole castle is", () => {
    expect(lines("kyt-nijo-castle", "2027-01-05")).toEqual([C.fit.partsShut(["Ninomaru Palace"])]);
    expect(lines("kyt-nijo-castle", "2027-01-18")).toEqual([C.fit.partsShut(["Honmaru Palace"])]);
    expect(lines("kyt-nijo-castle", "2027-01-19")).toEqual([C.fit.partsShut(["Ninomaru Palace", "Honmaru Palace"])]);
    expect(lines("kyt-nijo-castle", "2027-07-19")).toEqual([]);
    expect(lines("kyt-nijo-castle", "2027-01-06")).toEqual([]);
    // Inside its yearly closure (26 Dec – 3 Jan): closed, nothing more.
    expect(lines("kyt-nijo-castle", "2027-01-02")).toHaveLength(1);
    expect(lines("kyt-nijo-castle", "2027-01-02")[0]).not.toBe(C.fit.partsShut(["Ninomaru Palace", "Honmaru Palace"]));
  });
});

// Nijo's rules are written out only for 2027: 2028's holidays aren't in
// holiday-shift.ts yet (the Cabinet Office publishes them in February
// 2027), and both rules move with holidays. This fails from 1 November of
// the last year stored, so the dates are extended before they run out.
it("Nijo's palace dates are extended before they run out", () => {
  const last = [...parts("kyt-nijo-castle").values()].flat().sort().at(-1)!;
  const today = new Date().toISOString().slice(0, 10);
  expect(today < `${last.slice(0, 4)}-11-01`, `Nijo Castle's part closures end on ${last}: add the next year's holidays to holiday-shift.ts, then the palaces' dates (seed and a migration)`).toBe(true);
});

describe("the National Museum of Western Art (nmwa.go.jp/jp/visit/)", () => {
  it("shuts its permanent collection from 12 January to 19 March 2027", () => {
    expect([...parts("tky-western-art-museum").entries()]).toEqual([["permanent collection", days("2027-01-12", "2027-03-19")]]);
  });

  it("warns on the days the museum is open for its exhibition, and says only closed once the whole museum is", () => {
    const warned = days("2027-01-01", "2027-03-31").filter((d) => lines("tky-western-art-museum", d).includes(C.fit.partsShut(["permanent collection"])));
    const open = days("2027-01-13", "2027-02-21").filter((d) => new Date(`${d}T00:00:00Z`).getUTCDay() !== 1);
    expect(warned).toEqual(open);
    expect(lines("tky-western-art-museum", "2027-02-24")).toEqual([C.leftOut.closedDate]);
    expect(lines("tky-western-art-museum", "2027-01-12")).toHaveLength(1);
  });
});

// Nothing new reaches Bento Man: his places come through PLACE_COLUMNS
// (Supabase) or seedToPlaceInput (the in-memory store), and neither carries
// part closures.
describe("Bento Man's places", () => {
  it("never carry part closures", () => {
    expect(PLACE_COLUMNS).not.toContain("part_closures");
    expect(seedToPlaceInput(seed("kyt-nijo-castle"))).not.toHaveProperty("partClosures");
  });
});
