/** The busy-season cards on the trip page, and where dismissing one goes. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const TRIP = "11111111-1111-4111-8111-111111111111";
const db = vi.hoisted(() => ({ error: null as { message: string } | null, upsert: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`to ${to}`); } }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    from: (table: string) => table === "trips"
      ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: "t" } }) }) }) }
      : { upsert: async (row: unknown) => { db.upsert(row); return { error: db.error }; } },
  }),
}));

const { BusyCards } = await import("./busy-cards");
const { dismissGap } = await import("./vault/actions");

const note = { key: "busy:obon:2027", title: "Your trip overlaps Obon.", detail: "Book early." };
const cards = (notes: (typeof note)[], day: string | null = null) => renderToStaticMarkup(createElement(BusyCards, { tripId: TRIP, day, notes }));
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ tripId: TRIP, gapKey: note.key, ...fields })) f.set(k, v);
  return f;
};

beforeEach(() => { db.error = null; db.upsert.mockClear(); });

describe("BusyCards", () => {
  it("shows the note, dismissed by its key and back to the same day", () => {
    const html = cards([note], "2027-08-10");
    expect(html).toContain(note.title);
    expect(html).toContain(note.detail);
    expect(html).toContain('name="gapKey" value="busy:obon:2027"');
    expect(html).toContain('name="from" value="trip"');
    expect(html).toContain('name="day" value="2027-08-10"');
  });
  it("renders nothing for no notes", () => {
    expect(cards([])).toBe("");
  });
});

describe("dismissGap", () => {
  it("goes back to Bookings from Bookings", async () => {
    await expect(dismissGap(form({}))).rejects.toThrow(`to /trips/${TRIP}/vault`);
    expect(db.upsert).toHaveBeenCalledWith({ trip_id: TRIP, gap_key: note.key, note: null });
  });
  it("goes back to the trip page from there, on the same day", async () => {
    await expect(dismissGap(form({ from: "trip" }))).rejects.toThrow(new Error(`to /trips/${TRIP}`));
    await expect(dismissGap(form({ from: "trip", day: "2027-08-10" }))).rejects.toThrow(new Error(`to /trips/${TRIP}?day=2027-08-10`));
  });
  it("says what went wrong on the page it came from", async () => {
    db.error = { message: "boom" };
    await expect(dismissGap(form({ from: "trip", day: "2027-08-10" }))).rejects.toThrow(/^to \/trips\/[^/]+\?error=/);
    await expect(dismissGap(form({}))).rejects.toThrow(/\/vault\?error=/);
  });
  it("never sends anyone to an address from the form", async () => {
    await expect(dismissGap(form({ from: "trip", day: "//evil.example" }))).rejects.toThrow(new Error(`to /trips/${TRIP}`));
    await expect(dismissGap(form({ from: "https://evil.example" }))).rejects.toThrow(`to /trips/${TRIP}/vault`);
  });
});
