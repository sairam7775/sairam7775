/** The luggage cards' trains: anything unread gives null, never an empty
 *  map, which would say the trains are unknown on every move. */
import { describe, expect, it, vi } from "vitest";
import { MemoryStore } from "@/lib/bento-man/store.memory";
import { loadTravelDays } from "./load-luggage";

const trip = (startDate: string | null = "2026-11-22", endDate: string | null = "2026-11-29") =>
  new MemoryStore({ trip: { startDate, endDate }, cities: [{ cityId: "kyoto-city", nights: 5 }, { cityId: "hiroshima-city", nights: 2 }] });

describe("loadTravelDays", () => {
  it("gives each travel day's trains", async () => {
    const days = await loadTravelDays(trip());
    expect([...days!.keys()]).toEqual(["2026-11-27"]);
    expect(days!.get("2026-11-27")![0].rides?.length).toBeGreaterThan(0);
  });

  it.each(["state", "cities", "graph"] as const)("gives null when the %s read fails", async (read) => {
    const store = trip();
    vi.spyOn(store, read).mockRejectedValue(new Error("down"));
    expect(await loadTravelDays(store)).toBeNull();
  });

  it.each([["no dates", null, null], ["no start", null, "2026-11-29"], ["no end", "2026-11-22", null]])("gives null for a trip with %s", async (_, start, end) => {
    expect(await loadTravelDays(trip(start, end))).toBeNull();
  });
});
