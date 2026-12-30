/** 0051: place facts from the travel news check of 30 December 2026, set by
 *  id on the loaded rows and equal to the seeds. Read as text: no database
 *  runs here. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { copy } from "@/copy";
import { allPlaces } from "@/lib/places/seed";

const p = (id: string) => allPlaces.find((x) => x.id === id)!;

it("the seeds have what the places' own pages say", () => {
  expect(p("hir-castle").tip).toMatch(/^The keep, .*is closed/);
  expect(p("hir-castle").tip).not.toMatch(/good view/);
  expect(["hmj-castle", "osk-osaka-castle", "kyt-ginkakuji", "hir-castle"].map((id) => p(id).cost)).toEqual([2500, 1200, 1000, 0]);
  expect(p("kyt-ginkakuji").closes).toBe("16:30");
  expect(p("nra-kofukuji").tip).toContain("until March 2034");
});

it("the migration sets the seeds' values on those rows and nothing else", () => {
  let code = readFileSync(join(process.cwd(), "supabase/migrations/0051_travel_news_fixes.sql"), "utf8").replace(/\r\n/g, "\n").replace(/--[^\n]*/g, "");
  const take = (re: RegExp) => { const all = [...code.matchAll(re)]; code = code.replace(re, ""); return all; };
  const tips = take(/update places set local_tip = '((?:[^']|'')*)' where id = '([^']+)';/g).map(([, v, id]) => [id, v.replace(/''/g, "'")]);
  const costs = take(/update places set cost_jpy = (\d+) where id = '([^']+)';/g).map(([, v, id]) => [id, Number(v)]);
  const closes = take(/update places set closes_at = '([\d:]+)' where id = '([^']+)';/g).map(([, v, id]) => [id, v]);
  const sources = take(/update places set sources = array\['([^']*)'\]::text\[\] where id = '([^']+)';/g).map(([, v, id]) => [id, [v]]);
  expect(code.trim()).toBe("");

  expect(tips).toEqual(["hir-castle", "nra-kofukuji"].map((id) => [id, p(id).tip]));
  expect(costs).toEqual(["hmj-castle", "osk-osaka-castle", "kyt-ginkakuji"].map((id) => [id, p(id).cost]));
  expect(closes).toEqual([["kyt-ginkakuji", p("kyt-ginkakuji").closes]]);
  expect(sources).toEqual([["hir-castle", p("hir-castle").sources]]);
});

it("the home page names every city Bento plans days in", () => {
  expect(Object.values(copy.home.coverage.cities).map((c) => c.name).sort()).toEqual(
    ["Himeji", "Hiroshima", "Kamakura", "Kyoto", "Miyajima", "Nara", "Osaka", "Tokyo", "Yokohama"]);
  expect(copy.home.coverage.title).toContain("Nine cities");
});
