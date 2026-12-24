import { describe, expect, it } from "vitest";
import { buildGraph } from "@/lib/transit/graph";
import { stations, edges } from "@/lib/transit/seed/kansai-sanyo";
import { travelFromGraph } from "../travel";
import { retimeDay } from "../retime";
import { kyoto } from "../__fixtures__/kyoto";
import { copy } from "@/copy";

const places = new Map(kyoto.map((p) => [p.id, p]));
const travel = travelFromGraph(buildGraph(stations, edges));

describe("retimeDay", () => {
  it("runs the clock through the traveller's order with real legs and a lunch", () => {
    const d = retimeDay({ date: "2026-11-24",
      items: [
        { placeId: "kyt-fushimi-inari", durationMin: 90, locked: false, startMin: null },
        { placeId: "kyt-tofukuji", durationMin: 60, locked: false, startMin: null },
        { placeId: "kyt-sanjusangendo", durationMin: 50, locked: false, startMin: null },
        { placeId: "kyt-kiyomizu", durationMin: 90, locked: false, startMin: null },
      ],
      places, travel, pace: "standard", dayStartMin: 7 * 60,
    });
    expect(d.items[0].startMin).toBe(420);
    expect(d.items[1].arriveBy?.lines.join(" ")).toMatch(/JR Nara Line/);
    expect(d.items[1].startMin).toBeGreaterThan(d.items[0].endMin);
    expect(d.meals).toHaveLength(1);
    expect(d.meals[0].startMin).toBeGreaterThanOrEqual(11 * 60 + 30);
    expect(d.overBy).toBe(0);
    expect(d.items.every((i) => !i.over)).toBe(true);
  });

  it("honours a pinned time, waits for opening, and flags a day that no longer fits", () => {
    const d = retimeDay({ date: "2026-11-24",
      items: [
        { placeId: "kyt-sanjusangendo", durationMin: 50, locked: true, startMin: 10 * 60 },
        { placeId: "kyt-kiyomizu", durationMin: 120, locked: false, startMin: null },
        { placeId: "kyt-tofukuji", durationMin: 90, locked: false, startMin: null },
        { placeId: "kyt-fushimi-inari", durationMin: 180, locked: false, startMin: null },
        { placeId: "kyt-arashiyama-bamboo", durationMin: 150, locked: false, startMin: null },
      ],
      places, travel, pace: "relaxed", dayStartMin: 9 * 60,
    });
    expect(d.items[0].startMin).toBe(600);
    expect(d.overBy).toBeGreaterThan(0);
    expect(d.items[d.items.length - 1].over).toBe(true);
    expect(d.warnings.some((w) => /over a 6-hour day/.test(w))).toBe(true);
  });

  it("says when a pin cannot be reached in time", () => {
    const d = retimeDay({ date: "2026-11-24",
      items: [
        { placeId: "kyt-kiyomizu", durationMin: 90, locked: false, startMin: null },
        { placeId: "kyt-fushimi-inari", durationMin: 60, locked: true, startMin: 7 * 60 + 30 },
      ],
      places, travel, pace: "standard", dayStartMin: 7 * 60,
    });
    expect(d.warnings.some((w) => /pinned at 07:30/.test(w))).toBe(true);
    expect(d.items[1].startMin).toBeGreaterThan(7 * 60 + 30);
  });
});

describe("retimeDay, per-stop facts", () => {
  it("says when the day reaches each stop, how long it waits and whether it runs past closing", () => {
    const d = retimeDay({ date: "2026-11-24",
      items: [
        { placeId: "kyt-kiyomizu", durationMin: 90, locked: false, startMin: null },
        { placeId: "kyt-fushimi-inari", durationMin: 60, locked: true, startMin: 7 * 60 + 30 },
        { placeId: "kyt-nishiki-market", durationMin: 60, locked: false, startMin: null },
      ],
      places, travel, pace: "standard", dayStartMin: 7 * 60,
    });
    expect(d.items[0]).toMatchObject({ reachedMin: 420, waitMin: 0, pinShortMin: 0, pastClosing: false });
    // Pinned for 07:30, reached after 08:30: short by the difference.
    expect(d.items[1].pinShortMin).toBe(d.items[1].reachedMin - (7 * 60 + 30));
    expect(d.items[1].pinShortMin).toBeGreaterThan(0);
    // Nishiki opens at 10:00: the day waits for it.
    expect(d.items[2].waitMin).toBe(d.items[2].startMin - d.items[2].reachedMin);
  });

  it("marks a stop that runs past closing", () => {
    const d = retimeDay({ date: "2026-11-24",
      items: [{ placeId: "kyt-tofukuji", durationMin: 60, locked: false, startMin: null }],
      places, travel, pace: "standard", dayStartMin: 16 * 60,
    });
    expect(d.items[0].pastClosing).toBe(true);
  });
});

describe("retimeDay, a stop Bento doesn't know", () => {
  it("guesses the legs to and from it, says so, and counts them in the day", () => {
    const d = retimeDay({ date: "2026-11-24",
      items: [
        { placeId: "kyt-sanjusangendo", durationMin: 50, locked: false, startMin: null },
        { placeId: "custom:ramen", durationMin: 60, locked: false, startMin: null, unchecked: true },
        { placeId: "kyt-kiyomizu", durationMin: 90, locked: false, startMin: null },
      ],
      places, travel, pace: "standard", dayStartMin: 9 * 60,
    });
    for (const i of [1, 2]) {
      expect(d.items[i].arriveBy).toMatchObject({ mode: "estimate", minutes: 45, detail: copy.plan.warnings.uncheckedLeg(45) });
    }
    // Not the train from Sanjusangen-do straight to Kiyomizu-dera.
    expect(d.items[2].startMin).toBeGreaterThanOrEqual(d.items[1].endMin + 45);
    expect(d.activeMin).toBe(50 + 45 + 60 + 45 + 90);
  });
});
