/** Runs every server action while Bento is read-only and while it is down,
 *  and checks each is refused, with the paused sentence, before it touches
 *  the database or anything else (every client here throws when made).
 *  The actions are found the way guard-coverage.test.ts finds them, so a
 *  new one is run here too. */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import { COOKIE_ONLY, DOWN_ONLY } from "./guard-lists";

vi.mock("next/navigation", () => ({
  redirect: (to: string) => { throw new Error(`redirect:${to}`); },
  notFound: () => { throw new Error("notFound"); },
}));
vi.mock("next/headers", () => ({
  cookies: async () => { throw new Error("touched: cookies"); },
  headers: async () => new Headers({ referer: "https://bento.example/trips/00000000-0000-4000-8000-000000000001?day=2027-03-01&error=old" }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => { throw new Error("touched: cache"); } }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => { throw new Error("touched: database"); } }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => { throw new Error("touched: database (service role)"); } }));

const SRC = path.resolve(__dirname, "../..");
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}
const actionFiles = walk(SRC).filter((f) => /^\s*["']use server["'];?/.test(readFileSync(f, "utf8")));

const MESSAGES = [copy.maintenance.paused, copy.maintenance.signUpPaused, copy.maintenance.resetPaused, copy.maintenance.deletePaused];

type Outcome = { kind: "redirect"; to: string } | { kind: "value"; value: unknown } | { kind: "touched"; what: string };

async function run(fn: (...args: unknown[]) => Promise<unknown>): Promise<Outcome> {
  const form = new FormData();
  form.set("tripId", "00000000-0000-4000-8000-000000000001");
  form.set("title", "Kept title");
  try {
    const value = await (fn.length >= 2 ? fn(null, form) : fn(form));
    return { kind: "value", value };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (message.startsWith("redirect:")) return { kind: "redirect", to: message.slice(9) };
    return { kind: "touched", what: message };
  }
}

/** Whether an outcome is the guard's refusal: a redirect carrying a paused
 *  sentence, or a value holding one. */
function pausedAnswer(o: Outcome): boolean {
  if (o.kind === "redirect") return MESSAGES.includes(new URL(o.to, "https://x.invalid").searchParams.get("error") ?? "");
  if (o.kind === "value") return o.value === "failed" || MESSAGES.some((m) => JSON.stringify(o.value ?? null).includes(JSON.stringify(m).slice(1, -1)));
  return false;
}

afterEach(() => vi.unstubAllEnvs());

async function allActions() {
  const out: { file: string; name: string; fn: (...args: unknown[]) => Promise<unknown> }[] = [];
  for (const f of actionFiles) {
    const mod = (await import(f)) as Record<string, unknown>;
    for (const [name, fn] of Object.entries(mod)) if (typeof fn === "function") out.push({ file: path.relative(SRC, f), name, fn: fn as never });
  }
  return out;
}

describe("every server action", () => {
  it("is refused while read-only, untouched, with the paused sentence (or runs, if it is a sign-in step, a read or a cookie)", { timeout: 60_000 }, async () => {
    vi.stubEnv("BENTO_MAINTENANCE", "readonly");
    const actions = await allActions();
    expect(actions.length).toBeGreaterThan(50);
    const wrong: string[] = [];
    for (const a of actions) {
      const o = await run(a.fn);
      if (COOKIE_ONLY.has(a.name) || DOWN_ONLY.has(a.name)) {
        // Allowed while read-only: it goes on to its work (here, a client
        // that throws, or its own check of the empty form), never to the
        // paused answer.
        if (pausedAnswer(o)) wrong.push(`${a.file} ${a.name}: refused, but should run`);
        continue;
      }
      if (!pausedAnswer(o)) wrong.push(`${a.file} ${a.name}: ${JSON.stringify(o)}`);
    }
    expect(wrong).toEqual([]);
  });

  it("is refused while down, untouched: a form goes to the home page, anything else gets the paused sentence", { timeout: 60_000 }, async () => {
    vi.stubEnv("BENTO_MAINTENANCE", "down");
    const wrong: string[] = [];
    for (const a of await allActions()) {
      if (COOKIE_ONLY.has(a.name)) continue;
      const o = await run(a.fn);
      if (o.kind === "touched") wrong.push(`${a.file} ${a.name}: ${o.what}`);
      else if (o.kind === "redirect" && o.to !== "/") wrong.push(`${a.file} ${a.name}: redirected to ${o.to}`);
      else if (o.kind === "value" && o.value !== "failed" && !JSON.stringify(o.value).includes(copy.maintenance.paused)) wrong.push(`${a.file} ${a.name}: returned ${JSON.stringify(o.value)}`);
    }
    expect(wrong).toEqual([]);
  });

  it("keeps what was typed where the refusal hands it back", async () => {
    vi.stubEnv("BENTO_MAINTENANCE", "readonly");
    const { createTrip } = await import("@/app/trips/actions");
    const form = new FormData();
    form.set("title", "Spring in Kyoto");
    expect(await createTrip(null, form)).toEqual({ error: copy.maintenance.paused, values: { title: "Spring in Kyoto", startDate: "", endDate: "", partySize: "" } });
  });

  it("sends a form back to the page it came from, with its old message replaced", async () => {
    vi.stubEnv("BENTO_MAINTENANCE", "readonly");
    const { deleteBooking } = await import("@/app/trips/[id]/vault/actions");
    const o = await run(deleteBooking as never);
    expect(o.kind).toBe("redirect");
    const to = new URL((o as { to: string }).to, "https://x.invalid");
    expect(to.pathname).toBe("/trips/00000000-0000-4000-8000-000000000001");
    expect([...to.searchParams]).toEqual([["day", "2027-03-01"], ["error", copy.maintenance.paused]]);
  });

  it("says plainly how to have an account deleted while paused", async () => {
    vi.stubEnv("BENTO_MAINTENANCE", "readonly");
    const { deleteAccount } = await import("@/app/(auth)/actions");
    const o = await run(deleteAccount as never);
    expect(o.kind).toBe("redirect");
    expect(new URL((o as { to: string }).to, "https://x.invalid").searchParams.get("error")).toBe(copy.maintenance.deletePaused);
  });

  it("runs as before with no switch set (it goes on to its work)", async () => {
    const { deleteBooking } = await import("@/app/trips/[id]/vault/actions");
    expect((await run(deleteBooking as never)).kind).toBe("touched");
  });
});
