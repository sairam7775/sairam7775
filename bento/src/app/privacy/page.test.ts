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
    expect(renderToStaticMarkup(Privacy())).toContain("Today that provider is Google (Gemini).");
  });

  it("opens with an unknown provider setting, naming no company for Bento Man", () => {
    vi.stubEnv("BENTO_MAN_PROVIDER", "openai");
    const html = renderToStaticMarkup(Privacy());
    expect(html).toContain('id="bentoMan"');
    expect(html).not.toContain("Today that provider is");
  });
});
