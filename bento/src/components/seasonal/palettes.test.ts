import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PALETTES, cssVars } from "./palettes";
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
/** How a theme prints a scene's patterns and cut edges, as the backdrop's
 *  variables say: full strength and the palette's own gold when they don't. */
const printed = (scene: keyof typeof PALETTES, theme: "light" | "dark") => {
  const v = cssVars(scene) as Record<string, string | undefined>;
  return {
    pattern: Number(v[`--${theme}-pattern`] ?? 1),
    cut: Number(v[`--${theme}-cut`] ?? 1),
    gold: v[`--${theme}-seam`] ?? PALETTES[scene][theme].edge,
  };
};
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

  // The paper stays still while the page scrolls, so any line on it can pass
  // under a heading or a paragraph that has no card behind it. The pattern
  // stays faint, at most 1.2:1 against its own paper; a sheet's edge (gold,
  // or its line colour) at most 2.5:1 against either side of the cut; and
  // headings and body text read at 4.5:1 or better over every line. So do
  // the light theme's small grey notes; the dark papers leave no room for a
  // visible line under those (they are 4.6:1 on the bare paper).
  it.each([...SEASONS, ...SCENE_THEMES])("%s prints its patterns and cut edges quietly under text, in both themes", (scene) => {
    for (const theme of ["light", "dark"] as const) {
      const p = PALETTES[scene][theme];
      const s = printed(scene, theme);
      const strokes: string[] = [];
      p.paper.forEach((paper, i) => {
        const pattern = over(p.line[i], s.pattern, paper);
        expect(contrast(pattern, paper), `${theme} pattern ${i} on its paper`).toBeLessThanOrEqual(1.2);
        strokes.push(pattern);
        // Half of an edge lies on its own sheet, half on a sheet behind it,
        // or the sky: only the two back sheets ever reach up to the sky.
        const beyond = [...p.paper.slice(0, i), ...(i < 2 ? p.sky : [])];
        for (const edge of [s.gold, p.line[i]])
          for (const under of [paper, ...beyond]) {
            const cut = over(edge, s.cut, under);
            expect(contrast(cut, under), `${theme} edge ${edge} of sheet ${i} on ${under}`).toBeLessThanOrEqual(2.5);
            strokes.push(cut);
          }
      });
      for (const behind of strokes)
        for (const text of theme === "light" ? ["ink", "ink-2", "ink-3"] : ["ink", "ink-2"])
          expect(contrast(token(text, theme), behind), `${theme} ${text} on ${behind}`).toBeGreaterThanOrEqual(4.5);
    }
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
