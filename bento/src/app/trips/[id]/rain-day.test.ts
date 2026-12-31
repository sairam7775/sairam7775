/** A day planned for rain (0059) shows a small mark in the day box with a
 *  way to clear it, and clearing goes through the traveller's own session
 *  (RLS), checked with Zod. No database: a fake client. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

const mocks = vi.hoisted(() => ({ updates: [] as unknown[][], user: { id: "u1" } as { id: string } | null }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: mocks.user } }) },
    from: (table: string) => ({
      update: (row: unknown) => {
        const call: unknown[] = [table, row];
        mocks.updates.push(call);
        const q = { eq: (c: string, v: unknown) => (call.push([c, v]), q), then: (ok: (r: unknown) => void) => ok({ error: null }) };
        return q;
      },
    }),
  }),
}));
vi.mock("./booking-actions", () => ({ planBooking: vi.fn(), unplanBooking: vi.fn() }));

const { clearRainDay } = await import("./day-actions");
const { DayBox } = await import("./day-box");

const t = copy.day.rain;
const TRIP = "11111111-1111-4111-8111-111111111111";
const stop = (placeId: string, name: string, startMin: number, shelter?: "indoor" | "partly" | "outdoor") =>
  ({ placeId, name, startMin, durationMin: 60, locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null, ...(shelter ? { shelter } : {}) });
const box = (underCover: boolean) =>
  renderToStaticMarkup(createElement(DayBox, {
    tripId: TRIP, date: "2027-03-15", cityId: "kyoto-city", cityName: "Kyoto", tier: copy.coverage.deep,
    // A museum, and a garden the traveller added by hand.
    items: [stop("kyt-sanjusangendo", "Sanjusangen-do", 540, "indoor"), stop("kyt-okochi-sanso", "Okochi Sanso Villa", 660, "outdoor"), stop("kyt-kiyomizu", "Kiyomizu-dera", 780, "partly")],
    seen: "s", budgetMin: 480, fillPct: 13, activeMin: 60, overBy: 0, overFromIndex: null, lunch: null, editable: true, underCover, bookings: [], tripDays: ["2027-03-15"],
  }));
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

beforeEach(() => { mocks.updates = []; mocks.user = { id: "u1" }; });

describe("the rain mark in the day box", () => {
  it("shows on a day planned for rain, with Clear named for what it clears", () => {
    const html = box(true);
    expect(html).toContain(t.mark.replace(/'/g, "&#x27;"));
    expect(html).toMatch(new RegExp(`<button[^>]*aria-label="${t.clearLabel}"[^>]*>${t.clear}</button>`));
  });

  it("says only what is true: re-plans keep it, places added by hand aren't checked", () => {
    expect(t.mark).toMatch(/Re-plans keep it under cover/);
    expect(t.mark).toMatch(/places you add yourself aren't checked/);
    expect(t.mark).not.toMatch(/Later changes keep/);
  });

  it("cues the stops in the open on a marked day, and nothing on a day without the mark", () => {
    // Each stop's part of the page runs to the next stop's name.
    const order = ["Sanjusangen-do", "Okochi Sanso Villa", "Kiyomizu-dera"];
    const row = (html: string, name: string) => {
      const from = html.indexOf(`>${name}<`);
      const next = order[order.indexOf(name) + 1];
      return html.slice(from, next ? html.indexOf(`>${next}<`) : undefined);
    };
    const marked = box(true);
    expect(row(marked, "Okochi Sanso Villa")).toContain(`>${copy.proposal.shelter.outdoor}<`);
    expect(row(marked, "Kiyomizu-dera")).toContain(`>${copy.proposal.shelter.partly}<`);
    // Under cover needs no word: the mark says it.
    expect(row(marked, "Sanjusangen-do")).not.toContain(copy.proposal.shelter.outdoor);
    expect(row(marked, "Sanjusangen-do")).not.toContain(`>${copy.proposal.shelter.indoor}<`);
    const plain = box(false);
    for (const w of Object.values(copy.proposal.shelter)) expect(plain).not.toContain(`>${w}<`);
  });

  it("is absent on any other day", () => {
    const html = box(false);
    expect(html).not.toContain(t.mark.replace(/'/g, "&#x27;"));
    expect(html).not.toContain(`>${t.clear}</button>`);
  });

  it("claims no weather", () => {
    for (const w of Object.values(t)) expect(w).not.toMatch(/forecast|will rain|going to rain|expected/i);
  });
});

describe("clearRainDay", () => {
  it("clears the day's mark through the traveller's session and goes back to the day", async () => {
    await expect(clearRainDay(form({ tripId: TRIP, date: "2027-03-15" }))).rejects.toThrow(`redirect:/trips/${TRIP}?day=2027-03-15`);
    expect(mocks.updates).toEqual([["itinerary_days", { under_cover: false }, ["trip_id", TRIP], ["date", "2027-03-15"]]]);
  });

  it("refuses a bad trip id or date, and a visitor who isn't signed in, writing nothing", async () => {
    await expect(clearRainDay(form({ tripId: "nope", date: "2027-03-15" }))).rejects.toThrow("redirect:/trips");
    await expect(clearRainDay(form({ tripId: TRIP, date: "15 March" }))).rejects.toThrow("redirect:/trips");
    mocks.user = null;
    await expect(clearRainDay(form({ tripId: TRIP, date: "2027-03-15" }))).rejects.toThrow("redirect:/sign-in");
    expect(mocks.updates).toEqual([]);
  });
});
