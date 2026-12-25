import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import { CITY_HUBS, STOP_LAST_RIDE_MIN, hubFor } from "@/lib/engine/route";
import { copy } from "@/copy";
import { hardFilter } from "@/lib/engine/filter";
import { planDay } from "@/lib/engine/schedule";
import { travelFromGraph } from "@/lib/engine/travel";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";

const g = buildGraph(stations, edges);
const mine = () => networks.find((n) => n.file === "miyako.ts")!;

describe("miyako.ts", () => {
  it("is registered, and Miyakojima's stays start in the city centre", () => {
    expect(networks.map((n) => n.file)).toContain("miyako.ts");
    expect(mine().stations.every((s) => s.cityId === "miyakojima")).toBe(true);
    expect([CITY_HUBS.miyakojima, hubFor("miyakojima", g)]).toEqual(["ichiba-dori", "ichiba-dori"]);
  });

  it("each ride is one leg at the timetable's fare, the slowest bus each way", () => {
    // [from, to, fare, minutes there, back, stops]: both operators' data at
    // OTTOP, read 25 December 2026.
    const rides: [string, string, number, number, number, number][] = [
      ["ichiba-dori", "miyako-airport", 240, 18, 18, 11],
      ["ichiba-dori", "ueno-german-village", 430, 44, 43, 30],
      ["miyako-airport", "ueno-german-village", 300, 26, 26, 19],
      ["shimojishima-airport", "ichiba-dori", 600, 28, 28, 13],
      ["shimojishima-airport", "miyako-airport", 700, 43, 43, 24],
      ["kita-sho-mae", "chugakko-mae", 360, 31, 31, 11],
      ["kita-sho-mae", "karimata", 380, 33, 33, 12],
    ];
    for (const [a, b, fare, there, back, stops] of rides) {
      for (const [x, y, min] of [[a, b, there], [b, a, back]] as const) {
        const r = route(g, x, y)!;
        expect([r.legs.length, r.fareJpy, r.fareKind, r.minutes, r.legs[0].stops], `${x} → ${y}`).toEqual([1, fare, "exact", min, stops]);
      }
    }
  });

  it("has no ride to a stop a visitor can't count on getting back from", () => {
    // Narikawa has two buses a day; the ones to Maehama and Toguchi beaches
    // wait for flights and are cancelled with them.
    expect(mine().stations.map((s) => s.id).sort()).toEqual(["chugakko-mae", "ichiba-dori", "karimata", "kita-sho-mae", "miyako-airport", "shimojishima-airport", "ueno-german-village"]);
  });

  it("offers no quick hop between Chugakko-mae and Karimata: buses are about two hours apart", () => {
    expect(route(g, "chugakko-mae", "karimata")!.minutes).toBeGreaterThan(60);
  });

  it("puts each stop where the operators' data has it", () => {
    expect(mine().stations.map((s) => [s.id, s.lat, s.lon])).toEqual([
      ["ichiba-dori", 24.8047, 125.2795], ["miyako-airport", 24.7796, 125.2981], ["shimojishima-airport", 24.8301, 125.149], ["ueno-german-village", 24.7203, 125.3219],
      ["kita-sho-mae", 24.8055, 125.2815], ["chugakko-mae", 24.8868, 125.28], ["karimata", 24.894, 125.277],
    ]);
  });

  it("says when the last buses leave, and which run only on some days", () => {
    const note = (from: string, to: string) => mine().edges.find((e) => e.from === from && e.to === to)!.note!;
    expect(note("ichiba-dori", "miyako-airport")).toMatch(/city at 17:44[^.]*airport at 18:43/);
    expect(note("ichiba-dori", "ueno-german-village")).toMatch(/18:28/);
    expect(note("shimojishima-airport", "ichiba-dori")).toMatch(/Shimojishima Airport at 17:00[^.]*city at 15:38[^.]*Miyako Airport at 15:23/);
    expect(note("shimojishima-airport", "ichiba-dori")).toMatch(/first run each way is on Wednesdays and Saturdays only/);
    expect(note("kita-sho-mae", "karimata")).toMatch(/two hours apart in the daytime/);
    expect(note("kita-sho-mae", "karimata")).toMatch(/Karimata at 16:08[^.]*18:08 on weekdays only[^.]*19:48/);
  });

  it("warns that the Shimojishima bus runs with its flights", () => {
    const notes = mine().edges.filter((e) => e.from === "shimojishima-airport" || e.to === "shimojishima-airport").map((e) => e.note ?? "");
    expect(notes.length).toBe(4);
    for (const n of notes) expect(n).toMatch(/flight/);
  });

  it("plans visits to end by a bus that runs every day", () => {
    // The 18:08 from Karimata is weekdays only, and the next is at 19:48.
    expect([STOP_LAST_RIDE_MIN["ueno-german-village"], STOP_LAST_RIDE_MIN["chugakko-mae"], STOP_LAST_RIDE_MIN.karimata]).toEqual([18 * 60 + 28, 16 * 60 + 10, 16 * 60 + 8]);
  });
});

