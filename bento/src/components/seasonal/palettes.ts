import type { Background } from "./season";

/** A background's colours for one theme. The scenes use their own palette,
 *  the one exception to "tokens, not hex". */
export type Palette = {
  /** Top and bottom of the sky. */
  sky: string[];
  /** The sun or moon (the festival's fireworks), where a scene has one. */
  disc: string | null;
  /** The four papers, back to front, and the pattern printed on each. */
  paper: string[];
  line: string[];
  /** The gold edge of a cut. */
  edge: string;
  /** A named scene's own subject: snow, torii, lanterns, lit windows. */
  art: [string, string] | null;
};

/** Light papers stay pale and dark ones deep, so text in every ink reads at
 *  4.5:1 or better straight on top of them (palettes.test.ts). */
export const PALETTES: Record<Background, { light: Palette; dark: Palette }> = {
  spring: {
    light: { sky: ["#feeff5", "#fff4e8"], disc: "#ffd9b8", paper: ["#ffebf6", "#e4f2e1", "#ffe2e8", "#d9f0dc"], line: ["#f1c8de", "#bfdbb8", "#f7bec9", "#afdab6"], edge: "#c59a4e", art: null },
    dark: { sky: ["#241225", "#391b2d"], disc: "#f3e6d3", paper: ["#3d1d33", "#1d382c", "#54263d", "#244534"], line: ["#5e3350", "#2c5544", "#773c59", "#35634b"], edge: "#c9a765", art: null },
  },
  summer: {
    light: { sky: ["#e5f8f9", "#fcf7e4"], disc: "#f79a7d", paper: ["#e1f8ed", "#d9f4f3", "#d8f0fa", "#d4edff"], line: ["#b4e2cd", "#a6dedd", "#a8d8ec", "#a6d4f5"], edge: "#c59a4e", art: null },
    dark: { sky: ["#031b28", "#022b33"], disc: "#f1e8cf", paper: ["#0e3127", "#06393c", "#0d3d51", "#1a3f63"], line: ["#1c4e3f", "#10565a", "#1b5a74", "#2d5b88"], edge: "#c9a765", art: null },
  },
  autumn: {
    light: { sky: ["#fdf4e7", "#ffefdc"], disc: "#f2a66b", paper: ["#fef0d4", "#ffe8d6", "#ffe4d8", "#ffe1db"], line: ["#ecd3a0", "#f3c8a6", "#f6c2ac", "#f6bdb3"], edge: "#c59a4e", art: null },
    dark: { sky: ["#281310", "#3a1e11"], disc: "#f4dcae", paper: ["#38260f", "#4a2716", "#582720", "#60292f"], line: ["#583e1d", "#6d3d27", "#7d3d34", "#853f47"], edge: "#c9a765", art: null },
  },
  winter: {
    light: { sky: ["#ebf1f4", "#fcf6ed"], disc: "#f3b49a", paper: ["#e8f4f9", "#e1f0f8", "#ddeefa", "#daebfb"], line: ["#bbdcea", "#b4d8eb", "#b1d5ee", "#aed2f1"], edge: "#c59a4e", art: null },
    dark: { sky: ["#0d152a", "#1a2342"], disc: "#f0e6cf", paper: ["#212845", "#252f53", "#27355f", "#283a69"], line: ["#374169", "#3b4977", "#3d5084", "#3d5590"], edge: "#c9a765", art: null },
  },
  tsuyu: {
    light: { sky: ["#e8edf5", "#f3f0fa"], disc: null, paper: ["#ecf2ff", "#f0eafe", "#deedfd", "#f3e2f7"], line: ["#c9d5f6", "#d7caf2", "#b4d3f3", "#e0c1e7"], edge: "#c59a4e", art: null },
    dark: { sky: ["#171628", "#1f2439"], disc: null, paper: ["#242840", "#37294d", "#223956", "#4d3054"], line: ["#3a4164", "#534171", "#35547b", "#6d4875"], edge: "#c9a765", art: null },
  },
  fuji: {
    light: { sky: ["#efeafa", "#ffecdc"], disc: "#f79a7d", paper: ["#e8f2ff", "#e4eeff", "#ddeef9", "#d9edf5"], line: ["#c2d7fc", "#bed3f7", "#afd6ed", "#a9d5e7"], edge: "#c59a4e", art: ["#ffffff", "#dfe5f4"] },
    dark: { sky: ["#14152f", "#361e3b"], disc: "#f2dcc0", paper: ["#1a274f", "#2f2e4a", "#1e3a56", "#12415e"], line: ["#2f4073", "#48466e", "#30557a", "#235e83"], edge: "#c9a765", art: ["#3d4a80", "#333f70"] },
  },
  night: {
    light: { sky: ["#f1e7f4", "#ffebdf"], disc: "#f6b48c", paper: ["#f5effb", "#edecfa", "#f4e6f2", "#f1e7de"], line: ["#dfceec", "#d1cdef", "#e2c5df", "#e2c7b2"], edge: "#c59a4e", art: ["#f0b765", "#e8cfa6"] },
    dark: { sky: ["#191127", "#3d1d33"], disc: "#f2e3c4", paper: ["#2e243f", "#2f2e4a", "#432f48", "#4e3632"], line: ["#493b61", "#48466e", "#634769", "#714e47"], edge: "#c9a765", art: ["#704913", "#5c3c4b"] },
  },
  matsuri: {
    light: { sky: ["#e8eafa", "#fff0e5"], disc: "#d9573f", paper: ["#edf1ff", "#fde8e7", "#e1ecfe", "#fde2df"], line: ["#ccd4f8", "#f2c5c4", "#bcd0f5", "#f2bfba"], edge: "#c59a4e", art: ["#f69a86", "#e8b95a"] },
    dark: { sky: ["#12122e", "#241d41"], disc: "#f3c56a", paper: ["#242549", "#4d2227", "#233661", "#60292b"], line: ["#3c3e6d", "#71383d", "#385087", "#854042"], edge: "#c9a765", art: ["#8c3019", "#6c4c02"] },
  },
  shrine: {
    light: { sky: ["#eff6ea", "#fef4df"], disc: "#f5c48c", paper: ["#e8f6ea", "#dff3e7", "#e0f1e0", "#f5e6da"], line: ["#bfe0c5", "#b4ddc4", "#b9dab8", "#e6c6ad"], edge: "#c59a4e", art: ["#f89981", "#e1a286"] },
    dark: { sky: ["#071d16", "#182a1c"], disc: "#f1e6c8", paper: ["#163123", "#16392b", "#224028", "#513629"], line: ["#264d39", "#265743", "#345d3e", "#744d3c"], edge: "#c9a765", art: ["#8f2b14", "#2a1a1a"] },
  },
};

