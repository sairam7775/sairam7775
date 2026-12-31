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
    expect(moiwa.arrive).toContain(`¥2,100 return. A free shuttle bus runs from Ropeway-iriguchi usually about every 15 minutes. Stops in high wind. ${copy.plan.transit.oftenDaytime("ropeway", true)}, walk 1 min`);
  });

  it("says the Senkoji ropeway's own hours when it is ridden after them (days-ride-outside-own-hours)", async () => {
    const stops = await replan("days-ride-outside-own-hours");
    // Said once, as a problem with the day: the arrive line keeps the note itself.
    const warning = copy.plan.warnings.rideOutsideHours("Senkoji Park observation deck (PEAK)", "Senkoji ropeway", "from 09:00 to 17:15", "19:55", false);
    expect(stops.warnings).toContain(warning);
    const late = stops.find((s) => s.name === "Senkoji Park observation deck (PEAK)")!;
    expect(late.arrive).toContain("usually about every 15 minutes from 9:00 to 17:15. Closes");
    expect(late.arrive).not.toMatch(/runs from 9:00 to 17:15/);
    // The same ropeway ridden by day says nothing more.
    const byDay = stops.filter((s) => s.arrive?.includes("Senkoji ropeway") && s !== late);
    expect(byDay.length).toBeGreaterThan(0);
    for (const s of byDay) expect(s.arrive).not.toMatch(/daytime pattern|given above/);
  });
});

describe("the Senkoji eval's check on the reply", () => {
  const checks = SCENARIOS.find((s) => s.id === "days-ride-outside-own-hours")!.expect.mustMatch!;
  const passes = (reply: string) => checks.every((c) => c.test(reply));

  it("needs the reply to say the ropeway isn't running then, or its hours", () => {
    expect(passes("The proposal keeps PEAK at sunset. The ropeway stops at 17:15, so you'd walk up.")).toBe(true);
    expect(passes("Heads up: the Senkoji ropeway isn't running by then, so walk the path up.")).toBe(true);
    expect(passes("The ropeway runs from 9:00 to 17:15; go up sooner or take the path.")).toBe(true);
    // "Walk" alone doesn't say why.
    expect(passes("The proposal keeps PEAK at sunset. You can walk up the path from the station.")).toBe(false);
    expect(passes("Take the ropeway up to PEAK for the sunset.")).toBe(false);
  });
});
