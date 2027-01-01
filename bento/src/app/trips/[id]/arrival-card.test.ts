/** The arrival checklist on the trip page, and saving its ticks. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const TRIP = "11111111-1111-4111-8111-111111111111";
const db = vi.hoisted(() => ({ error: null as { message: string } | null, upsert: vi.fn(), remove: vi.fn(), trip: true, from: "" }));
const revalidated = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: async () => new Headers(db.from ? { referer: db.from } : {}) }));
vi.mock("next/cache", () => ({ revalidatePath: revalidated }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`to ${to}`); } }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    from: (table: string) => table === "trips"
      ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: db.trip ? { id: "t" } : null }) }) }) }
      : {
          upsert: async (row: unknown) => { db.upsert(row); return { error: db.error }; },
          delete: () => ({ eq: (_a: string, trip: string) => ({ eq: async (_b: string, key: string) => { db.remove(trip, key); return { error: db.error }; } }) }),
        },
  }),
}));

const { ArrivalCard } = await import("./arrival-card");
const { tickArrival } = await import("./vault/actions");
const { arrivalList } = await import("@/lib/trips/arrival");

const list = (dismissed: string[] = []) =>
  arrivalList({ start: "2027-04-10", end: "2027-04-20", today: "2027-03-20", firstCity: "Kyoto", dismissed: new Set(dismissed) })!;
const card = (dismissed: string[] = [], day: string | null = null) => renderToStaticMarkup(createElement(ArrivalCard, { tripId: TRIP, day, list: list(dismissed) }));
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ tripId: TRIP, step: "ic", done: "1", ...fields })) f.set(k, v);
  return f;
};

beforeEach(() => { db.error = null; db.trip = true; db.from = ""; db.upsert.mockClear(); db.remove.mockClear(); revalidated.mockClear(); });

describe("ArrivalCard", () => {
  it("lists every step as a checkbox, ticked or not, saving the opposite", () => {
    const html = card(["arrival:ic"]);
    expect(html.match(/role="checkbox"/g)).toHaveLength(8);
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(html).toMatch(/name="step" value="ic"\/><input type="hidden" name="done" value="0"/);
    expect(html).toMatch(/name="step" value="cash"\/><input type="hidden" name="done" value="1"/);
  });
  it("says how many are done, in the line shown while it is closed", () => {
    const summary = card(["arrival:ic"]).match(/<summary[\s\S]*?<\/summary>/)![0];
    expect(summary).toContain("1 of 8 done");
  });
  it("starts closed, so the day plan stays near the top, and says what is next", () => {
    const html = card(["arrival:visa"]);
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(html.match(/<summary[\s\S]*?<\/summary>/)![0]).toContain("Next: Fill in your arrival forms online");
  });
  it("says all done, and nothing next, once everything is ticked", () => {
    const html = card(["visa", "forms", "medicine", "data", "ic", "cash", "hotel", "passport"].map((s) => `arrival:${s}`));
    const summary = html.match(/<summary[\s\S]*?<\/summary>/)![0];
    expect(summary).toContain("All done");
    expect(summary).not.toContain("Next:");
  });
  it("can be hidden, back to the same day", () => {
    const html = card([], "2027-04-12");
    expect(html).toContain('name="gapKey" value="arrival:hidden"');
    expect(html).toContain('name="from" value="trip"');
    expect(html).toContain('name="day" value="2027-04-12"');
  });
  it("sends the day on show with each tick, to come back to it", () => {
    expect(card([], "2027-04-12").match(/name="done" value="[01]"\/><input type="hidden" name="day" value="2027-04-12"/g)).toHaveLength(8);
    expect(card()).not.toContain('name="day"');
  });
  it("renders nothing while hidden", () => {
    expect(card(["arrival:hidden"])).toBe("");
  });
  it("links each step to its tips page, each link with a name of its own", () => {
    const links = [...card().matchAll(/<a [^>]*href="(\/guides\/[^"]+)"[^>]*>/g)];
    expect(links).toHaveLength(8);
    expect(new Set(links.map((m) => m[0].match(/aria-label="([^"]+)"/)![1])).size).toBe(8);
  });
});

describe("tickArrival", () => {
  it("saves a tick and takes it back, staying on the page", async () => {
    await tickArrival(form({}));
    expect(db.upsert).toHaveBeenCalledWith({ trip_id: TRIP, gap_key: "arrival:ic", note: null });
    expect(revalidated).toHaveBeenCalledWith(`/trips/${TRIP}`);
    await tickArrival(form({ done: "0" }));
    expect(db.remove).toHaveBeenCalledWith(TRIP, "arrival:ic");
  });
  it("refuses a step that isn't on the list, and writes nothing", async () => {
    await expect(tickArrival(form({ step: "hidden" }))).rejects.toThrow(/^to \/trips\//);
    await expect(tickArrival(form({ step: "busy:obon:2027" }))).rejects.toThrow(/^to \/trips\//);
    expect(db.upsert).not.toHaveBeenCalled();
  });
  it("won't write to someone else's trip", async () => {
    db.trip = false;
    await expect(tickArrival(form({}))).rejects.toThrow("to /trips");
    expect(db.upsert).not.toHaveBeenCalled();
  });
  it("says what went wrong on the trip page", async () => {
    db.error = { message: "boom" };
    await expect(tickArrival(form({}))).rejects.toThrow(new RegExp(`^to /trips/${TRIP}\\?error=`));
    await expect(tickArrival(form({ done: "0" }))).rejects.toThrow(new RegExp(`^to /trips/${TRIP}\\?error=`));
  });
});

describe("tickArrival after a failure", () => {
  it("takes away the last failure's words once a tick saves, and stays on the day", async () => {
    db.from = `https://bento.example/trips/${TRIP}?day=2027-04-12&error=No`;
    await expect(tickArrival(form({}))).rejects.toThrow(new RegExp(`^to /trips/${TRIP}\\?day=2027-04-12$`));
    await expect(tickArrival(form({ done: "0" }))).rejects.toThrow(new RegExp(`^to /trips/${TRIP}\\?day=2027-04-12$`));
    expect(revalidated).toHaveBeenCalledWith(`/trips/${TRIP}`);
  });
  it("stays on the day on show when a tick fails", async () => {
    db.error = { message: "boom" };
    await expect(tickArrival(form({ day: "2027-04-12" }))).rejects.toThrow(new RegExp(`^to /trips/${TRIP}\\?day=2027-04-12&error=`));
    await expect(tickArrival(form({ day: "2027-04-12", done: "0" }))).rejects.toThrow(new RegExp(`^to /trips/${TRIP}\\?day=2027-04-12&error=`));
  });
  it("ignores a day that isn't a date, and still says what went wrong", async () => {
    db.error = { message: "boom" };
    await expect(tickArrival(form({ day: "x&error=No" }))).rejects.toThrow(new RegExp(`^to /trips/${TRIP}\\?error=(?!No$)`));
  });
  it("keeps the failure's words when the tick fails again", async () => {
    db.from = `https://bento.example/trips/${TRIP}?error=No`;
    db.error = { message: "boom" };
    await expect(tickArrival(form({}))).rejects.toThrow(new RegExp(`^to /trips/${TRIP}\\?error=(?!No$)`));
  });
});
