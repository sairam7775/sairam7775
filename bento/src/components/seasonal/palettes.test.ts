import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PALETTES, cssVars, haloVars, nightHalo } from "./palettes";
import { SCENE_THEMES, SEASONS } from "./season";

const css = readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8");
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** `fg` printed at `alpha` over `bg`, blended as browsers do (in sRGB). */
const over = (fg: string, alpha: number, bg: string) =>
  "#" + rgb(fg).map((v, i) => Math.round(alpha * v + (1 - alpha) * rgb(bg)[i]).toString(16).padStart(2, "0")).join("");
/** How strongly a theme prints a scene's patterns: full when the backdrop
 *  sets nothing. */
const patternStrength = (scene: keyof typeof PALETTES, theme: "light" | "dark") =>
  Number((cssVars(scene) as Record<string, string | undefined>)[`--${theme}-pattern`] ?? 1);
/** The two shadows a sheet casts on what is behind it (scenes.tsx): 7% and
 *  8% of #1a1020; where both fall, stacked. */
const shadowed = (base: string) => {
  const one = over("#1a1020", 0.07, base);
  return [one, over("#1a1020", 0.08, one)];
};
/** How much of what is behind a letter the halo hides right at its edge:
 *  measured in Chrome at 2x and 3x (0.91 and 0.92 of the halo colour one
 *  device pixel out; about 0.7 a CSS pixel out, nothing past 4). */
