/** A how-to page's picture: one base and its moving layers, all the same
 *  size so they line up, announced once. The motion is CSS, so the rules
 *  that keep it safe (reduced motion, nothing hidden at rest) are checked
 *  in globals.css. */
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Scene } from "./scene";

const html = renderToStaticMarkup(createElement(Scene, {
  name: "luggage-size",
  alt: "Bento Man measures a case",
  width: 1280,
  height: 720,
  layers: [{ file: "tape.webp", motion: "rise" }, { file: "bento-man.webp", motion: "lean" }],
}));
const images = html.match(/<img[^>]*>/g) ?? [];

describe("scene", () => {
  it("renders the base and each layer at the same size", () => {
    expect(images.map((img) => img.match(/src="([^"]*)"/)?.[1])).toEqual([
      "/guides/luggage-size/base.webp",
      "/guides/luggage-size/tape.webp",
      "/guides/luggage-size/bento-man.webp",
    ]);
    for (const img of images) {
      expect(img).toContain('width="1280"');
      expect(img).toContain('height="720"');
    }
    expect(images[1]).toContain("scene-rise");
    expect(images[2]).toContain("scene-lean");
  });

  it("names the picture once", () => {
    expect(html.match(/role="img"/g)).toHaveLength(1);
    expect(html.match(/aria-label="Bento Man measures a case"/g)).toHaveLength(1);
    for (const img of images) expect(img).toContain('alt=""');
  });

  it("is at rest until a script starts it", () => {
    expect(html).not.toContain("data-play");
  });
});

describe("scene motion", () => {
  const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
  const reduced = css.match(/@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\n\}/)?.[0] ?? "";

  it.each(["rise", "roll", "slide", "lean", "wave"])("%s plays only once started, once, and never under reduced motion", (motion) => {
    const rules = [...css.matchAll(new RegExp(`^(.*\\.scene-${motion}\\b.*)\\{([^}]*)\\}`, "gm"))].filter(([rule]) => !reduced.includes(rule));
    expect(rules).toHaveLength(1);
    // :where keeps it as weak as the reduced-motion rule, which comes later.
    expect(rules[0][1].trim()).toBe(`:where([data-play]) .scene-${motion}`);
    expect(rules[0][2]).toMatch(/animation:[^;]* 1 both;/);
    expect(reduced).toMatch(new RegExp(`\\.scene-${motion}\\b[^{}]*\\{ animation: none; \\}`));
  });

  it("ends every motion on the resting picture", () => {
    for (const motion of ["rise", "roll", "slide", "lean", "wave"]) {
      const frames = css.match(new RegExp(`@keyframes scene-${motion} \\{[\\s\\S]*?\\n\\}`))?.[0] ?? "";
      expect(frames, motion).toMatch(/(to|100%) \{ (transform|clip-path): (none|inset\(0\)); \}/);
    }
  });
});
