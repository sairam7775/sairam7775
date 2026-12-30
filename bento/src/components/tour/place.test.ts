import { describe, expect, it } from "vitest";
import { cardFrame, naturalHeight, placeCard } from "./place";

const vw = 400;
const vh = 800;
const H = 190;

describe("placeCard", () => {
  it("goes below a short target near the top", () => {
    expect(placeCard({ top: 100, left: 20, width: 200, height: 50 }, H, 360, vw, vh).top).toBe(100 + 50 + 8 + 14);
  });
  it("goes above a target near the bottom", () => {
    expect(placeCard({ top: 600, left: 20, width: 200, height: 100 }, H, 360, vw, vh).top).toBe(600 - 8 - 14 - H);
  });
  it("stays on screen for a target almost the viewport's height", () => {
    // The trip page's chat panel, centred by scrollIntoView.
    const { top } = placeCard({ top: 30, left: 0, width: 400, height: 740 }, H, 376, vw, vh);
    expect(top).toBeGreaterThanOrEqual(12);
    expect(top + H).toBeLessThanOrEqual(vh - 12);
  });
  it("keeps the card inside the sides", () => {
    expect(placeCard({ top: 100, left: 380, width: 10, height: 10 }, H, 360, vw, vh).left).toBe(vw - 360 - 12);
  });
});

describe("cardFrame", () => {
  // A phone turned on its side: 568×320, and the card about 290 px tall.
  it("centres a step with nothing to point at in the viewport it is in now", () => {
    const f = cardFrame(null, H, 568, 320);
    expect(f.width).toBe(360);
    expect(f.left).toBe((568 - 360) / 2);
    expect(f.top).toBe((320 - H) / 2);
  });

  it("keeps every button on screen when the card is taller than the viewport: it scrolls inside", () => {
    for (const box of [null, { top: 40, left: 20, width: 200, height: 60 }]) {
      const f = cardFrame(box, 290, 568, 260);
      expect(f.maxHeight).toBe(260 - 24);
      expect(f.top).toBeGreaterThanOrEqual(12);
      expect(f.top + Math.min(290, f.maxHeight)).toBeLessThanOrEqual(260 - 12);
    }
  });

  it("leaves a card that fits as tall as it is", () => {
    expect(cardFrame(null, H, vw, vh).maxHeight).toBeGreaterThanOrEqual(H);
  });

  it("is never wider than the viewport", () => {
    expect(cardFrame(null, H, 320, 568).width).toBe(320 - 24);
  });
});

describe("naturalHeight", () => {
  it("is the card's full height even while the window squeezes it and its words scroll", () => {
    // Squeezed to 296 px, its words area shows 196 of 290 px.
    expect(naturalHeight({ offsetHeight: 296 }, { clientHeight: 196, scrollHeight: 290 })).toBe(390);
  });

  it("is its own height when nothing scrolls", () => {
    expect(naturalHeight({ offsetHeight: 290 }, { clientHeight: 190, scrollHeight: 190 })).toBe(290);
  });
});
