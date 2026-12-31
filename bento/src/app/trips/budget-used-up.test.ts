/** With this month's AI budget used up, per traveller or for everyone,
 *  everything that needs no model keeps working. The budget can only refuse
 *  a call to the spend guard (`reserveSpend`), so:
 *
 *  1. No surface below reaches the spend guard, a model client or the chat
 *     loop, however deep its imports go: neither cap can refuse it.
 *  2. Opening a saved trip, starting one (Plan a Japan trip, a ready-made
 *     trip, a blank trip), the day's edits, "Add a place" and "Re-plan this
 *     day" run for real with the spend guard refusing every hold, a model
 *     client that throws and no network, and still work. */
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryStore } from "@/lib/bento-man/store.memory";
import { runTool, type ToolContext } from "@/lib/bento-man/tools";
import type { DayRow } from "@/lib/bento-man/store";
import { daySeen } from "@/lib/trips/day-seen";

const SRC = path.resolve(__dirname, "..", "..");

/** The server and page code behind each surface. Client components call the
 *  model only through /api/chat and /api/parse-booking, which aren't
 *  imported here: those two are tested in their own budget tests. */
const SURFACES: [string, string[]][] = [
  ["saved trips (also run below)", ["app/trips/page.tsx", "app/trips/[id]/page.tsx", "app/trips/[id]/load-trip.ts", "app/trips/[id]/load-chat.ts"]],
  ["bookings, and the booking form without Read it", ["app/trips/[id]/vault/page.tsx", "app/trips/[id]/vault/actions.ts", "app/trips/[id]/booking-actions.ts", "app/trips/[id]/vault/booking-form.tsx", "app/trips/[id]/vault/load-luggage.ts"]],
  ["the day view and its edits", ["app/trips/[id]/day-actions.ts", "app/trips/[id]/day-box.tsx", "app/trips/[id]/swap-actions.ts", "app/trips/[id]/ride-actions.ts", "app/trips/[id]/swap-warning-actions.ts", "app/trips/[id]/actions.ts"]],
  ["Add a place", ["app/trips/[id]/add-place.tsx"]],
  ["Re-plan this day", ["app/trips/[id]/day-actions.ts"]],
  ["Plan a Japan trip, the ready-made trips and the blank trip (also run below)", ["app/trips/plan/page.tsx", "app/trips/actions.ts", "lib/trips/guided-start.ts", "lib/trips/ready-made/start.ts"]],
  ["the download", ["app/trips/[id]/print/page.tsx"]],
  ["the shared sheet", ["app/shared/[token]/page.tsx"]],
];

/** Where a model is called or a hold is taken. `provider.ts` itself is only
 *  types and errors (the price table imports it), so it isn't listed. */
const MODEL_OR_HOLD = [
  "lib/guards/spend.ts",
  "lib/bento-man/chat.ts",
  "lib/bento-man/provider.anthropic.ts",
  "lib/bento-man/provider.gemini.ts",
  "lib/vault/parse.ts",
  "pkg:@anthropic-ai/sdk",
];

function resolve(from: string, spec: string): string | null {
  if (!spec.startsWith("@/") && !spec.startsWith(".")) return `pkg:${spec}`;
  const base = spec.startsWith("@/") ? path.join(SRC, spec.slice(2)) : path.resolve(path.dirname(from), spec);
  if (fs.existsSync(base) && fs.statSync(base).isFile()) return base;
  for (const ext of [".ts", ".tsx", "/index.ts", "/index.tsx"]) if (fs.existsSync(base + ext)) return base + ext;
  return null;
}

/** Every module a file loads, followed through `@/` and relative imports;
 *  type-only imports are erased, so they don't count. Each reached module
 *  maps to the one that imported it, to name the chain. */
