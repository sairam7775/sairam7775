import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kawagoe from "../seed/kawagoe";
import { transitSeedSql } from "../export-sql";
import { RAIL_PASSES } from "../passes";
import { fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { hardFilter } from "@/lib/engine/filter";
import { planDay } from "@/lib/engine/schedule";
import { DEPARTURES, PUBLISHED_FOR } from "@/lib/engine/timed-rides";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes, travelAround, travelAsMove } from "@/lib/engine/travel-day";
import { allPlaces } from "@/lib/places/seed";
import { HOLIDAYS_2027 } from "@/lib/places/seed/holiday-shift";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { placesSeedSql } from "@/lib/places/export-sql";
import type { PlaceInput } from "@/lib/engine/types";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const mine = allPlaces.filter((x) => x.city === "kawagoe");
const inputs = mine.map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
const input = (id: string) => inputs.find((x) => x.id === id)!;
const seed = (id: string) => mine.find((x) => x.id === id)!;
const trav = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [] };
const PACES = ["relaxed", "standard", "packed"] as const;
const own = new Set(kawagoe.stations.map((s) => s.id));
const TOBU = "Tobu Tojo Line · Express";
const SEIBU = "Seibu Shinjuku Line · Express";
const JR = "JR Saikyo Line";

describe("kawagoe.ts", () => {
  it("is registered, and a stay starts at Kawagoe station", () => {
    expect(networks.map((n) => n.file)).toContain("kawagoe.ts");
    expect(kawagoe.stations.map((s) => s.id).sort()).toEqual(["hon-kawagoe", "kawagoe", "kawagoeshi"]);
    expect(hubFor("kawagoe", g)).toBe("kawagoe");
  });

  // Tobu's and Seibu's own fare tables by km (IC fares): Tobu since 18 March
  // 2023, Seibu since its fare rise of 14 March 2026.
  it("costs Tobu's and Seibu's own fares, one train each from Ikebukuro and Takadanobaba", () => {
    const cases: [string, string, number, string][] = [
      ["ikebukuro", "kawagoe", 481, TOBU], ["kawagoe", "ikebukuro", 481, TOBU],
      ["ikebukuro", "kawagoeshi", 481, TOBU], ["kawagoeshi", "ikebukuro", 481, TOBU],
      ["kawagoe", "kawagoeshi", 157, TOBU], ["kawagoeshi", "kawagoe", 157, TOBU],
      ["takadanobaba", "hon-kawagoe", 592, SEIBU], ["hon-kawagoe", "takadanobaba", 592, SEIBU],
    ];
    for (const [a, b, yen, line] of cases) {
      const r = route(g, a, b)!;
      expect([r.legs.length, r.fareJpy, r.fareKind, r.legs[0].line], `${a} → ${b}`).toEqual([1, yen, "exact", line]);
    }
  });

  it("times the rides as the operators' timetables give them, and walks between Kawagoeshi and Hon-Kawagoe", () => {
    const edge = (from: string, to: string, line: string) => edges.find((e) => e.from === from && e.to === to && e.line === line)!;
    expect([edge("ikebukuro", "kawagoe", TOBU).minutes, edge("kawagoe", "ikebukuro", TOBU).minutes, edge("kawagoe", "kawagoeshi", TOBU).minutes]).toEqual([33, 33, 3]);
    expect([edge("ikebukuro", "kawagoeshi", TOBU).minutes, edge("takadanobaba", "hon-kawagoe", SEIBU).minutes]).toEqual([36, 57]);
    expect([edge("ikebukuro", "kawagoe", JR).minutes, edge("kawagoe", "ikebukuro", JR).minutes]).toEqual([54, 55]);
    expect([edge("kawagoeshi", "hon-kawagoe", "walk").mode, edge("kawagoeshi", "hon-kawagoe", "walk").minutes]).toEqual(["walk", 9]);
    expect(edge("hon-kawagoe", "kawagoeshi", "walk").minutes).toBe(9);
  });

  // JR's rides take its trunk-line band by km (fares.ts): 39.6 km from
  // Ikebukuro is ¥715, and from Shinjuku, on the same through train, ¥803.
  it("prices JR's through rapid by JR East's band, from Ikebukuro and on from Shinjuku", () => {
    const noTobu = buildGraph(stations, edges.filter((e) => e.operator !== "tobu"));
    const fromIkebukuro = route(noTobu, "ikebukuro", "kawagoe")!;
    expect([fromIkebukuro.legs.length, fromIkebukuro.legs[0].line, fromIkebukuro.fareJpy, fromIkebukuro.minutes]).toEqual([1, JR, 715, 54]);
    const fromShinjuku = route(noTobu, "shinjuku", "kawagoe")!;
    expect([fromShinjuku.legs.length, fromShinjuku.legs[0].line, fromShinjuku.fareJpy]).toEqual([1, JR, 803]);
  });

  it("goes from Tokyo by Tobu from Ikebukuro, the quickest way", () => {
    const r = routeBetweenCities("tokyo-city", "kawagoe", g)!;
    expect(r.legs.at(-1)!.line, r.legs.map((l) => l.line).join(" > ")).toBe(TOBU);
    expect(r.legs.at(-1)!.to.id).toBe("kawagoe");
    expect(r.minutes).toBeLessThan(75);
  });

  it("takes its trains as they come: frequent lines, with no timetable of their own", () => {
    expect(Object.keys(DEPARTURES).filter((k) => k.split(">").some((s) => own.has(s)))).toEqual([]);
    expect(Object.keys(PUBLISHED_FOR).filter((k) => k.split(">").some((s) => own.has(s)))).toEqual([]);
  });

  it("leaves every other journey as it was", () => {
    const without = buildGraph(stations.filter((s) => !own.has(s.id)), edges.filter((e) => !own.has(e.from) && !own.has(e.to)));
    const cities = MAINLAND.filter((c) => c !== "kawagoe");
    for (const a of cities) for (const b of cities) if (a !== b)
      expect(fastestBetweenCities(a, b, g), `${a} → ${b}`).toEqual(fastestBetweenCities(a, b, without));
  }, WHOLE_NETWORK_MS);

  it("tells each Tobu ride its own paper-ticket fare", () => {
    const note = (from: string, to: string) => edges.find((e) => e.from === from && e.to === to && e.line === TOBU)!.note;
    for (const [a, b] of [["kawagoe", "kawagoeshi"], ["kawagoeshi", "kawagoe"]]) expect(note(a, b), `${a} → ${b}`).toBe("One stop. ¥160 by paper ticket.");
    for (const [a, b] of [["ikebukuro", "kawagoe"], ["kawagoeshi", "ikebukuro"]]) expect(note(a, b), `${a} → ${b}`).toContain("¥490 by paper ticket");
  });

  it("names its lines at Ikebukuro and Takadanobaba, so a request for Tobu Ikebukuro or Seibu Takadanobaba finds the station", () => {
    expect(g.stations.get("ikebukuro")!.lines).toEqual(expect.arrayContaining([TOBU, JR]));
    expect(g.stations.get("takadanobaba")!.lines).toContain(SEIBU);
  });

  // JR East's pass page refused an automated read and no other official page
  // confirmed the area: left out, so no saving is claimed (passes.ts).
  it("keeps Kawagoe out of the Tokyo Wide Pass's stations until its area is confirmed", () => {
    expect(RAIL_PASSES.find((p) => p.id === "tokyo-wide-3")!.coverage.stations).not.toContain("kawagoe");
  });

  it("is in the transit seed's SQL", () => {
    const sql = transitSeedSql(networks, stations, edges);
    for (const id of own) expect(sql, id).toContain(`('${id}', `);
    expect(sql).toContain(`('ikebukuro', 'kawagoe', '${TOBU}', 'rail', 'tobu', 30.5, 33, 481, 7,`);
    expect(sql).toContain(`('takadanobaba', 'hon-kawagoe', '${SEIBU}', 'rail', 'seibu', 45.5, 57, 592, 15,`);
  });
});

