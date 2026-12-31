/** PostHog is reached through /ingest on Bento's own address (next.config.ts
 *  rewrites). The browser journey builds with a made-up PostHog key so the
 *  consent question is asked; that build must have no way to forward
 *  anything to the real PostHog, whatever is tapped. */
import { afterEach, describe, expect, it, vi } from "vitest";
import config from "../../../next.config";

const rewrites = async () => (await config.rewrites!()) as { source: string; destination: string }[];

afterEach(() => vi.unstubAllEnvs());

describe("the analytics proxy", () => {
  it("forwards /ingest to PostHog's EU hosts on a normal build", async () => {
    vi.stubEnv("BENTO_ANALYTICS_PROXY", "");
    const routes = await rewrites();
    expect(routes.map((r) => r.source)).toEqual(["/ingest/static/:path*", "/ingest/:path*"]);
    expect(routes.every((r) => /^https:\/\/eu(-assets)?\.i\.posthog\.com\//.test(r.destination))).toBe(true);
  });

  it("is left out of a build made with BENTO_ANALYTICS_PROXY=off (the journey's)", async () => {
    vi.stubEnv("BENTO_ANALYTICS_PROXY", "off");
    expect(await rewrites()).toEqual([]);
  });
});
