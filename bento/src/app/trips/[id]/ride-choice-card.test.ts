/** The two ways on the travel card, and what the page says after a pick. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import type { RideChoice } from "@/lib/engine/route";
import { rideNotes } from "@/lib/trips/ride-choice";

vi.mock("./ride-actions", () => ({ chooseRide: vi.fn() }));
const { RideChoiceForm } = await import("./ride-choice-card");

const t = copy.trip.travelDay.choice;
const choice = (picked: RideChoice["picked"]): RideChoice => ({
  picked,
  fastest: { minutes: 136, fareJpy: 10680, fareKind: "exact" },
  cheaper: { minutes: 177, fareJpy: 6983, fareKind: "estimate" },
});
const html = (picked: RideChoice["picked"]) => renderToStaticMarkup(createElement(RideChoiceForm, {
  tripId: "t1", date: "2026-11-22", fromName: "Tokyo", toName: "Matsumoto", leg: { fromCityId: "tokyo-city", toCityId: "matsumoto", choice: choice(picked) },
}));
const button = (page: string, way: string) => page.match(/<button[^>]*>.*?<\/button>/g)!.find((b) => b.includes(`value="${way}"`))!;

describe("RideChoiceForm", () => {
  it("shows both ways with their time and fare, the fastest first, the picked one pressed", () => {
    const page = html("fastest");
    expect(page.indexOf('value="fastest"')).toBeLessThan(page.indexOf('value="cheaper"'));
    expect(button(page, "fastest")).toContain('aria-pressed="true"');
    expect(button(page, "cheaper")).toContain('aria-pressed="false"');
    expect(button(page, "fastest")).toContain("2h 16m · ¥10,680");
    expect(button(page, "cheaper")).toContain("2h 57m · ~¥6,983");
    expect(button(html("cheaper"), "cheaper")).toContain('aria-pressed="true"');
  });

  it("says the difference in round figures, per adult, and names the journey for a screen reader", () => {
    const page = html("fastest");
    expect(page).toContain(t.difference("¥3,700", "40m"));
    expect(page).toContain(`aria-label="${t.group("Tokyo", "Matsumoto")}"`);
  });

  it("sends the journey and its day", () => {
    const page = html("fastest");
    for (const [name, value] of [["tripId", "t1"], ["date", "2026-11-22"], ["from", "tokyo-city"], ["to", "matsumoto"]])
      expect(page).toContain(`type="hidden" name="${name}" value="${value}"`);
  });
});

describe("rideNotes", () => {
  const move = { fromCityId: "kyoto-city", minutes: 153, trainMin: 93 };
  const items = [{ name: "Himeji Castle", startMin: 660, locked: true }, { name: "Koko-en", startMin: 780, locked: false }];
  const notes = (o: Partial<Parameters<typeof rideNotes>[0]>) => rideNotes({ note: undefined, picked: "fastest", items, move, usualStart: 540, ...o });

  it("says when the day now starts, or that it didn't move", () => {
    expect(notes({ note: "ride-moved", items: [items[1]] })).toEqual([t.nowStarts("13:00")]);
    expect(notes({ note: "ride-changed" })).toEqual([t.done]);
  });

  it("says which stop the cheaper way can't make, on every visit", () => {
    expect(notes({ picked: "cheaper" })).toEqual([t.tooEarly("Himeji Castle", "11:00", "11:35", "09:00")]);
    expect(notes({ picked: "cheaper", items: [items[1]] })).toEqual([]);
    expect(notes({ picked: "fastest" })).toEqual([]);
  });

  it("says nothing for a note it doesn't know, or without a move", () => {
    expect(notes({ note: "start-lifted" })).toEqual([]);
    expect(notes({ picked: "cheaper", move: null })).toEqual([]);
  });
});
