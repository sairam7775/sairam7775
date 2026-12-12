/** The tips pages: one for each step of the arrival checklist, and the list
 *  of them all. Their words stand on their own, with the official pages they
 *  come from. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); } }));

import { copy } from "@/copy";
import { ARRIVAL_STEPS } from "@/lib/trips/arrival";
import { GUIDE_SLUGS, guideHref } from "@/lib/trips/arrival-guides";
import TipsPage, { dynamicParams, generateMetadata, generateStaticParams } from "./[slug]/page";
import GuidesPage from "./page";
import { stepOfSlug, TIPS_SOURCES } from "./tips";
import { TIPS_SCENES } from "./tips-scenes";

const params = (slug: string) => ({ params: Promise.resolve({ slug }), searchParams: Promise.resolve({}) });
const render = async (slug: string) => renderToStaticMarkup(await TipsPage(params(slug)));

describe("the addresses", () => {
  it("has one page a step, all different, and no others", async () => {
    const slugs = ARRIVAL_STEPS.map((s) => GUIDE_SLUGS[s]);
    expect(new Set(slugs).size).toBe(8);
    expect(generateStaticParams()).toEqual(slugs.map((slug) => ({ slug })));
    expect(dynamicParams).toBe(false);
    expect(slugs).not.toContain("luggage");
    expect(stepOfSlug("train-cards")).toBe("ic");
    expect(stepOfSlug("toString")).toBeNull();
    await expect(TipsPage(params("nothing-here"))).rejects.toThrow("404");
  });
});

describe.each(ARRIVAL_STEPS.map((step) => [step] as const))("the %s page", (step) => {
  const page = copy.guides.tips.pages[step];

  it("shows its described picture once, after what it's about", async () => {
    const html = await render(GUIDE_SLUGS[step]);
    expect(page.alt.length).toBeGreaterThan(20);
    expect(html.match(/role="img"/g)).toHaveLength(1);
    expect(html).toContain(`aria-label="${page.alt.replace(/'/g, "&#x27;")}"`);
    expect(html).toContain(`/guides/${TIPS_SCENES[step].name}/base.webp`);
    expect(html.indexOf('role="img"')).toBeGreaterThan(html.indexOf("</h1>"));
    expect(html.indexOf('role="img"')).toBeLessThan(html.indexOf("<h2"));
  });

  it("has its title, what it's about and every section, as a list to read", async () => {
    const html = await render(GUIDE_SLUGS[step]);
    const shown = (x: string) => x.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;");
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain(`${shown(page.title)}</h1>`);
    expect(html).toContain(`${shown(page.intro)}</p>`);
    expect(page.sections.length).toBeGreaterThanOrEqual(1);
    for (const s of page.sections) {
      const section = html.match(new RegExp(`<section id="${s.id}".*?</section>`))![0];
      expect(section).toContain(shown(s.heading));
      expect(s.steps.length).toBeGreaterThanOrEqual(2);
      expect(s.steps.length).toBeLessThanOrEqual(4);
      expect([...section.match(/<ol.*<\/ol>/)![0].matchAll(/<li[^>]*>([^<]*)/g)].map((m) => m[1])).toEqual(s.steps.map((x) => shown(x.text)));
    }
    expect(page.tips.length).toBeGreaterThanOrEqual(2);
    const good = html.match(/<section id="good-to-know".*?<\/section>/)![0];
    expect([...good.matchAll(/<li[^>]*>([^<]*)/g)].map((m) => m[1])).toEqual(page.tips.map(shown));
  });

  it("links to the official pages it comes from, over https, and says when they were read", async () => {
    const html = await render(GUIDE_SLUGS[step]);
    expect(TIPS_SOURCES[step].length).toBeGreaterThan(0);
    for (const s of TIPS_SOURCES[step]) {
      expect(new URL(s.href).protocol).toBe("https:");
      expect(html).toContain(`href="${s.href}"`);
    }
    expect(html).toContain(copy.guides.tips.checked);
  });

  it("links to every other page, and not to itself", async () => {
    const html = await render(GUIDE_SLUGS[step]);
    for (const other of ARRIVAL_STEPS) {
      if (other === step) expect(html).not.toContain(`href="${guideHref(other)}"`);
      else expect(html).toContain(`href="${guideHref(other)}"`);
    }
    expect(html).toContain('href="/guides/luggage"');
  });

  it("names itself in the tab and to search engines", async () => {
    const meta = await generateMetadata(params(GUIDE_SLUGS[step]));
    expect(meta.title).toContain(page.title);
    expect(meta.description).toBe(page.intro);
  });

  // A year goes stale in a page nobody re-reads; the date checked is the one.
  it("names no year in its words", () => {
    expect(JSON.stringify(page)).not.toMatch(/\b20\d\d\b/);
  });
});

it("marks Japanese as Japanese", async () => {
  expect(await render("airport-to-hotel")).toMatch(/lang="ja"[^>]*>この住所までお願いします</);
  expect(await render("passport")).toMatch(/lang="ja"[^>]*>パスポートをなくしました</);
});

it("lists every page, the luggage one included", () => {
  const html = renderToStaticMarkup(createElement(GuidesPage));
  for (const step of ARRIVAL_STEPS) expect(html).toContain(`href="${guideHref(step)}"`);
  expect(html).toContain('href="/guides/luggage"');
});
