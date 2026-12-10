/** The luggage guide's words stand on their own: every fact, the Japanese
 *  for the counter, the sources and the places the trip cards link to are
 *  there with no picture at all. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import LuggageGuide from "./page";
import { LUGGAGE_SCENES } from "./scenes";

const html = renderToStaticMarkup(createElement(LuggageGuide));
const noPictures = html.replace(/<img[^>]*>/g, "");

describe.each([["as drawn", html], ["without its pictures", noPictures]])("luggage guide, %s", (_, page) => {
  it.each(["160 cm", "250 cm", "¥1,000", "¥3,160", "10 December 2026"])("says %s", (fact) => {
    expect(page).toContain(fact);
  });

  it("gives the Japanese to show at the counter, marked as Japanese", () => {
    expect(page).toMatch(/lang="ja"[^>]*>特大荷物スペースつき座席</);
  });

  it.each(["size", "seat", "send"])("has the %s section, with numbered steps", (id) => {
    const section = page.match(new RegExp(`<section id="${id}"[\\s\\S]*?</section>`))?.[0] ?? "";
    const steps = section.match(/<ol[\s\S]*<\/ol>/)?.[0].match(/<li\b/g) ?? [];
    expect(steps.length).toBeGreaterThanOrEqual(2);
    expect(steps.length).toBeLessThanOrEqual(4);
  });

  it.each([
    "https://global.jr-central.co.jp/en/info/oversized-baggage/",
    "https://smart-ex.jp/en/entraining/oversized-baggage/",
    "https://faq-en.kuronekoyamato.co.jp/app/answers/detail/a_id/6074/",
    "https://www.global-yamato.com/en/hands-free-travel/",
  ])("links to its source %s", (href) => {
    expect(page).toContain(`href="${href}"`);
  });
});

describe("luggage guide pictures", () => {
  it("shows one described picture a section", () => {
    for (const id of ["size", "seat", "send"] as const) {
      expect(html).toContain(`/guides/${LUGGAGE_SCENES[id].name}/base.webp`);
      expect(html).toContain(`aria-label="${copy.guides.luggage.sections[id].alt}"`);
    }
    expect(html.match(/role="img"/g)).toHaveLength(3);
  });
});
