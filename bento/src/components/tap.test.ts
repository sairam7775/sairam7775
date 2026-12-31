/** Controls on the main paths can be hit with a finger: at least 44x44 CSS
 *  px (WCAG 2.5.5's size), even where the control looks smaller. A small
 *  control takes `tap` (globals.css), which grows its hit area, not its
 *  look; a tick or a radio is hit through its whole label, and Show
 *  password fills its field's height. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(auth)/actions", () => ({ signOut: async () => {} }));
vi.mock("@/app/trips/[id]/actions", () => ({ saveTripReview: async () => {} }));

import { AppHeader } from "./app-header";
import { PasswordInput } from "./form-controls";
import { fieldInput } from "./form-styles";
import { TripReviewCard } from "@/app/trips/[id]/trip-review";
import { copy } from "@/copy";

const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), "utf8");
const css = read("../app/globals.css");
const classes = (tag: string | undefined) => tag?.match(/class="([^"]*)"/)?.[1].split(/\s+/) ?? [];
/** `tap` needs a positioned element to measure its hit area from. */
const tapped = (cls: string[]) => cls.includes("tap") && (cls.includes("relative") || cls.includes("absolute"));

describe("tap", () => {
  it("grows the hit area to at least 44x44 px around the control's middle", () => {
    const rule = css.match(/\.tap::after\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toMatch(/content:\s*""/);
    expect(rule).toMatch(/position:\s*absolute/);
    expect(rule).toMatch(/width:\s*max\(100%,\s*44px\)/);
    expect(rule).toMatch(/height:\s*max\(100%,\s*44px\)/);
    expect(rule).toMatch(/translate\(-50%,\s*-50%\)/);
  });
});

describe("small controls on the main paths", () => {
  it("the header's home logo, without reaching over the back link beside it", () => {
    const html = renderToStaticMarkup(createElement(AppHeader, { back: { href: "/trips", label: "Trips" } }));
    const logo = classes(html.match(new RegExp(`<a[^>]*aria-label="${copy.common.tripsHomeLabel}"[^>]*>`))?.[0]);
    expect(tapped(logo)).toBe(true);
    // On a phone the mark alone is 26 px wide: its 44 px hit area reaches
    // 9 px past each side, so the gap to the back link must be at least 9.
    const header = classes(html.match(/<header[^>]*>/)?.[0]);
    const gap = Number(header.find((c) => /^gap-[\d.]+$/.test(c))?.slice(4)) * 4;
    const margin = Number(logo.find((c) => /^mr-[\d.]+$/.test(c))?.slice(3) ?? 0) * 4;
    expect(gap + margin).toBeGreaterThanOrEqual(9);
  });

  it("the header's back, Guides, Settings and Sign out are 44 px tall (and the icons 44 wide)", () => {
    const html = renderToStaticMarkup(createElement(AppHeader, { back: { href: "/trips", label: "Trips" } }));
    const back = (html.match(/<a[^>]*href="\/trips"[^>]*>/g) ?? []).find((a) => !a.includes("aria-label"));
    expect(classes(back)).toContain("min-h-11");
    for (const href of ["/guides", "/settings"]) expect(classes(html.match(new RegExp(`<a[^>]*href="${href}"[^>]*>`))?.[0])).toContain("min-h-11");
    for (const href of ["/guides", "/settings"]) expect(classes(html.match(new RegExp(`<a[^>]*href="${href}"[^>]*>`))?.[0])).toContain("min-w-11");
    expect(classes(html.match(new RegExp(`<button[^>]*>${copy.common.signOut}`))?.[0])).toContain("min-h-11");
  });

  it("the analytics banner's Allow and No thanks are 44 px tall", () => {
    const choice = read("./analytics/analytics.tsx").match(/const choice = "([^"]*)"/)?.[1] ?? "";
    expect(choice.split(/\s+/)).toContain("min-h-11");
  });

  it("Bento Man's example prompts", () => {
    const chip = read("../app/trips/[id]/chat.tsx").match(/track\("bento_man_example_used"[\s\S]*?className="([^"]*)"/)?.[1] ?? "";
    expect(tapped(chip.split(/\s+/))).toBe(true);
  });

  it("Show password fills the field's height, which is at least 44 px", () => {
    const html = renderToStaticMarkup(createElement(PasswordInput, { name: "password", className: fieldInput }));
    expect(classes(html.match(/<input[^>]*>/)?.[0])).toContain("min-h-11");
    const button = classes(html.match(/<button[^>]*>/)?.[0]);
    expect(button).toEqual(expect.arrayContaining(["absolute", "inset-y-0", "right-0"]));
  });

  it("the trips list's Delete and How did it go?", () => {
    const page = read("../app/trips/page.tsx");
    const del = page.match(/<ConfirmButton[\s\S]*?aria-label=\{t\.deleteLabel[\s\S]*?className="([^"]*)"/)?.[1] ?? "";
    const ask = page.match(/<Link href=\{`\/trips\/\$\{trip\.id\}#review`\} className="([^"]*)"/)?.[1] ?? "";
    expect(tapped(del.split(/\s+/))).toBe(true);
    expect(tapped(ask.split(/\s+/))).toBe(true);
  });

  it("a trip's ticks and radios are hit through labels 44 px tall", () => {
    const html = renderToStaticMarkup(createElement(TripReviewCard, { tripId: "t", review: null, days: [{ date: "2027-05-01", label: "Sat 1 May" }] }));
    const labels = html.match(/<label[^>]*>(?=<input[^>]*type="(?:radio|checkbox)")/g) ?? [];
    expect(labels.length).toBeGreaterThan(3);
    for (const l of labels) expect(classes(l)).toContain("min-h-11");
    const remember = read("../app/trips/[id]/proposal-card.tsx").match(/<label className="([^"]*)">\s*<input type="checkbox" name="remember"/)?.[1] ?? "";
    expect(remember.split(/\s+/)).toContain("min-h-11");
  });
});