describe("Miyakojima's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const traveller = { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1];
  const closedOn = (id: string, date: string) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }), traveller, {
    date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set(),
  } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("has the island's main sights, by bus only where the bus is dependable", () => {
    const by = Object.fromEntries(allPlaces.filter((x) => x.city === "miyakojima").map((x) => [x.id, x.station]));
    expect(by).toEqual({
      "myk-maehama-beach": null, "myk-higashi-hennazaki": null, "myk-sunayama-beach": null,
      "myk-irabu-bridge": null, "myk-toriike": null, "myk-toguchi-beach": null, "myk-nishi-hennazaki": null, "myk-aragusuku-beach": null,
      "myk-german-village": "ueno-german-village", "myk-underwater-observatory": "chugakko-mae", "myk-yukishio-museum": "karimata", "myk-painagama-beach": "ichiba-dori",
    });
  });

  it("tells a bus traveller to choose between the two northern museums", () => {
    for (const id of ["myk-underwater-observatory", "myk-yukishio-museum"]) expect(p(id).tip, id).toMatch(/two hours apart/);
  });

  it("tells travellers to take a car or taxi where Bento plans no bus", () => {
    for (const x of allPlaces.filter((y) => y.city === "miyakojima" && y.station === null)) expect(x.tip, x.id).toMatch(/car or taxi/i);
    for (const id of ["myk-maehama-beach", "myk-toguchi-beach"]) expect(p(id).tip, id).toMatch(/bus[^.]*flight/i);
  });

  it("passes on the city's warning at every beach", () => {
    const beaches = allPlaces.filter((y) => y.city === "miyakojima" && /beach$/.test(y.id));
    expect(beaches.length).toBe(5);
    for (const x of beaches) expect(x.tip, x.id).toMatch(/aren't official swimming beaches/);
  });

  it("keeps the facts read from the official pages", () => {
    const f = (id: string) => [p(id).cost, p(id).opens, p(id).closes];
    expect(f("myk-german-village")).toEqual([750, "09:30", "17:30"]);
    expect(f("myk-underwater-observatory")).toEqual([1000, "09:00", "17:00"]);
    expect(f("myk-yukishio-museum")).toEqual([0, "09:00", "17:00"]);
    // The lighthouse stands on the cape: one stop, its hours in the tip.
    expect(f("myk-higashi-hennazaki")).toEqual([0, undefined, undefined]);
    expect(p("myk-higashi-hennazaki").tip).toMatch(/lighthouse[^.]*¥300[^.]*9:30 to 12:00[^.]*13:00 to 16:30/i);
    expect(p("myk-underwater-observatory").tip).toMatch(/weekends[^.]*16:10[^.]*four hours/);
    expect(p("myk-yukishio-museum").tip).toMatch(/weekends[^.]*16:08[^.]*four hours/);
  });

  it("leaves the German village out on Tuesdays and Thursdays", () => {
    expect(["2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15"].map((d) => closedOn("myk-german-village", d))).toEqual([true, false, true, false]);
  });
});

describe("days on Miyakojima", () => {
  const places = allPlaces.filter((x) => x.city === "miyakojima").map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
  const travel = travelFromGraph(g);
  const base = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null } as const;

  it("never plans both northern museums in a day, even with one of them pinned", () => {
    // Buses there are up to two hours apart in the day, and the 16:08 is the
    // last back until 19:48 at weekends. 16 January 2027 is a Saturday.
    const north = ["myk-underwater-observatory", "myk-yukishio-museum"];
    let seen = 0;
    for (const pin of [undefined, ...north]) for (const pace of ["relaxed", "standard", "packed"] as const) for (const date of ["2027-01-16", "2027-05-12"]) for (const energy of [0.2, 0.5, 0.8]) for (const dayStartMin of [7 * 60, 9 * 60, 11 * 60]) {
      const d = planDay({ date, cityId: "miyakojima", places, travel, traveller: { ...base, energy, pace, interestTags: [], excludes: [], mobility: [] }, dayStartMin, startNamed: true,
        ...(pin ? { locked: [{ placeId: pin, startMin: 12 * 60 }] } : {}) });
      const mine = d.items.filter((i) => north.includes(i.placeId)).length;
      seen += mine;
      expect(mine, `${pin} ${pace} ${date} ${energy} ${dayStartMin}`).toBeLessThan(2);
    }
    expect(seen).toBeGreaterThan(20);
  });

  it("gives a true reason for leaving the second one out", () => {
    // One sentence for every pair: neighbours with few buses here, two
    // alike in Tokyo (teamLab), opposite ends of Kyoto. So it gives no cause.
    const why = copy.plan.leftOut.clash("Yukishio Museum");
    expect(why).toBe("best kept for a different day from Yukishio Museum");
  });

  it("ends every visit by bus in time for the last one", () => {
    const LAST: Record<string, number> = { "myk-german-village": 18 * 60 + 28, "myk-underwater-observatory": 16 * 60 + 10, "myk-yukishio-museum": 16 * 60 + 8 };
    let seen = 0;
    const north = ["myk-underwater-observatory", "myk-yukishio-museum"];
    // A Wednesday, when the German village is open; late starts and all three
    // paces; the bus places alone, so the plan can't avoid them.
    for (const pace of ["relaxed", "standard", "packed"] as const) for (const dayStartMin of [undefined, 12 * 60, 14 * 60]) for (const set of [places, places.filter((x) => LAST[x.id])]) {
      const d = planDay({ date: "2027-05-12", cityId: "miyakojima", places: set, travel, traveller: { ...base, pace, interestTags: [], excludes: [], mobility: [] }, ...(dayStartMin == null ? {} : { dayStartMin, startNamed: true }) });
      // One bus trip north a day: the next bus on is about two hours later.
      expect(d.items.filter((i) => north.includes(i.placeId)).length, `${pace} ${dayStartMin}`).toBeLessThan(2);
      for (const i of d.items) if (LAST[i.placeId]) {
        seen++;
        expect(i.endMin + places.find((x) => x.id === i.placeId)!.stationWalkMin!, `${i.placeId} ${pace} ${dayStartMin}`).toBeLessThanOrEqual(LAST[i.placeId]);
      }
    }
    expect(seen).toBeGreaterThan(5);
  });
});
