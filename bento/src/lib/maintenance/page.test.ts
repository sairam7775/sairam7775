import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { TOKENS, escapeHtml, maintenancePage } from "./page";

const css = readFileSync(fileURLToPath(new URL("../../app/globals.css", import.meta.url)), "utf8");
/** A variable's value in a block of globals.css. */
function valueIn(block: string, name: string): string | undefined {
  return block.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{3,8})`))?.[1].toLowerCase();
}

describe("the maintenance page's colours", () => {
  const light = css.slice(0, css.indexOf("@media (prefers-color-scheme: dark)"));
  const dark = css.slice(css.indexOf(':root[data-theme="dark"]'));
  for (const [name, value] of Object.entries(TOKENS.light)) {
    it(`light ${name} equals globals.css`, () => expect(value).toBe(valueIn(light, name)));
  }
  for (const [name, value] of Object.entries(TOKENS.dark)) {
    it(`dark ${name} equals globals.css`, () => expect(value).toBe(valueIn(dark, name)));
  }
});

describe("the maintenance page", () => {
  const page = (over: Partial<Parameters<typeof maintenancePage>[0]> = {}) =>
    maintenancePage({ note: null, until: null, theme: "system", path: "/trips", ...over });

  it("says what is paused and that nothing saved is lost, with Bento Man beside it", () => {
    const html = page();
    expect(html).toContain(escapeHtml(copy.maintenance.downBody));
    expect(html).toContain('class="mascot"');
    expect(html).toContain('aria-hidden="true"');
  });
  it("leaves out the note and time back when there are none", () => {
    const html = page();
    expect(html).not.toContain('class="note"');
    expect(html).not.toContain('class="until"');
  });
  it("asks for the same address again, and never another site", () => {
    expect(page({ path: "/trips/x?y=1" })).toContain('href="/trips/x?y=1"');
    expect(page({ path: "//evil.example" })).toContain('<a class="go" href="/">');
  });
  it("has no script, and loads nothing from elsewhere", () => {
    const html = page({ note: "n", until: "u" });
    expect(html).not.toMatch(/<script|https?:\/\/(?!www\.w3\.org)/);
  });
  it("escapes every character that could end text or an attribute", () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&`)).toBe("&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;");
  });
});
