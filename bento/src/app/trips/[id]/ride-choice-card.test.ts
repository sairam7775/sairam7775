/** The two ways on the travel card, and what the page says after a pick. */
import type { TimedRide } from "@/lib/engine/timed-rides";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import type { RideChoice } from "@/lib/engine/route";
import { onwardNote, rideNotes } from "@/lib/trips/ride-choice";
import { showsEstimate } from "@/lib/trips/travel-days";

vi.mock("./ride-actions", () => ({ chooseRide: vi.fn(), retimeForRide: vi.fn() }));
const { RideChoiceForm, RideRetimeForm } = await import("./ride-choice-card");

const t = copy.trip.travelDay.choice;
type Ride = Extract<RideChoice, { kind: "ride" }>;
const choice = (picked: Ride["picked"]): RideChoice => ({
  kind: "ride",
  picked,
  fastest: { minutes: 136, fareJpy: 10680, fareKind: "exact" },
  cheaper: { minutes: 177, fareJpy: 6983, fareKind: "estimate" },
});
const html = (picked: Ride["picked"], saved = false) => renderToStaticMarkup(createElement(RideChoiceForm, {
  saved, tripId: "t1", date: "2026-11-22", fromName: "Tokyo", toName: "Matsumoto", leg: { fromCityId: "tokyo-city", toCityId: "matsumoto", choice: choice(picked) },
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

  it("can take the focus, so the confirmation is read out on the page it lands on", () => {
    expect(html("cheaper", true)).toMatch(/<p[^>]*role="status"[^>]*tabindex="-1"|<p[^>]*tabindex="-1"[^>]*role="status"/);
  });

  it("confirms a pick on the journey it was made for, and calls neither way the fastest there is", () => {
    // The status is on the page before a pick, or a screen reader may miss it.
    expect(html("cheaper")).toMatch(/role="status"[^>]*><\/p>/);
    expect(html("cheaper", true)).toMatch(new RegExp(`role="status"[^>]*>${t.done.replace(/'/g, "&#x27;")}`));
    expect(html("fastest")).toContain(">Faster<");
    expect(html("fastest")).not.toMatch(/fastest</i);
  });
});

describe("RideRetimeForm", () => {
  it("names the start it would give, and sends the day it was worked out from", () => {
    const page = renderToStaticMarkup(createElement(RideRetimeForm, { tripId: "t1", date: "2026-11-22", seen: "abc", startMin: 753 }));
    expect(page).toContain(t.retime("12:35"));
    for (const [name, value] of [["tripId", "t1"], ["date", "2026-11-22"], ["seen", "abc"], ["start", "753"]])
      expect(page).toContain(`type="hidden" name="${name}" value="${value}"`);
  });
});

describe("rideNotes", () => {
  const move = { fromCityId: "kyoto-city", minutes: 153, trainMin: 93 };
  const items = [{ name: "Himeji Castle", startMin: 660 }, { name: "Koko-en", startMin: 780 }];
  const plan = { startMin: 753, changes: true, pastMidnight: false, late: [] as { name: string; pinned: number; reached: number; lunch: boolean }[], rows: [] };
  const notes = (o: Partial<Parameters<typeof rideNotes>[0]>) => rideNotes({ note: undefined, slower: false, items, move, usualStart: 540, plan, ...o });

  it("says which stop the cheaper way can't make, on every visit, and offers to re-time", () => {
    expect(notes({ slower: true })).toEqual({ lines: [t.tooEarly("Himeji Castle", "11:00", "11:35", "09:00")], retime: true });
    expect(notes({ slower: true, items: [items[1]] })).toEqual({ lines: [], retime: false });
    expect(notes({})).toEqual({ lines: [], retime: false });
  });

  it("warns about a stop even a few minutes before the arrival, and not about one at it", () => {
    expect(notes({ slower: true, items: [{ name: "Koko-en", startMin: 692 }] })).toMatchObject({ lines: [t.tooEarly("Koko-en", "11:32", "11:35", "09:00")], retime: true });
    expect(notes({ slower: true, items: [{ name: "Koko-en", startMin: 693 }] }).lines).toEqual([]);
  });

  it("never shows an arrival at or before the stop it is too late for", () => {
    expect(notes({ slower: true, move: { ...move, minutes: 152 }, items: [{ name: "Koko-en", startMin: 691 }] }).lines).toEqual([t.tooEarly("Koko-en", "11:31", "11:32", "09:00")]);
  });

  it("nor a pin reached at or before its own time", () => {
    const late = [{ name: "Koko-en", pinned: 751, reached: 752, lunch: false }];
    expect(notes({ slower: true, items: [{ name: "Koko-en", startMin: 751 }], plan: { ...plan, late } }).lines).toEqual([t.pinLate("Koko-en", "12:31", "12:32", false)]);
  });

  it("doesn't say a day is timed for the train when it isn't, and offers it again", () => {
    expect(notes({ note: "ride-retimed" })).toEqual({ lines: [], retime: true });
    expect(notes({ note: "ride-retimed", plan: { ...plan, changes: false } }).lines).toEqual([t.nowStarts("12:35")]);
  });

  it("says lunch is what re-timing would put first, where lunch is what makes a pin late", () => {
    expect(t.pinLate("X", "12:00", "12:35", true)).toContain("Re-timing this day would put an hour for lunch first");
    expect(t.pinLate("X", "12:00", "12:35", false)).not.toContain("lunch");
  });

  it("offers to re-time after a pick that would move the start, either way", () => {
    expect(notes({ note: "ride-changed" })).toEqual({ lines: [], retime: true });
    expect(notes({ note: "ride-changed", items: [{ name: "Koko-en", startMin: 753 }] }).retime).toBe(false);
  });

  it("offers nothing that would change nothing, or that couldn't be worked out", () => {
    expect(notes({ slower: true, plan: { ...plan, changes: false } }).retime).toBe(false);
    expect(notes({ slower: true, plan: null })).toMatchObject({ lines: [expect.any(String)], retime: false });
  });

  it("names a later pin the day can't make, before and after it is re-timed, and never a stop twice", () => {
    const late = [{ name: "Koko-en", pinned: 780, reached: 823, lunch: true }];
    const line = t.pinLate("Koko-en", "13:00", "13:45", true);
    expect(notes({ slower: true, plan: { ...plan, late } }).lines).toEqual([expect.stringContaining("Himeji Castle"), line]);
    expect(notes({ slower: true, items: [items[1]], plan: { ...plan, changes: false, late } })).toEqual({ lines: [line], retime: false });
    expect(notes({ slower: true, plan: { ...plan, late: [{ name: "Himeji Castle", pinned: 660, reached: 753, lunch: true }] } }).lines).toHaveLength(1);
    expect(notes({ plan: { ...plan, late } }).lines).toEqual([]);
  });

  it("says when a re-timed day starts, and nothing without a move", () => {
    expect(notes({ note: "ride-retimed", items: [items[1]], plan: null }).lines).toEqual([t.nowStarts("13:00")]);
    expect(notes({ slower: true, note: "ride-changed", move: null })).toEqual({ lines: [], retime: false });
  });

  it("says a way that arrives after midnight takes the day, and never offers times past it", () => {
    const night = { ...move, minutes: 900 };
    expect(notes({ slower: true, move: night })).toEqual({ lines: [t.afterMidnight("09:00", true)], retime: false });
    // 23:59, which reads as 24:00 to five minutes.
    expect(notes({ slower: true, move: { ...move, minutes: 899 } }).lines).toEqual([t.afterMidnight("09:00", true)]);
    // Nothing planned: no stops to speak of.
    expect(notes({ slower: true, move: night, items: [], plan: null }).lines).toEqual([t.afterMidnight("09:00", false)]);
    expect(t.afterMidnight("09:00", false)).not.toContain("stops");
    expect(notes({ slower: true, plan: { ...plan, pastMidnight: true } }).retime).toBe(false);
    expect(notes({ note: "ride-changed", plan: { ...plan, pastMidnight: true } }).retime).toBe(false);
  });
});

const ride = (o: Partial<TimedRide> = {}): TimedRide => ({ fromName: "Kansai Airport", toName: "Miyako Airport", readyMin: 180, leaves: [460], everyRide: true, ...o });
const w = copy.plan.warnings;

describe("rideNotes, with a flight or a boat that can't be taken at any hour", () => {
  const notes = (timed: TimedRide[] | undefined, minutes = 375) => rideNotes({ note: undefined, slower: false, items: [], move: { fromCityId: "osaka-city", trainMin: minutes - 60, minutes, ...(timed ? { timed } : {}) }, usualStart: 540, plan: null }).lines;
  it("says it has gone, though there is nothing to choose", () => {
    expect(notes([ride()])).toEqual([w.missedRide("Kansai Airport", "Miyako Airport", "07:40", "09:00", null)]);
  });
  it("offers no time to set out when no start catches the boat after the flight", () => {
    // The flight lands too late for the boat's 30 minutes of boarding.
    const boat = ride({ fromName: "Tomari Port", toName: "Tokashiki Port", readyMin: 500, boardMin: 30, leaves: [540, 960] });
    expect(notes([ride({ leaves: [690] }), boat], 600)).toEqual([w.missedRideAllDay("Kansai Airport", "Miyako Airport", "11:30", "09:00")]);
  });
  it("says to set out early for one that can be caught so", () => {
    expect(notes([ride({ leaves: [690] })])).toEqual([w.setOutEarly("08:30", "Kansai Airport", "Miyako Airport", "11:30", w.earlyForLast, true)]);
  });
  it("says a stop is before they can arrive, when a wait puts the arrival late", () => {
    const lines = (startMin: number) => rideNotes({ note: undefined, slower: false, items: [{ name: "Beach", startMin }], move: { fromCityId: "osaka-city", trainMin: 315, minutes: 375, timed: [ride({ leaves: [1200] })] }, usualStart: 540, plan: null }).lines;
    // Away at 20:00, in at 23:15.
    expect(lines(14 * 60)).toContain(w.beforeArrival("14:00", "23:15"));
    expect(lines(23 * 60 + 15).join(" ")).not.toContain("before you could arrive");
  });
  it("says when the only way arrives after midnight", () => {
    expect(notes(undefined, 1011)).toEqual([w.arrivesAfterMidnight("09:00")]);
    expect(notes(undefined, 800)).toEqual([]);
  });
});

describe("onwardNote", () => {
  // A day kept in Tokyo, then on to Sapporo without flying: an hour for the
  // move and 7 h 45. Flying is 3 h 39 quicker.
  const move = { fromCityId: "tokyo-city", minutes: 525, trainMin: 465, beforeMin: 0 };
  const items = [{ name: "Senso-ji", startMin: 600, durationMin: 60 }, { name: "Ueno Park", startMin: 1020, durationMin: 60 }];
  const note = (o: Partial<Parameters<typeof onwardNote>[0]> = {}) => onwardNote({ fasterBy: 219, items, move, usualStart: 540, ...o });
  it("says when the ride on, after the day's last stop, arrives after midnight, and that the faster way doesn't", () => {
    expect(note()).toBe(t.onwardAfterMidnight("Ueno Park", "18:00", true));
    expect(t.onwardAfterMidnight("Ueno Park", "18:00", true)).toContain("take the faster way");
  });
  it("never sends them to a faster way that is after midnight too, or to one when this is it", () => {
    const late = [{ ...items[1], startMin: 1140 }];
    expect(note({ items: late, fasterBy: 60 })).toBe(t.onwardAfterMidnight("Ueno Park", "20:00", false));
    expect(note({ items: late, fasterBy: null })).toBe(t.onwardAfterMidnight("Ueno Park", "20:00", false));
    expect(t.onwardAfterMidnight("Ueno Park", "20:00", false)).not.toContain("faster");
  });
  it("says nothing for an arrival the same day, with no move, for a day trip, or on a guessed train", () => {
    expect(note({ items: items.slice(0, 1) })).toBeNull();
    expect(note({ items: [] })).toBeNull();
    expect(note({ move: null })).toBeNull();
    expect(note({ move: { ...move, dayTrip: true } })).toBeNull();
    expect(note({ move: { ...move, guessed: true } })).toBeNull();
  });
  it("counts only the ride on, where the day has a ride there too", () => {
    expect(note({ move: { ...move, beforeMin: 170 } })).toBeNull();
    expect(note({ move: { ...move, minutes: 545, beforeMin: 170 } })).toBe(t.onwardAfterMidnight("Ueno Park", "18:00", true));
  });
  it("counts from the usual start on a day with nothing planned", () => {
    const long = { ...move, minutes: 900 };
    expect(note({ items: [], move: long })).toBe(t.onwardEmptyAfterMidnight("09:00", true));
    expect(note({ items: [], move: { ...move, minutes: 895 } })).toBeNull();
    // The only way, or both after midnight: no faster way to take.
    for (const o of [{ fasterBy: null }, { fasterBy: 60, move: { ...long, minutes: 1011 } }]) expect(note({ items: [], move: long, ...o })).toBe(t.onwardEmptyAfterMidnight("09:00", false));
    expect(t.onwardEmptyAfterMidnight("09:00", false)).not.toContain("faster");
  });
  it("follows a flight on after the day's stops: gone, waited for, or caught by leaving early", () => {
    const on = (o: Partial<TimedRide>) => ({ ...move, minutes: 325, timedAfter: [ride(o)] });
    // The last stop ends at 18:00; ready to board at 21:00.
    expect(note({ fasterBy: null, move: on({ leaves: [1185] }) })).toBe(w.missedRide("Kansai Airport", "Miyako Airport", "19:45", "18:00", "16:45"));
    // A boat after the flight that no start catches: no time to leave by.
    const never = { ...move, minutes: 325, timedAfter: [ride({ leaves: [1185] }), ride({ fromName: "Quay", toName: "Island", readyMin: 400, leaves: [1200] })] };
    expect(note({ fasterBy: null, move: never })).toBe(w.missedRideAllDay("Kansai Airport", "Miyako Airport", "19:45", "18:00"));
    // Such a move takes no time from the day, and the card still says it.
    expect(note({ fasterBy: null, move: { ...never, minutes: 0 } })).toBe(w.missedRideAllDay("Kansai Airport", "Miyako Airport", "19:45", "18:00"));
    expect(note({ fasterBy: null, move: on({ leaves: [1290] }) })).toBeNull();
    expect(note({ fasterBy: null, move: on({ leaves: [1410] }) })).toBe(t.onwardAfterMidnight("Ueno Park", "18:00", false));
    expect(note({ fasterBy: null, items: [], move: on({ leaves: [690] }) })).toBe(w.setOutEarly("08:30", "Kansai Airport", "Miyako Airport", "11:30", w.earlyForLast, false));
  });
  it("leaves it to the ride there when that one arrives after midnight itself", () => {
    expect(note({ items: [], move: { ...move, minutes: 935 + 60, beforeMin: 935 } })).toBeNull();
  });
  it("counts from getting there on such a day with a ride there first", () => {
    // In Himeji at 13:50, then 10 h 47 to Sapporo by train.
    const day = { ...move, minutes: 290 + 647, beforeMin: 290 };
    expect(note({ items: [], move: day, fasterBy: 300 })).toBe(t.onwardEmptyAfterMidnight("13:50", true));
  });
});

describe("the choice of flying", () => {
  const f = t.flight;
  const ground = { minutes: 465, fareJpy: 30120, fareKind: "estimate" as const };
  const flight = { minutes: 246, fareJpy: 13766, fareKind: "estimate" as const };
  const page = (c: Partial<Extract<RideChoice, { kind: "flight" }>> = {}) => renderToStaticMarkup(createElement(RideChoiceForm, {
    tripId: "t1", date: "2026-11-22", fromName: "Tokyo", toName: "Sapporo", leg: { fromCityId: "tokyo-city", toCityId: "sapporo", choice: { kind: "flight", picked: "flight", flight, ground, ...c } },
  }));

  it("shows both ways, names the choice, and says which is faster and which cheaper", () => {
    const p = page();
    expect(button(p, "flight")).toContain("4h 6m · ~¥13,766");
    expect(button(p, "flight")).toContain('aria-pressed="true"');
    expect(button(p, "ground")).toContain("7h 45m · ~¥30,120");
    expect(p).toContain(f.label);
    expect(p).toContain(`${f.faster(true, "3h 40m")} ${f.cheaper(true, "¥16,400")} ${f.airport}`);
    expect(button(page({ picked: "ground" }), "ground")).toContain('aria-pressed="true"');
  });

  it("names each by its own way, where one is faster and the other cheaper", () => {
    expect(page({ ground: { ...ground, fareJpy: 9000 } })).toContain(`${f.faster(true, "3h 40m")} ${f.cheaper(false, "¥4,800")}`);
    expect(page({ ground: { ...ground, minutes: 216 } })).toContain(`${f.faster(false, "30m")} ${f.cheaper(true, "¥16,400")}`);
  });

  it("states no saving without both fares, and no difference on a tie", () => {
    const p = page({ ground: { ...ground, fareJpy: null } });
    expect(button(p, "ground")).toContain(f.noFare("7h 45m"));
    expect(p).not.toContain("saves about");
    const tie = page({ ground: { ...flight } });
    expect(tie).not.toContain("faster");
    expect(tie).not.toContain("saves about");
  });
});

describe("showsEstimate", () => {
  it("explains the ~ on the way not picked too", () => {
    const flight = { minutes: 246, fareJpy: 13766, fareKind: "estimate" as const };
    const ground = { minutes: 465, fareJpy: 30120, fareKind: "exact" as const };
    expect(showsEstimate([{ ...ground, choice: { kind: "flight", picked: "ground", flight, ground } }])).toBe(true);
    expect(showsEstimate([ground])).toBe(false);
    expect(showsEstimate([{ ...ground, choice: { kind: "flight", picked: "ground", flight: { ...flight, fareJpy: null }, ground } }])).toBe(false);
  });
});
