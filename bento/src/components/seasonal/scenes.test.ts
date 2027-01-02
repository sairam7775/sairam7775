import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Disc, Scene } from "./scenes";
import { SCENE_THEMES, SEASONS, type Background } from "./season";

const draw = (season: Background) => renderToStaticMarkup(createElement(Scene, { season }));
const disc = (season: Background) => renderToStaticMarkup(createElement(Disc, { season }));

describe("Scene", () => {
  it.each([...SEASONS, ...SCENE_THEMES])("draws the %s scene as hidden paper sheets", (theme) => {
    const html = draw(theme);
    const layers = html.match(/<svg/g) ?? [];
    // What moves (festival only) has a layer of its own, so the paper is drawn once.
    expect(layers).toHaveLength(theme === "matsuri" ? 2 : 1);
    expect(html.match(/<pattern/g)).toHaveLength(4);
    expect(/season-(burst|lantern)/.test(html)).toBe(theme === "matsuri");
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(layers.length);
    // No writing anywhere: no shop names, signs or lettering on lanterns.
    expect(html).not.toMatch(/<text|<tspan/);
    // Every colour follows the theme, and nothing is blurred.
    expect(html.replaceAll("#1a1020", "").replace(/url\(#[^)]*\)/g, "")).not.toMatch(/#[0-9a-f]{6}/i);
    expect(html).not.toMatch(/filter=|<filter/);
    expect(html).not.toMatch(/NaN|undefined/);
    // Patterns and cut edges print at the theme's strength (palettes.ts), so
    // they stay faint under text.
    expect(html.match(/<g [^>]*style="opacity:var\(--bg-pattern\)"/g)).toHaveLength(4);
    const sheets = html.match(/fill="url\(#paper-[^"]*" stroke="[^"]*"[^>]*style="stroke-opacity:var\(--bg-cut\)"/g) ?? [];
    expect(sheets).toHaveLength(4);
    // A gold edge takes the cut's own gold, which the dark theme darkens.
    expect(sheets.some((t) => t.includes('stroke="var(--bg-seam)"'))).toBe(true);
    for (const t of sheets) expect(t).toMatch(/stroke="var\(--bg-(seam|line\d)\)"/);
  });

  it("draws each scene differently from every other", () => {
    const all = [...SEASONS, ...SCENE_THEMES].map(draw);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("the sun and moon", () => {
  it("is a layer of its own, outside the fixed scene, so it scrolls away from under the text", () => {
    for (const s of [...SEASONS, ...SCENE_THEMES]) expect(draw(s)).not.toContain("season-disc");
    expect(disc("winter")).toContain("season-disc");
    expect(disc("tsuyu")).toBe("");
    // The festival has a firework where the others have a moon.
    expect(disc("matsuri")).toContain("season-burst");
  });
});
