/** A first-visit tour waits while the analytics question is open: its dim
 *  layer covers the whole screen, and on a phone the banner under it could
 *  be neither read nor answered. */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined) }) }));

import { PageTour } from "./page-tour";
import { Tour } from "./tour";

const props = async (id: "trip" | "trips" | "vault") => {
  const el = await PageTour({ id });
  expect(el.type).toBe(Tour);
  return el.props as { id: string; seen: boolean; held: boolean };
};

afterEach(() => {
  jar.clear();
  vi.unstubAllEnvs();
});

describe("PageTour", () => {
  it("holds a new traveller's tour while the analytics question is open", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
    expect(await props("trip")).toEqual({ id: "trip", seen: false, held: true });
  });

  it("starts it once the question is answered, either way", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
    for (const answer of ["yes", "no"]) {
      jar.set("bento_analytics", answer);
      expect((await props("vault")).held).toBe(false);
    }
  });

  it("doesn't wait where nobody is asked (no analytics on this deployment)", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "");
    expect((await props("trips")).held).toBe(false);
  });

  it("still reads whether the tour was seen", async () => {
    jar.set("bento_tour", "trips.trip");
    expect((await props("trip")).seen).toBe(true);
    expect((await props("vault")).seen).toBe(false);
  });
});

describe("every page with a tour", () => {
  const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../app");
  const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
    const full = path.join(dir, n);
    return statSync(full).isDirectory() ? files(full) : full.endsWith(".tsx") ? [full] : [];
  });

  it("goes through PageTour, so none can skip the wait", () => {
    const pages = files(app).map((f) => [path.relative(app, f), readFileSync(f, "utf8")] as const);
    expect(pages.filter(([, text]) => text.includes("@/components/tour/tour\"")).map(([f]) => f)).toEqual([]);
    expect(pages.filter(([, text]) => /<PageTour id="/.test(text)).map(([f]) => f).sort()).toEqual(["trips/[id]/page.tsx", "trips/[id]/vault/page.tsx", "trips/page.tsx"]);
  });
});
