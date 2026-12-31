/** What Bento Man is handed about how often a ride runs, in the eval
 *  scenarios' own setups: the planned day's `arrive` line carries the
 *  sentence for the hour, worked out from the stop before it. */
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { MemoryStore } from "../store.memory";
import { runTool } from "../tools";
import { SCENARIOS } from "../evals/scenarios";

const setupOf = (id: string) => SCENARIOS.find((s) => s.id === id)!.setup;
const replan = async (id: string) => {
  const r = await runTool("replan_day", { date: "2027-01-17", ops: [{ op: "avoid_category", category: "museum" }] }, { store: new MemoryStore(setupOf(id)), today: "2026-09-15", proposal: null });
  expect(r.isError ?? false, r.result).toBe(false);
  const day = JSON.parse(r.result).day;
  return Object.assign(day.stops as { name: string; time: string; arrive?: string }[], { warnings: day.warnings as string[] });
};

describe("replan_day's arrive line, at the ride's hour", () => {
  it("keeps the ropeway's usual figure up Mount Moiwa after 19:00, with the daytime caveat (days-late-ride-daytime-caveat)", async () => {
    const moiwa = (await replan("days-late-ride-daytime-caveat")).find((s) => s.name === "Mount Moiwa viewpoint")!;
    expect(moiwa.time).toBe("20:30–21:30");
    expect(moiwa.arrive).toContain("each usually about every 15 minutes");
    expect(moiwa.arrive).toContain(`¥2,100 return. A free shuttle bus runs from Ropeway-iriguchi usually about every 15 minutes. Stops in high wind. ${copy.plan.transit.oftenDaytime("Mount Moiwa Ropeway and Mini Cable Car", true)}, walk 1 min`);
  });

  it("says the Senkoji ropeway's own hours when it is ridden after them (days-ride-outside-own-hours)", async () => {
    const stops = await replan("days-ride-outside-own-hours");
    const late = stops.find((s) => s.arrive?.includes(copy.plan.transit.oftenOutsideHours("Senkoji ropeway", "from 9:00 to 17:15", "19:15")))!;
    expect(late.name).toBe("Senkoji Park observation deck (PEAK)");
    expect(late.arrive).toContain("usually about every 15 minutes from 9:00 to 17:15");
    // And it is a problem with the day, in the result's warnings.
    expect(stops.warnings).toContain(copy.plan.warnings.rideOutsideHours(late.name, "Senkoji ropeway", "from 9:00 to 17:15", "19:15"));
    // The same ropeway ridden by day says nothing more.
    const byDay = stops.filter((s) => s.arrive?.includes("Senkoji ropeway") && s !== late);
    expect(byDay.length).toBeGreaterThan(0);
    for (const s of byDay) expect(s.arrive).not.toMatch(/runs from 9:00 to 17:15, so not|daytime pattern/);
  });
});
