/** 0032: closures that come every year. The migration adds the column, keeps
 *  places_public read-only while adding it there, and sets the closures on
 *  rows the draft-only seed upsert can't reach (verified ones), with the same
 *  values as the seeds. Read as text: no database runs here. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { allPlaces } from "@/lib/places/seed";

const dir = join(process.cwd(), "supabase/migrations");
const read = (f: string) => readFileSync(join(dir, f), "utf8").replace(/\r\n/g, "\n");
const sql = read("0032_yearly_closures.sql");
const code = sql.replace(/--[^\n]*/g, "");
const flat = code.replace(/\s+/g, " ");

it("adds closed_yearly as a non-null text array with a format check", () => {
  expect(flat).toContain("alter table places add column closed_yearly text[] not null default '{}'");
  expect(flat).toMatch(/constraint places_closed_yearly_format check/);
  // Per element: an element holding a comma can't pass as two.
  expect(flat).toContain("cardinality(regexp_split_to_array(array_to_string(closed_yearly, ','), ',')) = cardinality(closed_yearly)");
});

it("adds closed_yearly to places_public after every column 0026 had, and locks the view again", () => {
  const view = (s: string) => s.slice(s.indexOf("create or replace view places_public"), s.indexOf("from places p;"));
  const before = view(read("0026_hours_vary.sql").replace(/--[^\n]*/g, "")).replace(/\s+/g, " ").trim();
  const after = view(code).replace(/\s+/g, " ").trim();
  expect(after).toBe(`${before}, p.closed_yearly`);
  expect(flat).toContain("revoke insert, update, delete, truncate, references, trigger on public.places_public from anon, authenticated;");
});

it("sets the closures of every place seeded before it by id, verified rows included, with the seed's values", () => {
  const updates = [...code.matchAll(/update places set closed_yearly = array\[([^\]]*)\]::text\[\] where id = '([^']+)';/g)]
    .map(([, list, id]) => [id, list.split(",").map((s) => s.trim().replace(/^'|'$/g, ""))] as const);
  // Added after 0032, as new drafts, so the seed upsert brings its closures.
  const LATER = new Set(["kwg-music-forest", "kzw-nomura", "kzw-suzuki-museum", "kzw-myoryuji", "koy-reihokan", "koy-tokugawa", "koy-nyonindo", "tkm-jinya", "tkm-hida-no-sato", "kob-herb-gardens", "kob-hakutsuru", "kob-earthquake-museum", "kob-arima", "fuk-art-museum", "fuk-machiya", "daz-kyushu-museum", "ngs-atomic-bomb-museum", "ngs-26-martyrs", "kmm-castle", "kmm-city-hall-view", "kmm-kumamon-square", "kgs-reimeikan", "oky-castle", "oky-hayashibara", "oky-orient", "oky-prefectural-museum", "krs-ohashi", "krs-mingeikan", "krs-toy-museum", "krs-monogatari", "krs-boat", "bep-umitamago", "yuf-tsukanoma",
    "nao-chichu", "nao-benesse-house", "nao-lee-ufan", "nao-art-house", "nao-ando", "nao-new-museum", "nao-bath", "tak-tamamo", "tak-kagawa-museum", "mty-dogo-honkan", "mty-asuka-no-yu", "onm-museum", "onm-jodoji", "sen-zuihoden", "sen-city-museum", "sen-mediatheque", "sen-miyagi-museum", "hrz-gikeido", "hrz-heritage-center", "hrz-guidance-center", "aom-sannai-maruyama", "aom-warasse", "aom-hakkoda-maru", "aom-aspam", "aom-bay-bridge", "aom-a-factory", "hkd-bugyosho", "hkd-old-public-hall", "hkd-orthodox-church", "hkd-british-consulate", "hkd-tropical-botanical-garden", "hkd-trappistine", "kak-iwahashi", "kak-odano", "kak-kabazaiku", "kak-kawarada", "mtm-castle", "mtm-kaichi", "mtm-art-museum", "mtm-city-museum", "mtm-timepiece", "kns-mandara-yu", "kns-yanagi-yu", "kns-jizo-yu", "uji-genji-museum", "uji-taihoan", "hik-museum", "hik-umoregi", "hik-kaikoku", "inu-castle", "inu-urakuen", "inu-museum", "inu-karakuri", "inu-donden", "spr-clock-tower", "spr-akarenga", "spr-mount-moiwa", "spr-beer-museum", "otr-canal-museum", "toy-volcano-museum", "ash-city-museum", "nah-makishi-market", "nah-museum", "ish-yaeyama-museum", "ish-public-market", "ngn-okaidan", "ngn-sanmon", "ngn-kyozo", "ngn-art-museum",
    "ash-otokoyama", "bie-shikisai", "fur-cheese-factory", "ngy-castle", "ngy-tokugawaen", "ngy-scmaglev", "ngy-zoo", "ise-chokokan", "yud-takai-kozan", "yud-ganshoin", "tym-glass-museum", "tym-art-museum", "tym-castle", "tym-ikedaya", "tym-baba-house",
    "nri-nakamura", "nri-kamidonya", "nri-kiso-shikkikan",
    "kwe-kitain", "kwe-honmaru-goten", "kwe-city-museum", "kwe-matsuri-kaikan",
    "tat-mikurigaike", "tat-snow-corridor", "tat-daikanbo", "tat-kurobedaira", "tat-kurobe-dam",
    "izu-tokaikan",
    // Set by id in 0043 instead, and in 0049, 0050 and 0053.
    "hmj-literature-museum", "tky-western-art-museum", "hmj-castle", "hmj-kokoen", "hmj-city-art-museum", "hkn-gora-park", "nko-tamozawa", "kwg-panoramic-ropeway", "kmi-kappa-bridge", "kmi-dakesawa", "kmi-myojin-pond", "kmi-taisho-pond"]);
  const seeded = allPlaces.filter((p) => p.closedYearly?.length && !LATER.has(p.id)).map((p) => [p.id, p.closedYearly!] as const);
  expect(new Map(updates)).toEqual(new Map(seeded));
  expect(seeded.length).toBeGreaterThan(0);
  // By id alone: a status filter would skip exactly the rows that need it.
  expect(code).not.toMatch(/update places set closed_yearly[^;]*verification_status/);
});
