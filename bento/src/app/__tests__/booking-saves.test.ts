/** A booking is "saved" only when the database says a row was written, and
 *  a cost Bento can't read is refused, not dropped. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

const mocks = vi.hoisted(() => ({ revalidatePath: vi.fn(), createClient: vi.fn(), days: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/bento-man/store.supabase", () => ({ SupabaseStore: class { state() { return {}; } } }));
vi.mock("@/lib/bento-man/trip-view", () => ({ buildTripView: () => ({ dayList: [["2027-05-12", {}]] }) }));

import { restoreGap, saveBooking } from "../trips/[id]/vault/actions";
import { planBooking, unplanBooking } from "../trips/[id]/booking-actions";

const TRIP = "b7f9b26a-582f-4d0d-8273-8a1978669588";
const BOOKING = "0d0cbb0e-6a3c-4f0e-9d0b-0a3a0f7b7a11";
const e = copy.vault.errors;

interface Answer { data?: unknown; error?: { message: string; code?: string } | null }
let writes: { op: "insert" | "update"; row: Record<string, unknown>; where: Record<string, unknown> }[];

/** A database whose bookings table answers a read and a write as told. */
function database(answers: { read?: Answer; write?: Answer; user?: null; trip?: Answer }) {
  writes = [];
  const chain = (answer: Answer) => {
    const settled = { data: null, error: null, ...answer };
    const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve(settled).then(ok) };
    for (const k of ["eq", "select", "maybeSingle"]) q[k] = () => q;
    return q;
  };
  // As PostgREST answers a write: rows only when they are asked for.
  const written = (op: "insert" | "update", row: Record<string, unknown>) => {
    const write = { op, row, where: {} as Record<string, unknown> };
    writes.push(write);
    let asked = false;
    const q: Record<string, unknown> = {
      eq: (column: string, value: unknown) => { write.where[column] = value; return q; },
      select: () => { asked = true; return q; },
      then: (ok: (v: unknown) => unknown) => {
        const answer = { data: [{ id: BOOKING }], error: null, ...answers.write };
        return Promise.resolve(asked ? answer : { ...answer, data: null }).then(ok);
      },
    };
    return q;
  };
  mocks.createClient.mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: answers.user === null ? null : { id: "u1" } } }) },
    from: (table: string) => table === "trips" ? { select: () => chain(answers.trip ?? { data: { id: TRIP } }) } : {
      delete: () => chain(answers.write ?? {}),
      select: () => chain(answers.read ?? { data: { planned_on: null } }),
      insert: (row: Record<string, unknown>) => written("insert", row),
      update: (row: Record<string, unknown>) => written("update", row),
    },
  });
}
const form = (over: Record<string, string> = {}) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ tripId: TRIP, type: "activity", title: "Skytree", startsAt: "2027-05-12", ...over })) fd.set(k, v);
  return fd;
};

beforeEach(() => vi.clearAllMocks());

