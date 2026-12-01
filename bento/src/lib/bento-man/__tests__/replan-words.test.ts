/** What replan_day hands Bento Man to say (30 Nov 2026: nearly every reply
 *  that claimed a proposal was done said a stop "has been removed"). */
import { expect, it } from "vitest";
import { runTool, type ToolContext } from "../tools";
import { MemoryStore } from "../store.memory";

it("replan_day says what the proposal would drop, not what was removed, and that the day is as it was", async () => {
  const item = (placeId: string, name: string, sortOrder: number, startMin: number) => ({ placeId, name, sortOrder, startMin, durationMin: 60, locked: false, reason: "", reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null });
  const store = new MemoryStore({
    trip: { startDate: "2026-11-20", endDate: "2026-11-29" },
    cities: [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 5 }, { cityId: "hiroshima-city", nights: 2 }],
    days: [{ date: "2026-11-23", cityId: "kyoto-city", items: [item("kyt-kiyomizu", "Kiyomizu-dera", 0, 420), item("kyt-nishiki-market", "Nishiki Market", 1, 600)] }],
  });
  const ctx: ToolContext = { store, today: "2026-09-15", proposal: null };
  const r = JSON.parse((await runTool("replan_day", { date: "2026-11-23", ops: [{ op: "remove", place_id: "kyt-nishiki-market" }] }, ctx)).result);
  expect(r.day.would_drop).toContain("Nishiki Market");
  expect(r.day).not.toHaveProperty("removed");
  expect(r.note).toMatch(/not applied/);
  expect(r.note).toMatch(/saved day is still as it was/);
});
