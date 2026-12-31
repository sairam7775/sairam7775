/** 0060: hours for shrines and temples, and the Gunkanjima boats, that were
 *  stored with none, each from its own site, read 31 December 2026; set by
 *  id on rows the draft-only seed upsert can't reach once verified. Hours
 *  written out here by hand from the pages, so a wrong seed can't pass by
 *  agreeing with itself. Read as text: no database runs here. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allPlaces } from "@/lib/places/seed";

const p = (id: string) => allPlaces.find((x) => x.id === id)!;
const hours = (id: string) => [p(id).opens, p(id).closes, p(id).hoursVary === true];

describe("hours from each place's own page (read 31 December 2026)", () => {
  it("Hiroshima Toshogu: its gate, 6:10 to 19:00 (hiroshima-toshogu.or.jp/info/gokigan.html)", () => {
    expect(hours("hir-toshogu")).toEqual(["06:10", "19:00", false]);
  });

  it("Nezu Shrine: its Karamon gate, 6:00 to 17:00 in its shortest months, November to January (nedujinja.or.jp/openclose/)", () => {
    expect(hours("tky-nezu-shrine")).toEqual(["06:00", "17:00", true]);
  });

  it("Zojo-ji: its main hall, 6:00 to 17:30 (zojoji.or.jp/faq/); no hours are published for the grounds", () => {
    expect(hours("tky-zojoji")).toEqual(["06:00", "17:30", false]);
  });

  it("Kato Shrine: its hall's gate, 6:00 to 18:00, changing with the season (kato-jinja.or.jp/visit/)", () => {
    expect(hours("kmm-kato-shrine")).toEqual(["06:00", "18:00", true]);
  });

  it("Gunkanjima: Gunkanjima Concierge's day, check-in from 9:00 to the afternoon boat back at 16:30 (gunkanjima-concierge.com)", () => {
    expect(hours("ngs-gunkanjima")).toEqual(["09:00", "16:30", false]);
  });

  it("Achi Shrine stays open ground: 'visiting possible all day' (achi.or.jp)", () => {
    expect([p("krs-achi").opens, p("krs-achi").closes]).toEqual([undefined, undefined]);
  });
});

// Their own pages (or, with no site, the official tourism page) publish no
// hours for the part a visit needs, only an office's or a prayer desk's.
// They stay as they were, not open ground by our say-so: give one hours only
// from its own page.
it("leaves without hours the places whose own pages publish none", () => {
  const NONE_PUBLISHED = [
    "hir-gokoku-shrine", "tky-kanda-myojin", "hkn-hakone-shrine", "kwg-kitaguchi-sengen", "tkm-kokubunji",
    "fuk-shofukuji", "daz-kaidanin", "daz-sakamoto", "daz-kamado", "kmm-honmyoji", "kgs-terukuni",
    "oky-okayama-shrine", "mty-isaniwa", "mty-ishiteji", "sen-osaki-hachimangu", "mts-godaido",
    "nah-naminoue-shrine", "mtm-yohashira", "uji-ujijinja", "inu-zuisenji", "ngy-atsuta", "yuf-unagihime",
  ];
  expect(NONE_PUBLISHED.filter((id) => p(id).opens || p(id).closes)).toEqual([]);
});

it("0060 sets the seed's hours on those rows and nothing else", () => {
  let code = readFileSync(join(process.cwd(), "supabase/migrations/0060_shrine_hours.sql"), "utf8").replace(/\r\n/g, "\n").replace(/--[^\n]*/g, "");
  const HOURS = /update places set opens_at = '([\d:]+)', closes_at = '([\d:]+)', hours_vary = (true|false) where id = '([^']+)';/g;
  const set = [...code.matchAll(HOURS)].map(([, opens, closes, vary, id]) => [id, opens, closes, vary === "true"]);
  code = code.replace(HOURS, "");
  expect(code.trim()).toBe("");
  const ids = ["hir-toshogu", "tky-nezu-shrine", "tky-zojoji", "kmm-kato-shrine", "ngs-gunkanjima"];
  expect(set).toEqual(ids.map((id) => [id, ...hours(id)]));
});

// carp.co.jp had no 2027 season schedule on 31 December 2026 (only its spring
// open games): a game is dated, so it gets no made-up daily hours. This fails
// from 1 March 2027 until its home games are added, as closed dates on the
// days without one (seed and a migration).
it("the Carp game gets its 2027 home games before the season", () => {
  const today = new Date().toISOString().slice(0, 10);
  const dated = (p("hir-carp-game").closedDates ?? []).some((d) => d.startsWith("2027-"));
  expect(dated || today < "2027-03-01", "hir-carp-game: add the 2027 home games from carp.co.jp's schedule").toBe(true);
});