const HALO_AT_EDGE = 0.9;
const cssHalo = css.match(/body \{\n  text-shadow: ([^;]+);/)?.[1] ?? "";
/** The first value of a colour token is the light theme's; the last, the chosen dark theme's. */
const token = (name: string, theme: "light" | "dark") => {
  const all = [...css.slice(0, css.indexOf("@media print")).matchAll(new RegExp(`--color-${name}: (#[0-9a-f]{6})`, "g"))].map((m) => m[1]);
  return theme === "light" ? all[0] : all[all.length - 1];
};

describe("background palettes", () => {
  it.each([...SEASONS, ...SCENE_THEMES])("%s keeps small text readable on its sky and papers, in both themes", (scene) => {
    for (const theme of ["light", "dark"] as const) {
      const p = PALETTES[scene][theme];
      expect(p.paper).toHaveLength(4);
      for (const behind of [...p.sky, ...p.paper])
        for (const text of ["ink", "ink-2", "ink-3", "accent-ink"])
          expect(contrast(token(text, theme), behind), `${theme} ${text} on ${behind}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  // The paper stays still while the page scrolls, so any of it can pass
  // under a heading or paragraph with no card behind it: pattern lines, the
  // gold edges, the sheets' shadows, Fuji's snow rim, the festival's lantern
  // string, the town's dark windows. The gold trim stays clearly visible (at
  // least 2:1 against its paper) and so do the softened patterns (at least
  // 1.08:1). Text reads through the halo: on the halo colour itself every ink
  // is 4.5:1 or better, and at a letter's edge, where the halo hides 90% of
  // whatever is behind, they still are.
  it.each([...SEASONS, ...SCENE_THEMES])("%s keeps its trim and patterns visible and text readable through the halo, in both themes", (scene) => {
    for (const theme of ["light", "dark"] as const) {
      const p = PALETTES[scene][theme];
      const h = theme === "light" ? token("paper", "light") : nightHalo(p);
      const patterns = p.paper.map((paper, i) => over(p.line[i], patternStrength(scene, theme), paper));
      const behind: string[] = [...p.sky, ...p.paper, ...patterns];
      p.paper.forEach((paper, i) => {
        expect(contrast(patterns[i], paper), `${theme} pattern ${i} still shows`).toBeGreaterThanOrEqual(1.08);
        expect(contrast(patterns[i], paper), `${theme} pattern ${i} stays quiet`).toBeLessThanOrEqual(1.3);
        expect(contrast(p.edge, paper), `${theme} gold trim on paper ${i}`).toBeGreaterThanOrEqual(2);
        behind.push(p.edge, p.line[i]);
        // Shadows fall on the sheets behind and their lines, or the sky.
        for (const base of [...p.paper.slice(0, i), ...patterns.slice(0, i), ...(i < 2 ? p.sky : [])]) behind.push(...shadowed(base));
      });
      if (p.disc) behind.push(p.disc); // Fuji's snow rim; the festival's sparks
      if (p.art) behind.push(...p.art);
      // The halo is the paper itself: never far from any sky or paper.
      for (const c of [...p.sky, ...p.paper]) expect(contrast(h, c), `${theme} halo ${h} beside ${c}`).toBeLessThanOrEqual(2);
      for (const text of ["ink", "ink-2", "ink-3", "accent-ink"])
        expect(contrast(token(text, theme), h), `${theme} ${text} on the halo`).toBeGreaterThanOrEqual(4.5);
      for (const b of behind)
        for (const text of ["ink", "ink-2", "ink-3", "accent-ink"])
          expect(contrast(token(text, theme), over(h, HALO_AT_EDGE, b)), `${theme} ${text} at a letter's edge over ${b}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("gives every page's text the halo, the page colour by day and the scene's at night, and none on a surface of its own", () => {
    // Six soft layers, the widest 6px, all in the halo colour.
    expect(cssHalo.split(", ")).toHaveLength(6);
    for (const layer of cssHalo.split(", ")) expect(layer).toMatch(/^0 0 [1-6]px var\(--halo\)$/);
    expect(css).toMatch(/:where\(\[class\*="bg-"\], button, input, textarea, select, dialog, \.tile, \.box\) \{ text-shadow: none; \}/);
    expect(css).toMatch(/@media \(forced-colors: active\), print \{\n  body \{ text-shadow: none; \}/);
    // The halo follows the theme the same way the backdrop does.
    expect(css).toContain(":root { --halo: var(--color-paper); }");
    expect(css.split("--halo: var(--dark-halo, var(--color-paper));")).toHaveLength(3);
    expect(haloVars("winter")).toEqual({ "--dark-halo": nightHalo(PALETTES.winter.dark) });
  });

  // Torii, lanterns, lit windows, Fuji's snow: headings and body text scroll
  // over them, because the backdrop stays still.
  it("keeps headings and body text readable on a scene's subject", () => {
    let seen = 0;
    for (const [scene, themes] of Object.entries(PALETTES))
      for (const theme of ["light", "dark"] as const)
        for (const colour of themes[theme].art ?? []) {
          seen++;
          for (const text of ["ink", "ink-2"])
            expect(contrast(token(text, theme), colour), `${scene} ${theme} ${text} on ${colour}`).toBeGreaterThanOrEqual(4.5);
        }
    expect(seen).toBe(4 * 2 * 2);
  });

  it("never cuts the top off the paper on a wide, low window", () => {
    expect(css.match(/\.season-art \{[^}]*\}/)?.[0]).toContain("overflow: visible");
  });

  it("gives the dark theme a real night: every sky is dark, none is grey", () => {
    for (const { dark } of Object.values(PALETTES))
      for (const sky of dark.sky) {
        const [r, g, b] = [1, 3, 5].map((i) => parseInt(sky.slice(i, i + 2), 16));
        expect(lum(sky)).toBeLessThan(0.04);
        expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeGreaterThanOrEqual(16);
      }
  });

  it("switches every colour with the theme in CSS, wherever the dark theme is set", () => {
    const names = Object.keys(cssVars("winter")).filter((k) => k.startsWith("--light-")).map((k) => k.slice("--light-".length));
    expect(names.length).toBeGreaterThan(10);
    for (const n of names) {
      expect(css.split(`--bg-${n}: var(--light-${n});`)).toHaveLength(2);
      expect(css.split(`--bg-${n}: var(--dark-${n});`)).toHaveLength(3);
    }
  });
});