function reached(entry: string): Map<string, string | null> {
  const IMPORT = /(?:^|\n)\s*(?:import|export)\s+(type\s+)?(?:[^"';]*?\sfrom\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;
  const seen = new Map<string, string | null>();
  const todo: [string, string | null][] = [[path.join(SRC, entry), null]];
  while (todo.length) {
    const [file, by] = todo.pop()!;
    if (seen.has(file)) continue;
    seen.set(file, by);
    if (file.startsWith("pkg:")) continue;
    for (const m of fs.readFileSync(file, "utf8").matchAll(IMPORT)) {
      if (m[1]) continue;
      const next = resolve(file, m[2] ?? m[3]);
      if (next && !seen.has(next)) todo.push([next, file]);
    }
  }
  return seen;
}

const named = (f: string) => (f.startsWith("pkg:") ? f : path.relative(SRC, f));

function chainTo(graph: Map<string, string | null>, hit: string): string {
  const chain: string[] = [];
  for (let at: string | null | undefined = hit; at; at = graph.get(at)) chain.unshift(named(at));
  return chain.join(" → ");
}

describe("what the budget can't refuse", () => {
  it("is found by this walk: the chat and the booking reader do reach a hold and a model", () => {
    for (const route of ["app/api/chat/route.ts", "app/api/parse-booking/route.ts"]) {
      const graph = [...reached(route).keys()].map(named);
      expect(graph).toContain("lib/guards/spend.ts");
      expect(graph).toContain("pkg:@anthropic-ai/sdk");
    }
  });

  it.each(SURFACES)("%s: never reaches the spend guard or a model", (_, entries) => {
    for (const entry of entries) {
      expect(fs.existsSync(path.join(SRC, entry)), entry).toBe(true);
      const graph = reached(entry);
      const hits = [...graph.keys()].filter((f) => MODEL_OR_HOLD.includes(named(f))).map((f) => chainTo(graph, f));
      expect(hits, entry).toEqual([]);
    }
  });
});

const mocks = vi.hoisted(() => ({ store: null as unknown, refused: "user" as "user" | "global", holds: 0 }));

vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`); } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
/** A database that answers every read with nothing and every insert with
 *  the new row, as PostgREST would. */
function fakeDb() {
  const answer = { data: null, error: null };
  const chain = (table: string): unknown => new Proxy({}, {
    get: (_t, key) => {
      if (key === "then") return (ok: (v: unknown) => unknown) => ok({ data: table === "chat_messages" ? [] : null, error: null });
      if (key === "single" || key === "maybeSingle") return async () => (table === "trips" ? { data: { id: NEW_TRIP }, error: null } : answer);
      return () => chain(table);
    },
  });
  return { from: (table: string) => chain(table) };
}
const NEW_TRIP = "22222222-2222-4222-8222-222222222222";

// A confirmed adult (the refusal itself: api/__tests__/adults-only.test.ts).
vi.mock("@/lib/account/adult", async (original) => ({ ...(await original<object>()), adultStatus: async () => "confirmed" }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) }, ...fakeDb() }),
}));
vi.mock("@/lib/bento-man/store.supabase", () => ({
  SupabaseStore: function SupabaseStore() { return mocks.store; },
}));
// The database's answer when the budget is used up: every hold refused.
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: async () => {
      mocks.holds++;
      return { data: [{ reservation_id: null, refused: mocks.refused, user_spent: "20.1", global_spent: "50" }], error: null };
    },
  }),
}));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { constructor() { throw new Error("no model while the budget is used up"); } } }));

import { addCustomStop, addPlaceToDay, moveItem, placesForDay, removeItem, replanDayAction, togglePin } from "./[id]/day-actions";
import { reserveSpend, SpendCapExceeded } from "@/lib/guards/spend";
import { createTrip, startGuidedTrip } from "./actions";
import { readTrip } from "./[id]/load-trip";
import { startReadyMade } from "@/lib/trips/ready-made/start";

const TRIP = "11111111-1111-4111-8111-111111111111";
const DAY = "2026-11-24";

async function plannedTrip(): Promise<MemoryStore> {
  const store = new MemoryStore({ trip: { startDate: "2026-11-20", endDate: "2026-11-29" }, cities: [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 5 }, { cityId: "hiroshima-city", nights: 2 }] });
  const ctx: ToolContext = { store, today: "2026-09-15", proposal: null };
  await runTool("plan_days", { dates: [{ date: DAY }] }, ctx);
  await store.applyProposal(ctx.proposal!);
  return store;
}

const dayOf = async (store: MemoryStore): Promise<DayRow> => (await store.state()).days.find((d) => d.date === DAY)!;

async function stopEdit(action: (f: FormData) => Promise<unknown>, store: MemoryStore, placeId: string, extra: Record<string, string> = {}): Promise<string> {
  const form = new FormData();
  for (const [k, v] of Object.entries({ tripId: TRIP, date: DAY, placeId, seen: daySeen(await dayOf(store)), ...extra })) form.set(k, v);
  return action(form).then(() => "", (e: Error) => e.message);
}

describe.each(["user", "global"] as const)("with the %s budget used up", (scope) => {
  beforeEach(async () => {
    mocks.refused = scope;
    mocks.holds = 0;
    mocks.store = await plannedTrip();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("no network while the budget is used up"); }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    // Nothing here even asked for a hold.
    expect(mocks.holds).toBe(0);
  });

  it("any hold really is refused, by that cap", async () => {
    const err = await reserveSpend("u1", "chat", 0.1).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SpendCapExceeded);
    expect((err as SpendCapExceeded).scope).toBe(scope);
    mocks.holds = 0;
  });

  it("a saved trip still opens, with its days and its chat", async () => {
    const store = mocks.store as MemoryStore;
    const read = await readTrip(fakeDb() as never, store, TRIP);
    expect(read?.state.days.map((d) => d.date)).toContain(DAY);
  });

  it("Plan a Japan trip, and a blank trip, still make the trip", async () => {
    const guided = new FormData();
    for (const [k, v] of Object.entries({ when: "unsure", people: "2" })) guided.set(k, v);
    expect(await startGuidedTrip(null, guided)).toMatchObject({ ok: true, tripId: NEW_TRIP });
    const blank = new FormData();
    blank.set("title", "Kyoto in May");
    blank.set("partySize", "2");
    expect(await createTrip(null, blank).then(() => "", (e: Error) => e.message)).toBe(`redirect:/trips/${NEW_TRIP}`);
  });

  it("a ready-made trip still starts, planned and saved", async () => {
    const tiers = { "kyoto-city": "deep", "nara-city": "deep" } as const;
    const catalogue = new MemoryStore({ tiers });
    let made: MemoryStore | null = null;
    const r = await startReadyMade({
      tripCount: async () => 0,
      catalogue,
      create: async (meta) => { made = new MemoryStore({ tiers, trip: { ...meta, id: NEW_TRIP } }); return { id: NEW_TRIP, store: made }; },
      discard: async () => {},
    }, { tripId: "kyoto-nara-3", startDate: "2027-05-10", people: 2 }, new Date("2027-04-01T00:00:00Z"));
    expect(r).toEqual({ ok: true, tripId: NEW_TRIP });
    expect((await made!.state()).days.length).toBeGreaterThan(0);
  });

  it("the day's edits still save: pin, move and remove", async () => {
    const store = mocks.store as MemoryStore;
    const [first, second] = (await dayOf(store)).items;
    expect(await stopEdit(togglePin, store, first.placeId)).toBe(`redirect:/trips/${TRIP}?day=${DAY}`);
    expect((await dayOf(store)).items[0].locked).toBe(!first.locked);
    expect(await stopEdit(moveItem, store, second.placeId, { dir: "up" })).not.toMatch(/error=/);
    expect((await dayOf(store)).items[0].placeId).toBe(second.placeId);
    expect(await stopEdit(removeItem, store, second.placeId)).not.toMatch(/error=/);
    expect((await dayOf(store)).items.map((i) => i.placeId)).not.toContain(second.placeId);
  });

  it("Add a place lists the day's places and adds one, and a stop of the traveller's own", async () => {
    const store = mocks.store as MemoryStore;
    const listed = await placesForDay({ tripId: TRIP, date: DAY });
    expect("places" in listed && listed.places.length).toBeGreaterThan(0);
    // With each place's signature, so the sheet ranks a search as the chat does.
    const known = new Map((await store.places((await dayOf(store)).cityId!)).map((p) => [p.id, p.signature]));
    if ("places" in listed) for (const p of listed.places) expect(p.signature, p.id).toBe(known.get(p.id));
    const planned = new Set((await dayOf(store)).items.map((i) => i.placeId));
    const pick = "places" in listed ? listed.places.find((p) => !planned.has(p.id))! : null;
    const added = await addPlaceToDay({ tripId: TRIP, date: DAY, placeId: pick!.id, anyway: true });
    expect(added.status).toBe("added");
    expect((await dayOf(store)).items.map((i) => i.placeId)).toContain(pick!.id);
    expect((await addCustomStop({ tripId: TRIP, date: DAY, name: "Ramen", durationMin: 60 })).status).toBe("added");
  });

  it("Re-plan this day proposes a new day", async () => {
    const store = mocks.store as MemoryStore;
    const append = vi.spyOn(store, "append");
    const form = new FormData();
    form.set("tripId", TRIP);
    form.set("date", DAY);
    const to = await replanDayAction(form).then(() => "", (e: Error) => e.message);
    expect(to).not.toMatch(/error=/);
    expect(append).toHaveBeenCalledWith("assistant", expect.any(String), expect.objectContaining({ days: expect.any(Array) }));
  });
});
