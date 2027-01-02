/** The privacy page names the company behind Bento Man from the setting,
 *  and still opens when that setting is one it doesn't know: the chat's
 *  "How your messages are handled" leads here. */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import Privacy from "./page";

afterEach(() => vi.unstubAllEnvs());

describe("/privacy", () => {
  it("names the configured company", () => {
    vi.stubEnv("BENTO_MAN_PROVIDER", "gemini");
    expect(renderToStaticMarkup(Privacy())).toContain("Today that provider is Google (Gemini), on its paid service.");
  });

  it("says what Google does with Bento Man's messages on its paid service", () => {
    vi.stubEnv("BENTO_MAN_PROVIDER", "gemini");
    const html = renderToStaticMarkup(Privacy()).replaceAll("&#x27;", "'");
    expect(html).toContain("Google doesn't use this text or Bento Man's replies to improve its products.");
    expect(html).toContain("It keeps them for a limited time to detect misuse and to meet legal duties");
    // The free plan's words, which said the opposite.
    expect(html).not.toMatch(/Google may use this text|Google's use of Bento Man messages/);
  });

  it("opens with an unknown provider setting, naming no company for Bento Man", () => {
    vi.stubEnv("BENTO_MAN_PROVIDER", "openai");
    const html = renderToStaticMarkup(Privacy());
    expect(html).toContain('id="bentoMan"');
    expect(html).not.toContain("Today that provider is");
  });
});