describe("Kawagoe's places", () => {
  const trains = cityTrainMinutes(g);
  const day = (date: string, bed: string, pace: (typeof PACES)[number], places: PlaceInput[] = inputs) => planDay({
    date, cityId: "kawagoe", places, travel: travelFromGraph(g, { mobility: [] }), locked: [], bookedPlaceIds: [], onlyDay: true,
    ...(bed === "kawagoe" ? {} : { move: travelAsMove(travelAround(bed, null, "kawagoe", trains, date), "kawagoe", trains)! }),
    traveller: { ...trav, mobility: [], pace, interestTags: [] },
  } as never);
  const ids = (d: ReturnType<typeof day>) => d.items.map((i) => i.placeId);
  const closedOn = (id: string, date: string) => hardFilter(input(id),
    { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1],
    { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set() } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("has 9, each at one of Bento's stations and reached from Kawagoe station", () => {
    expect(mine.map((x) => x.id).sort()).toEqual([
      "kwe-city-museum", "kwe-hikawa", "kwe-honmaru-goten", "kwe-kashiya-yokocho", "kwe-kitain",
      "kwe-kurazukuri", "kwe-matsuri-kaikan", "kwe-taisho-roman", "kwe-toki-no-kane",
    ]);
    for (const p of mine) {
      expect(g.stations.has(p.station!), p.id).toBe(true);
      expect(route(g, "kawagoe", p.station!), p.id).not.toBeNull();
    }
  });

  // The city museum's calendars for January to March 2027 (museum/1014603 for
  // the palace, 1014602 for the museum): the same dates for both.
  const PUBLISHED = ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-12", "2027-01-18", "2027-01-22", "2027-01-25",
    "2027-02-01", "2027-02-08", "2027-02-15", "2027-02-22", "2027-02-26", "2027-03-01", "2027-03-08", "2027-03-15", "2027-03-23", "2027-03-26", "2027-03-29"];
  it("shuts Honmaru Goten and the city museum on every day their calendars do, and on Monday holidays too", () => {
    const shut = (id: string) => {
      const out: string[] = [];
      for (let t = Date.parse("2027-01-01T00:00:00Z"); t <= Date.parse("2027-03-31T00:00:00Z"); t += 86_400_000) {
        const d = new Date(t).toISOString().slice(0, 10);
        if (closedOn(id, d)) out.push(d);
      }
      return out;
    };
    // Bento keeps Mondays shut even when they're holidays (11 January and 22 March),
    // which the calendars open: it may miss an opening, never sends anyone to a shut door.
    const mondayHolidays = HOLIDAYS_2027.filter((d) => d < "2027-04-01" && new Date(`${d}T00:00:00Z`).getUTCDay() === 1);
    expect(mondayHolidays).toEqual(["2027-01-11", "2027-03-22"]);
    const want = [...PUBLISHED, ...mondayHolidays].sort();
    for (const id of ["kwe-honmaru-goten", "kwe-city-museum"]) expect(shut(id), id).toEqual(want);
    // After March the rule: Mondays, the day after a Monday holiday, fourth Fridays that aren't holidays, the New Year.
    for (const d of ["2027-05-06", "2027-07-20", "2027-09-21", "2027-10-12", "2027-04-23", "2027-12-24", "2027-12-29"]) expect(closedOn("kwe-honmaru-goten", d), d).toBe(true);
    for (const d of ["2027-05-05", "2027-05-07", "2027-04-16", "2027-12-28"]) expect(closedOn("kwe-honmaru-goten", d), d).toBe(false);
  });

  it("shuts Kita-in and the festival museum on their own days, and never the streets or the shrine", () => {
    const shut: [string, string][] = [
      ["kwe-kitain", "2026-12-31"], ["kwe-kitain", "2027-01-08"], ["kwe-kitain", "2027-02-02"], ["kwe-kitain", "2027-02-03"], ["kwe-kitain", "2027-04-05"], ["kwe-kitain", "2027-08-16"],
      ["kwe-matsuri-kaikan", "2027-01-13"], ["kwe-matsuri-kaikan", "2027-01-27"], ["kwe-matsuri-kaikan", "2027-08-12"], ["kwe-matsuri-kaikan", "2027-12-29"], ["kwe-matsuri-kaikan", "2027-01-01"],
    ];
    for (const [id, date] of shut) expect(closedOn(id, date), `${id} ${date}`).toBe(true);
    const open: [string, string][] = [
      ["kwe-kitain", "2027-01-09"], ["kwe-kitain", "2027-04-06"], ["kwe-matsuri-kaikan", "2027-01-02"], ["kwe-matsuri-kaikan", "2027-01-20"], ["kwe-matsuri-kaikan", "2027-08-11"],
      ...["kwe-kurazukuri", "kwe-toki-no-kane", "kwe-kashiya-yokocho", "kwe-taisho-roman", "kwe-hikawa"].flatMap((id) => [[id, "2027-01-01"], [id, "2027-01-18"]] as [string, string][]),
    ];
    for (const [id, date] of open) expect(closedOn(id, date), `${id} ${date}`).toBe(false);
  });

  // Last entry stored as closing, as Narai's museums: no visit starts after it.
  it("stores the shortest hours, to the last entry", () => {
    const hours = (id: string) => [seed(id).opens, seed(id).closes, seed(id).hoursVary ?? false];
    expect(hours("kwe-kitain")).toEqual(["09:00", "15:30", true]);
    expect(hours("kwe-matsuri-kaikan")).toEqual(["09:30", "17:00", true]);
    expect(hours("kwe-honmaru-goten")).toEqual(["09:00", "16:30", false]);
    expect(hours("kwe-city-museum")).toEqual(["09:00", "16:30", false]);
    for (const id of ["kwe-kurazukuri", "kwe-toki-no-kane", "kwe-kashiya-yokocho", "kwe-taisho-roman", "kwe-hikawa"]) expect(hours(id), id).toEqual([undefined, undefined, false]);
  });

  it("plans a day around the warehouse street, from Kawagoe or from Tokyo, starting no visit past its last entry", () => {
    for (const date of ["2027-01-20", "2027-04-20", "2027-10-26"]) for (const bed of ["kawagoe", "tokyo-city"]) for (const pace of PACES) {
      const d = day(date, bed, pace);
      const got = ids(d);
      expect(got, `${date} ${bed} ${pace}`).toContain("kwe-kurazukuri");
      expect(got.length, `${date} ${bed} ${pace}`).toBeGreaterThan(2);
      for (const i of d.items) {
        const closes = seed(i.placeId).closes;
        if (closes) expect(i.startMin!, `${date} ${bed} ${pace} ${i.placeId}`).toBeLessThan(Number(closes.slice(0, 2)) * 60 + Number(closes.slice(3)));
      }
    }
  });

  it("leaves out what is shut that day", () => {
    // A Monday: the palace and the museum; Kita-in in its New Year break; a second Wednesday: the festival museum.
    for (const pace of PACES) {
      expect(ids(day("2027-01-18", "kawagoe", pace))).not.toEqual(expect.arrayContaining(["kwe-honmaru-goten"]));
      expect(ids(day("2027-01-18", "kawagoe", pace))).not.toContain("kwe-city-museum");
      expect(ids(day("2027-01-05", "kawagoe", pace))).not.toContain("kwe-kitain");
      expect(ids(day("2027-01-13", "kawagoe", pace))).not.toContain("kwe-matsuri-kaikan");
    }
  });

  it("keeps each place's station, walk and adult price", () => {
    const got = Object.fromEntries(mine.map((p) => [p.id, [p.station, p.walk, p.cost]]));
    expect(got).toEqual({
      "kwe-kurazukuri": ["hon-kawagoe", 15, 0], "kwe-toki-no-kane": ["hon-kawagoe", 15, 0], "kwe-kashiya-yokocho": ["hon-kawagoe", 21, 0],
      "kwe-kitain": ["hon-kawagoe", 15, 400], "kwe-hikawa": ["hon-kawagoe", 28, 0], "kwe-honmaru-goten": ["hon-kawagoe", 25, 100],
      "kwe-city-museum": ["hon-kawagoe", 27, 200], "kwe-matsuri-kaikan": ["hon-kawagoe", 20, 300], "kwe-taisho-roman": ["hon-kawagoe", 12, 0],
    });
  });

  // Worked out here by hand from the pages' rules and 2027's holidays, not with the seed's helpers.
  it("holds exactly the closed days the pages give for 2027, and no others", () => {
    const MUSEUMS = ["2027-01-12", "2027-01-22", "2027-02-26", "2027-03-23", "2027-03-26", "2027-04-23", "2027-05-06", "2027-05-28", "2027-06-25",
      "2027-07-20", "2027-07-23", "2027-08-27", "2027-09-21", "2027-09-24", "2027-10-12", "2027-10-22", "2027-11-26", "2027-12-24"];
    const MATSURI = ["2027-01-13", "2027-01-27", "2027-02-10", "2027-02-24", "2027-03-10", "2027-03-24", "2027-04-14", "2027-04-28", "2027-05-12",
      "2027-05-26", "2027-06-09", "2027-06-23", "2027-07-14", "2027-07-28", "2027-08-12", "2027-08-25", "2027-09-08", "2027-09-22", "2027-10-13",
      "2027-10-27", "2027-11-10", "2027-11-24", "2027-12-08", "2027-12-22"];
    const closures = Object.fromEntries(mine.map((p) => [p.id, [p.closedWeekdays ?? [], p.closedDates ?? [], p.closedYearly ?? []]]));
    expect(closures).toEqual({
      "kwe-kurazukuri": [[], [], []], "kwe-toki-no-kane": [[], [], []], "kwe-kashiya-yokocho": [[], [], []], "kwe-hikawa": [[], [], []], "kwe-taisho-roman": [[], [], []],
      "kwe-kitain": [[], [], ["12-25..01-08", "02-02..02-03", "04-02..04-05", "08-16"]],
      "kwe-honmaru-goten": [[1], MUSEUMS, ["12-29..01-03"]],
      "kwe-city-museum": [[1], MUSEUMS, ["12-29..01-03"]],
      "kwe-matsuri-kaikan": [[], MATSURI, ["12-29..01-01"]],
    });
  });

  it("says in the tips what Bento does where a page's rule and the plan differ", () => {
    // Open on a Monday holiday, shut the next day: Bento leaves both out.
    expect(seed("kwe-honmaru-goten").tip).toContain("When a Monday is a public holiday it opens and closes the next day instead; Bento leaves it out of plans on both days.");
    expect(seed("kwe-city-museum").tip).toContain("open on a Monday public holiday and closed the next day, though Bento leaves it out of plans on both");
    for (const id of ["kwe-honmaru-goten", "kwe-city-museum"]) expect(seed(id).tip, id).not.toContain("the next day when Monday");
    // Kita-in from 1 to 8 January: only the 500 Rakan; no crowd note for a day Bento never plans it.
    expect(seed("kwe-kitain").tip).toContain("from 1 January the 500 Rakan alone can be seen, 9:00 to 15:30");
    expect(seed("kwe-kitain").tip).toContain("(Bento leaves the temple out of plans until the 9th)");
    // Shut from the afternoon of 2 February by the temple; all day by Bento.
    expect(seed("kwe-kitain").tip).toContain("Bento leaves it out of plans all day on both");
    expect(seed("kwe-kitain").crowdNote).not.toContain("January");
    expect(seed("kwe-toki-no-kane").tip).toContain("between 1627 and 1634");
  });

  it("is in the places seed's SQL", () => {
    const sql = placesSeedSql(allPlaces);
    expect(sql).toContain("-- kawagoe · 9 records");
    for (const p of mine) expect(sql, p.id).toContain(`('${p.id}', 'kawagoe', `);
  });

  // Dated facts in the tips, each with the day to read its page again.
  const today = new Date().toISOString().slice(0, 10);
  it("has the Kurazukuri Museum's works and the city museum's 2027 calendar read again after March 2027", () => {
    expect(seed("kwe-kurazukuri").tip).toContain("March 2027");
    expect(today < "2027-04-01", "The Kurazukuri Museum's works were planned to the end of March 2027, and the city museum's calendar after March 2027 is worked out from its rule: read www.city.kawagoe.saitama.jp/kanko/k-spots/1011557/1011560.html, museum/1014602.html and museum/1014603.html, then update places/seed/kawagoe.ts").toBe(true);
  });

  it("has Seibu's Tokiiro Express read again before spring 2027", () => {
    expect(edges.find((e) => e.from === "takadanobaba" && e.to === "hon-kawagoe")!.note).toContain("Koedo limited express");
    expect(today < "2027-03-01", "Seibu replaces the Koedo limited express with the Tokiiro Express in spring 2027: read seiburailway.jp/railways/tokiiro/ and update SEIBU_NOTE in transit/seed/kawagoe.ts").toBe(true);
  });

  it("has Tobu's minutes checked again on its timetable of 13 March 2027", () => {
    expect(today < "2027-03-13", "Tobu's new Tojo Line timetable starts on 13 March 2027: check the Ikebukuro – Kawagoe minutes and the Kawagoe Limited Expresses in transit/seed/kawagoe.ts").toBe(true);
  });

  // Like Narai's: the rules are written out for 2027 only (holiday-shift.ts).
  it("has 2028's closing days added before they are needed", () => {
    const last = (id: string) => seed(id).closedDates!.at(-1)!;
    for (const id of ["kwe-honmaru-goten", "kwe-city-museum", "kwe-matsuri-kaikan"]) expect(last(id).slice(0, 4), id).toBe("2027");
    expect(today < "2027-11-01", "Honmaru Goten's, the city museum's and the festival museum's closing days stop at 2027: add 2028's holidays to places/seed/holiday-shift.ts and their dates to places/seed/kawagoe.ts").toBe(true);
  });

  it("has Kita-in's gate works read again after September 2027", () => {
    expect(seed("kwe-kitain").tip).toContain("September 2027");
    expect(today < "2027-10-01", "Kita-in's main gate was under repair to about September 2027: read kitain.net/news/post-3072/ and update kwe-kitain's tip in places/seed/kawagoe.ts").toBe(true);
  });
});
