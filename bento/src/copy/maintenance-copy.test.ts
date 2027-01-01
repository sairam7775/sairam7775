/** The maintenance words promise nothing the site can't keep: there are no
 *  backups, and a switch may be on because data is at risk. */
import { describe, expect, it } from "vitest";
import { copy } from ".";
import { maintenance } from "./maintenance";

const lines = Object.entries(maintenance).map(([k, v]) => [k, typeof v === "function" ? (v as (s: string) => string)("x") : v] as const);

describe("the maintenance words", () => {
  it("are the copy's own", () => {
    expect(copy.maintenance).toBe(maintenance);
  });
  for (const [key, text] of lines) {
    it(`${key} makes no promise about saved data`, () => {
      expect(text).not.toMatch(/\bkept\b|\bkeep\b|\bsafe\b|nothing (you saved )?is lost|nothing .* lost|\bintact\b/i);
    });
  }
  it("says nothing about sharing while read-only (a new link is a write)", () => {
    expect(maintenance.readonlyStrip).not.toMatch(/shar/i);
  });
  it("tells the chat apart while down: no plan to read then", () => {
    expect(maintenance.chatPausedDown).not.toMatch(/plan/i);
  });
});