/** How strongly each theme prints the patterns: an opacity over the paper,
 *  gently softened so the paper stays quiet beside text. The gold edges,
 *  shadows and subjects print at full strength. */
export const PATTERN: Record<"light" | "dark", number> = { light: 0.75, dark: 0.6 };

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The dark theme's halo behind text that sits straight on the backdrop
 *  (globals.css, "Text halo"): the deepest of the scene's sky and papers, so
 *  it reads as the night paper wiping the lines from around each letter. The
 *  light theme's halo is the page colour itself: a pale scene colour tints
 *  grey text where it meets a paper of another hue (Fuji's blue on its peach
 *  sky), while the warm page white passes for the paper everywhere. */
export function nightHalo(p: Palette): string {
  return [...p.sky, ...p.paper].sort((x, y) => lum(x) - lum(y))[0];
}

const flat = (p: Palette, pattern: number): Record<string, string> => ({
  sky0: p.sky[0],
  sky1: p.sky[1],
  disc: p.disc ?? "transparent",
  ...Object.fromEntries(p.paper.map((c, i) => [`paper${i}`, c])),
  ...Object.fromEntries(p.line.map((c, i) => [`line${i}`, c])),
  edge: p.edge,
  art0: p.art?.[0] ?? "transparent",
  art1: p.art?.[1] ?? "transparent",
  pattern: String(pattern),
});

/** Both themes' colours as CSS variables, for the backdrop's style.
 *  globals.css points --bg-* at --light-* or --dark-*, so changing the theme
 *  recolours the scene without any script. */
export function cssVars(scene: Background): Record<string, string> {
  const { light, dark } = PALETTES[scene];
  return Object.fromEntries([
    ...Object.entries(flat(light, PATTERN.light)).map(([k, v]) => [`--light-${k}`, v]),
    ...Object.entries(flat(dark, PATTERN.dark)).map(([k, v]) => [`--dark-${k}`, v]),
  ]);
}

/** The scene's night halo as a CSS variable for the page root
 *  (background.tsx sets it while the scene shows). */
export function haloVars(scene: Background): Record<string, string> {
  return { "--dark-halo": nightHalo(PALETTES[scene].dark) };
}
