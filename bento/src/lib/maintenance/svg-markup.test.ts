import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { MascotStill } from "@/components/mascot/still";
import { BentoMark } from "@/components/logo";
import { FIGURES } from "@/components/mascot/moods";
import type { FigureKey } from "@/components/mascot/types";
import { svgMarkup } from "./svg-markup";

describe("svgMarkup", () => {
  it("draws every still of Bento Man exactly as React does", () => {
    for (const figure of Object.keys(FIGURES) as FigureKey[]) {
      const el = MascotStill({ figure, size: 120 });
      expect(svgMarkup(el), figure).toBe(renderToStaticMarkup(el));
    }
  });
  it("draws the mark as React does", () => {
    const el = BentoMark({ size: 30 });
    expect(svgMarkup(el)).toBe(renderToStaticMarkup(el));
  });
  it("escapes attribute values", () => {
    expect(svgMarkup(createElement("text", { x: '"><script>' }, "<b>"))).toBe('<text x="&quot;>&lt;script>">&lt;b></text>');
  });
  it("refuses components, so nothing is silently left out", () => {
    expect(() => svgMarkup(createElement(() => null))).toThrow();
  });
});
