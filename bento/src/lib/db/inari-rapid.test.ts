/** 0063: the JR Nara Line's rapid trains stop at Inari since 14 March 2026.
 *  The loaded rows are set by id and equal to the seeds. Read as text: no
 *  database runs here. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { allPlaces } from "@/lib/places/seed";
import { edges } from "@/lib/transit/seed";

const code = readFileSync(join(process.cwd(), "supabase/migrations/0063_inari_rapid.sql"), "utf8").replace(/\r\n/g, "\n").replace(/--[^\n]*/g, "");
const tip = allPlaces.find((p) => p.id === "kyt-fushimi-inari")!.tip;
const notes = edges
  .filter((e) => [e.from, e.to].sort().join() === "inari,tofukuji" && e.line === "JR Nara Line · Local")
  .map((e) => e.note);

it("nothing says the Rapid passes Inari", () => {
  const said = [...allPlaces.map((p) => p.tip ?? ""), ...edges.map((e) => e.note ?? "")];
  expect(said.filter((s) => /Rapid does not stop at Inari/.test(s))).toEqual([]);
});

it("the migration sets the seeds' words on those rows and nothing else", () => {
  expect(notes).toHaveLength(2);
  expect(new Set(notes).size).toBe(1);
  expect(code.replace(/\s+/g, " ").trim()).toBe(
    `update places set local_tip = '${tip}' where id = 'kyt-fushimi-inari'; ` +
    `update station_edges set note = '${notes[0]}' where line = 'JR Nara Line · Local' ` +
    "and (from_station, to_station) in (('tofukuji', 'inari'), ('inari', 'tofukuji'));");
});
