/** "Add … as your own stop" swaps the search for a length field: keyboard
 *  focus goes to that field, and it is described by what Bento can't
 *  check, so a screen reader hears both. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

vi.mock("./day-actions", () => ({ addCustomStop: vi.fn(), addPlaceToDay: vi.fn(), placesForDay: vi.fn() }));
const { CustomStop } = await import("./add-place");

const ad = copy.day.addPlace;
const html = renderToStaticMarkup(createElement(CustomStop, { name: "Grandma's cafe", pending: false, onAdd: () => {}, onBack: () => {} }));
const select = html.match(/<select[^>]*>/)![0];

describe("your own stop's length field", () => {
  it("takes focus when it appears, so focus doesn't fall back to the page", () => {
    expect(select).toMatch(/\bautofocus=""/);
  });

  it("is described by the note that Bento can't check the place", () => {
    const describedBy = select.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(describedBy).toBeTruthy();
    const note = html.match(new RegExp(`<p[^>]*id="${describedBy}"[^>]*>([^<]*)</p>`));
    expect(note?.[1]).toBe(renderToStaticMarkup(createElement("i", null, ad.custom.cantCheck("Grandma's cafe"))).slice(3, -4));
  });

  it("keeps its visible label", () => {
    const id = select.match(/id="([^"]+)"/)![1];
    expect(html).toContain(`for="${id}"`);
    expect(html).toContain(ad.custom.lengthLabel);
  });
});
