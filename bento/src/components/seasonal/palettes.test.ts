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
