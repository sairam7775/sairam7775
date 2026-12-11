/** 0042: Hakone's ship hours and the Hikari to Kyoto. The seed upsert
 *  reaches draft places only, so every value is checked here against the
 *  seeds: the two can't drift. Read as text: no database runs. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { allPlaces } from "@/lib/places/seed";
import { edges, stations } from "@/lib/transit/seed";

const code = readFileSync(join(process.cwd(), "supabase/migrations/0042_hakone_data.sql"), "utf8").replace(/--[^\n]*/g, "");
const flat = code.replace(/\s+/g, " ");
const text = (s: string) => `'${s.replace(/'/g, "''")}'`;

it("sets the Lake Ashi ships' hours, tip and sources as the seed has them", () => {
  const p = allPlaces.find((x) => x.id === "hkn-lake-ashi-cruise")!;
  expect(flat).toContain(
    `update places set opens_at = '${p.opens}', closes_at = '${p.closes}', hours_vary = ${p.hoursVary}, ` +
      `local_tip = ${text(p.tip)}, sources = array[${p.sources.map(text).join(", ")}]::text[] where id = '${p.id}';`,
  );
});

it("adds the Odawara–Kyoto Hikari both ways as the seed has it, only once both stations exist", () => {
  const hikari = edges.filter((e) => e.line === "Tokaido Shinkansen · Hikari");
  expect(hikari.map((e) => `${e.from}>${e.to}`).sort()).toEqual(["kyoto>odawara", "odawara>kyoto"]);
  for (const e of hikari)
    expect(flat).toContain(`${text(e.line)}, '${e.mode}', '${e.operator}', ${e.km}, ${e.minutes}, ${e.fareJpy}, ${e.stops}, ${text(e.note!)}`);
  expect(flat).toContain("(values ('odawara', 'kyoto'), ('kyoto', 'odawara'))");
  expect(flat).toMatch(/where exists \(select 1 from stations where id = 'odawara'\) and exists \(select 1 from stations where id = 'kyoto'\) on conflict/);
});

it("lists the Hikari at Odawara as the seed does", () => {
  const s = stations.find((x) => x.id === "odawara")!;
  expect(flat).toContain(`update stations set lines = array[${s.lines.map(text).join(", ")}]::text[] where id = 'odawara';`);
});