describe("saveBooking", () => {
  it("saves a cost written with thousands commas", async () => {
    database({});
    // Lands on the form's block, where the confirmation and the way back are.
    await expect(saveBooking(null, form({ costAmount: "12,500", costCurrency: "jpy" }))).rejects.toThrow(/saved=1.*#add-booking$/);
    expect(writes[0].row).toMatchObject({ cost_amount: 12500, cost_jpy: 12500, cost_currency: "JPY" });
  });

  it("refuses a cost it can't read, and writes nothing", async () => {
    database({});
    expect(await saveBooking(null, form({ costAmount: "12.500" }))).toEqual({ error: e.badCost });
    expect(writes).toEqual([]);
  });

  it("leaves a blank cost empty", async () => {
    database({});
    await expect(saveBooking(null, form({ costAmount: "" }))).rejects.toThrow("saved=1");
    expect(writes[0].row).toMatchObject({ cost_amount: null, cost_jpy: null });
  });

  it("answers a refusal in place, so what was typed stays on screen", async () => {
    database({});
    expect(await saveBooking(null, form({ title: "" }))).toEqual({ error: e.noTitle });
    expect(await saveBooking(null, form({ endsAt: "2027-05-01" }))).toEqual({ error: e.endsBeforeStarts });
    database({ write: { error: { message: "no" } } });
    expect(await saveBooking(null, form())).toEqual({ error: expect.stringContaining(e.doingSave) });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("changes only that booking, in that trip", async () => {
    database({});
    await expect(saveBooking(null, form({ id: BOOKING }))).rejects.toThrow("saved=1");
    expect(writes).toMatchObject([{ op: "update", where: { id: BOOKING, trip_id: TRIP } }]);
  });

  it("claims neither when the database didn't answer in time: it may have saved", async () => {
    database({ write: { data: null, error: { message: "AbortError: Supabase request timed out after 15000 ms" } } });
    expect(await saveBooking(null, form())).toEqual({ error: e.saveUnknown });
  });

  it("says a booking deleted elsewhere is gone, never that it was saved", async () => {
    database({ write: { data: [] } });
    expect(await saveBooking(null, form({ id: BOOKING }))).toEqual({ error: e.gone });
  });

  it("writes nothing when it can't read which day the booking is on", async () => {
    database({ read: { data: null, error: { message: "timeout" } } });
    expect(await saveBooking(null, form({ id: BOOKING }))).toEqual({ error: expect.stringContaining(e.doingSave) });
    expect(writes).toEqual([]);
  });

  it("keeps what was typed when signed out, or when the trip can't be read", async () => {
    database({ user: null });
    expect(await saveBooking(null, form())).toEqual({ error: copy.bookings.signedOut });
    database({ trip: { error: { message: "timeout" } } });
    expect(await saveBooking(null, form())).toEqual({ error: expect.stringContaining(e.doingSave) });
    expect(writes).toEqual([]);
  });

  it("never links a bed or a flight to an attraction", async () => {
    for (const type of ["accommodation", "flight"]) {
      database({});
      await expect(saveBooking(null, form({ type, placeId: "tky-skytree" }))).rejects.toThrow("saved=1");
      expect(writes[0].row.place_id).toBeNull();
    }
    // A sightseeing train is a ride and the ticket.
    for (const type of ["activity", "transport"]) {
      database({});
      await expect(saveBooking(null, form({ type, placeId: "tky-skytree" }))).rejects.toThrow("saved=1");
      expect(writes[0].row.place_id).toBe("tky-skytree");
    }
  });
});

describe("bringing a gap back", () => {
  it("says so when it failed", async () => {
    const fd = new FormData();
    fd.set("tripId", TRIP);
    fd.set("gapKey", "bed:x");
    database({});
    await expect(restoreGap(fd)).rejects.toThrow(/vault$/);
    database({ write: { error: { message: "no" } } });
    await expect(restoreGap(fd)).rejects.toThrow("vault?error=");
  });
});

describe("putting a booking in a day, and taking it out", () => {
  const read = { data: { id: BOOKING, title: "Skytree", starts_at: "2027-05-12T00:00:00Z", ends_at: null } };
  it("works when the booking is there", async () => {
    database({ read });
    expect(await planBooking({ tripId: TRIP, bookingId: BOOKING, date: "2027-05-12" })).toEqual({});
    expect(await unplanBooking({ tripId: TRIP, bookingId: BOOKING })).toEqual({});
    for (const w of writes) expect(w.where).toEqual({ id: BOOKING, trip_id: TRIP });
  });
  it("says so when it was deleted meanwhile", async () => {
    database({ read, write: { data: [] } });
    expect(await planBooking({ tripId: TRIP, bookingId: BOOKING, date: "2027-05-12" })).toEqual({ error: copy.bookings.gone });
    expect(await unplanBooking({ tripId: TRIP, bookingId: BOOKING })).toEqual({ error: copy.bookings.gone });
  });
});
