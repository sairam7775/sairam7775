import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SwitchStatus } from "../admin/switch-status";

const draw = (env: Record<string, string | undefined>) => renderToStaticMarkup(createElement(SwitchStatus, { env }));

describe("the admin page's switch status line", () => {
  it("says everything is off when nothing is set", () => {
    const html = draw({});
    expect(html).toContain("maintenance off");
    expect(html).toContain("banner off");
    expect(html).toContain('data-switch-status="off"');
  });
  it("says read-only, the banner and its words", () => {
    const html = draw({ BENTO_MAINTENANCE: "readonly", BENTO_BANNER: "Slow <today>", BENTO_BANNER_LEVEL: "warn" });
    expect(html).toContain("maintenance read-only");
    expect(html).toContain("banner on (warn)");
    expect(html).toContain("Slow &lt;today&gt;");
    expect(html).toContain('data-switch-status="on"');
  });
  it("names a value it read as down, so a typo is caught", () => {
    expect(draw({ BENTO_MAINTENANCE: "redonly" })).toContain('BENTO_MAINTENANCE is &quot;redonly&quot;, read as down');
  });
  it("shows the note and the time back", () => {
    const html = draw({ BENTO_MAINTENANCE: "readonly", BENTO_MAINTENANCE_NOTE: "Fixing a migration", BENTO_MAINTENANCE_UNTIL: "15:00 JST" });
    expect(html).toContain("Maintenance note: Fixing a migration");
    expect(html).toContain("Back by: 15:00 JST");
  });
});
