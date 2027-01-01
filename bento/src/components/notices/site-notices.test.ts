import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { siteBanner } from "@/lib/maintenance/switches";
import { SiteNotices } from "./site-notices";

const draw = (props: Parameters<typeof SiteNotices>[0]) => renderToStaticMarkup(createElement(SiteNotices, props));

describe("the notices at the top of every page", () => {
  it("draw nothing at all when no switch is set", () => {
    expect(draw({ level: "off", banner: null, dismissed: null })).toBe("");
  });
  it("say changes are paused while read-only, as a status, hidden in print", () => {
    const html = draw({ level: "readonly", banner: null, dismissed: null });
    expect(html).toContain(copy.maintenance.readonlyStrip.replace(/'/g, "&#x27;"));
    expect(html).toContain('role="status"');
    expect(html).toContain("print:hidden");
    expect(html).not.toContain("tabindex");
  });
  it("say Bento is resting on the pages still served while down", () => {
    expect(draw({ level: "down", banner: null, dismissed: null })).toContain("Bento is resting for a bit");
  });
  it("show the banner, escaped, with a labelled close button", () => {
    const banner = siteBanner({ BENTO_BANNER: "Bento Man is resting <b>for a bit</b>. Trips still open as usual." })!;
    const html = draw({ level: "off", banner, dismissed: null });
    expect(html).toContain("Bento Man is resting &lt;b&gt;for a bit&lt;/b&gt;. Trips still open as usual.");
    expect(html).toContain(`aria-label="${copy.maintenance.dismiss}"`);
    expect(html).toContain("bg-sunk");
  });
  it("tint a warning", () => {
    const banner = siteBanner({ BENTO_BANNER: "Careful", BENTO_BANNER_LEVEL: "warn" })!;
    expect(draw({ level: "off", banner, dismissed: null })).toContain("bg-tamago-soft");
  });
  it("leave out a banner closed this visit, but show a new one", () => {
    const banner = siteBanner({ BENTO_BANNER: "Old news" })!;
    expect(draw({ level: "off", banner, dismissed: banner.id })).toBe("");
    const next = siteBanner({ BENTO_BANNER: "New news" })!;
    expect(draw({ level: "off", banner: next, dismissed: banner.id })).toContain("New news");
  });
  it("keep the read-only strip when the banner is closed", () => {
    const banner = siteBanner({ BENTO_BANNER: "Hi" })!;
    const html = draw({ level: "readonly", banner, dismissed: banner.id });
    expect(html).toContain('data-notice="readonly"');
    expect(html).not.toContain('data-notice="banner"');
  });
});
