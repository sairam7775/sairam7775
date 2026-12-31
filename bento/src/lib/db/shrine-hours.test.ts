/** 0060: hours and dated facts for places stored with no hours, each from its
 *  own site, read 31 December 2026; set by id on rows the draft-only seed
 *  upsert can't reach once verified. Values written out here by hand from the
 *  pages, so a wrong seed can't pass by agreeing with itself. Read as text:
 *  no database runs here. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { hardFilter } from "@/lib/engine/filter";
import { hoursOn } from "@/lib/engine/hours";
import { allPlaces } from "@/lib/places/seed";
import { CARP_HOME_2027 } from "@/lib/places/seed/hiroshima";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";

const p = (id: string) => allPlaces.find((x) => x.id === id)!;
const hours = (id: string) => [p(id).opens, p(id).closes, p(id).hoursVary === true];
const left = (id: string, date: string, booked = false) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }),
  { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1],
  { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(booked ? [id] : []), usedPlaceIds: new Set() } as unknown as Parameters<typeof hardFilter>[2])?.term ?? null;
const days = (from: string, to: string) => Array.from({ length: (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1 },
  (_, i) => new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10));

describe("hours only for the part the visit needs (own pages, read 31 December 2026)", () => {
  it("Hiroshima Toshogu: the shrine's gate, 6:10 to 19:00 (hiroshima-toshogu.or.jp/info/gokigan.html)", () => {
    expect(hours("hir-toshogu")).toEqual(["06:10", "19:00", false]);
  });

  it("Nezu Shrine: the Karamon gate round its lacquered halls, 6:00 to 17:00 in its shortest months (nedujinja.or.jp/openclose/, karamonkaiheijikan.pdf)", () => {
    expect(hours("tky-nezu-shrine")).toEqual(["06:00", "17:00", true]);
  });

  it("Nezu Shrine: open 0:00 to 19:00 on 1 January 2027, so a 17:30 visit that day fits", () => {
    expect(p("tky-nezu-shrine").datedHours).toEqual([{ date: "2027-01-01", opens: "00:00", closes: "19:00" }]);
    const on = (date: string) => hoursOn(seedToPlaceInput(p("tky-nezu-shrine")), date);
    expect([on("2027-01-01").opensAt, on("2027-01-01").closesAt]).toEqual(["00:00", "19:00"]);
    expect([on("2027-01-02").opensAt, on("2027-01-02").closesAt]).toEqual(["06:00", "17:00"]);
  });

  it("Zojo-ji and Kato Shrine: a hall's hours, while the visit is the grounds, so no planner hours, the hall's in the tip", () => {
    expect([p("tky-zojoji").opens, p("tky-zojoji").closes]).toEqual([undefined, undefined]);
    expect(p("tky-zojoji").tip).toContain("main hall is open 6:00 to 17:30");
    expect([p("kmm-kato-shrine").opens, p("kmm-kato-shrine").closes]).toEqual([undefined, undefined]);
    expect(p("kmm-kato-shrine").tip).toContain("6:00 to 18:00, varying with the season");
  });

  it("Achi Shrine and Atsuta Jingu stay open ground: their own pages say so (achi.or.jp; atsutajingu.or.jp/jingu/qa/)", () => {
    for (const id of ["krs-achi", "ngy-atsuta"]) expect([p(id).opens, p(id).closes], id).toEqual([undefined, undefined]);
  });
});

describe("Gunkanjima: a booked boat at a set time, not opening hours (gunkanjima-concierge.com)", () => {
  // Booking required: left out unless the traveller holds a booking. A held
  // booking doesn't place it at the boat's time (no field says "leaves at
  // 10:30 or 13:40"): a known gap, so the tip says when the boats go.
  it("has no hours and needs a booking, so it is left out unless the traveller holds one", () => {
    expect([p("ngs-gunkanjima").opens, p("ngs-gunkanjima").closes, p("ngs-gunkanjima").booking]).toEqual([undefined, undefined, "required"]);
    expect([left("ngs-gunkanjima", "2027-04-07"), left("ngs-gunkanjima", "2027-04-07", true)]).toEqual(["booking_required", null]);
  });

  it("names one company's departures in the tip, as one of several", () => {
    for (const t of ["Gunkanjima Concierge", "one of several companies", "10:30", "13:40", "reservation", "museum"]) expect(p("ngs-gunkanjima").tip).toContain(t);
  });
});

// Their own pages (or, with no site, the official tourism page) publish no
// hours for the part a visit needs, only an office's or a prayer desk's.
// They stay as they were, not open ground by our say-so.
it("leaves without hours the places whose own pages publish none", () => {
  const NONE_PUBLISHED = [
    "hir-gokoku-shrine", "tky-kanda-myojin", "hkn-hakone-shrine", "kwg-kitaguchi-sengen", "tkm-kokubunji",
    "fuk-shofukuji", "daz-kaidanin", "daz-sakamoto", "daz-kamado", "kmm-honmyoji", "kgs-terukuni",
    "oky-okayama-shrine", "mty-isaniwa", "mty-ishiteji", "sen-osaki-hachimangu", "mts-godaido",
    "nah-naminoue-shrine", "mtm-yohashira", "uji-ujijinja", "inu-zuisenji", "yuf-unagihime",
  ];
  expect(NONE_PUBLISHED.filter((id) => p(id).opens || p(id).closes)).toEqual([]);
});

describe("the Carp game: open only on its 2027 home games at Mazda Stadium (carp.co.jp/news/20261104_02)", () => {
  it("says in its tip that 2027's start times aren't announced", () => {
    expect(p("hir-carp-game").tip).toContain("start times for 2027 aren't announced yet");
  });

  it("has 72 home games, the first on 30 March and the last on 23 September", () => {
    expect([CARP_HOME_2027.length, CARP_HOME_2027[0], CARP_HOME_2027.at(-1)]).toEqual([72, "2027-03-30", "2027-09-23"]);
    expect(days("2027-01-01", "2027-12-31").filter((d) => !left("hir-carp-game", d, true))).toEqual(CARP_HOME_2027);
  });

  it("is open on home games, league and interleague, and closed on away games, off days and reserve days", () => {
    // [date, open]: written out from the schedule.
    const cases: [string, boolean][] = [
      ["2027-03-26", false], // at Kyocera Dome (Hanshin), the opening series
      ["2027-03-30", true], // DeNA at Mazda
      ["2027-04-05", false], // off
      ["2027-04-09", false], // at Tokyo Dome
      ["2027-04-18", true], // Giants at Mazda
      ["2027-04-27", false], // at Gifu (Chunichi)
      ["2027-06-04", true], // SoftBank, interleague at Mazda
      ["2027-06-08", false], // at Es Con Field
      ["2027-06-22", false], // a common reserve day
      ["2027-07-06", false], // at Toyama (Giants)
      ["2027-07-21", false], // the All-Star game
      ["2027-08-29", true], // Chunichi at Mazda
      ["2027-09-10", false], // a home reserve day
      ["2027-09-23", true], // Hanshin at Mazda, the last home game
      ["2027-10-02", false], // at Tokyo Dome
      ["2027-01-15", false], // winter
    ];
    expect(cases.map(([d]) => [d, left("hir-carp-game", d, true) === null])).toEqual(cases);
  });
});

it("0060 sets the seed's values on those rows and nothing else", () => {
  let code = readFileSync(join(process.cwd(), "supabase/migrations/0060_shrine_hours.sql"), "utf8").replace(/\r\n/g, "\n").replace(/--[^\n]*/g, "");
  const take = (re: RegExp) => { const all = [...code.matchAll(re)]; code = code.replace(re, ""); return all; };
  const set = take(/update places set opens_at = '([\d:]+)', closes_at = '([\d:]+)', hours_vary = (true|false) where id = '([^']+)';/g)
    .map(([, opens, closes, vary, id]) => [id, opens, closes, vary === "true"]);
  const dated = take(/update places set dated_hours = '(\[[^']*\])'::jsonb where id = '([^']+)';/g).map(([, json, id]) => [id, JSON.parse(json)]);
  const booking = take(/update places set booking_req = '(\w+)' where id = '([^']+)';/g).map(([, b, id]) => [id, b]);
  const tips = take(/update places set local_tip = '((?:[^']|'')*)'(?:, sources = array\[([^\]]*)\]::text\[\])? where id = '([^']+)';/g)
    .map(([, tip, sources, id]) => [id, tip.replace(/''/g, "'"), sources ? sources.split(", ").map((x) => x.replace(/^'|'$/g, "")) : null]);
  const carp = take(/update places set closed_dates = array\(select distinct d from unnest\(closed_dates \|\| array\(select g::date from generate_series\('([\d-]+)'::date, '([\d-]+)'::date, '1 day'\) as g where g::date <> all \(array\[([^\]]*)\]::date\[\]\)\)\) as d order by d\)\s+where id = '([^']+)';/g)
    .map(([, from, to, home, id]) => [id, from, to, home.split(",").map((x) => x.trim().replace(/^'|'$/g, ""))] as const);
  expect(code.trim()).toBe("");
  expect(set).toEqual(["hir-toshogu", "tky-nezu-shrine"].map((id) => [id, ...hours(id)]));
  expect(dated).toEqual([["tky-nezu-shrine", p("tky-nezu-shrine").datedHours]]);
  expect(booking).toEqual([["ngs-gunkanjima", p("ngs-gunkanjima").booking]]);
  // The seed upsert never reaches a verified row, so every tip and source this
  // change made is set by id too.
  expect(tips).toEqual([
    ["tky-zojoji", p("tky-zojoji").tip, null],
    ["kmm-kato-shrine", p("kmm-kato-shrine").tip, null],
    ["ngs-gunkanjima", p("ngs-gunkanjima").tip, p("ngs-gunkanjima").sources],
    ["hir-carp-game", p("hir-carp-game").tip, p("hir-carp-game").sources],
  ]);
  expect(carp.map(([id]) => id)).toEqual(["hir-carp-game"]);
  const [, from, to, home] = carp[0];
  expect(home).toEqual(CARP_HOME_2027);
  expect(days(from, to).filter((d) => !home.includes(d))).toEqual(p("hir-carp-game").closedDates);
});

// The schedule is 2027's. The club published 2027's on 4 November 2026, so
// this fails from 1 December of the last year stored, when the next one is
// out; until then 2028's off days would read as open. Like Nijo's palace
// dates (part-closures-seed.test.ts), it stops CI until done.
it("the Carp's home games are extended before they run out", () => {
  const today = new Date().toISOString().slice(0, 10);
  const year = CARP_HOME_2027.at(-1)!.slice(0, 4);
  expect(today < `${year}-12-01`, `hir-carp-game's home games stop at ${year}. The club publishes the next season's schedule in early November (carp.co.jp, news "セントラル･リーグ選手権試合 試合日程発表", with a PDF). Add the Mazda Stadium home dates (the shaded days) as the next year's list in places/seed/hiroshima.ts, the closed dates in the seed, a migration setting them by id, and these tests.`).toBe(true);
});
