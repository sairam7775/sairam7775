/** A move's "Add a booking" opens the form with both its cities chosen, so
 *  the saved booking clears that card and no other. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Gap } from "@/lib/vault/gaps";

vi.mock("./actions", () => ({ saveBooking: vi.fn(), dismissGap: vi.fn(), restoreGap: vi.fn() }));
const { BookingForm } = await import("./booking-form");
const { GapCard } = await import("./gap-cards");
const { copy } = await import("@/copy");

const cities = [{ id: "tokyo-city", name: "Tokyo" }, { id: "sapporo", name: "Sapporo" }];
const chosen = (html: string, id: string) => {
  const select = html.match(new RegExp(`<select id="${id}"[^]*?</select>`))?.[0] ?? "";
  return select.match(/<option value="([^"]*)" selected=""/)?.[1];
};
const form = (over: object) => renderToStaticMarkup(createElement(BookingForm, { heading: null, tripId: "t1", cities, defaultType: "flight", defaultDate: "2027-05-12", ...over }));

describe("the booking form from a move's card", () => {
  it("carries both cities in the link", () => {
    const gap: Gap = { key: "move:tokyo-city:sapporo", severity: "worth_knowing", title: "x", detail: "y", date: "2027-05-12", bookingType: "flight", actions: [{ label: "Add a booking", kind: "add_booking", hint: "flight", fromCityId: "tokyo-city", toCityId: "sapporo" }] };
    expect(renderToStaticMarkup(createElement(GapCard, { gap, tripId: "t1" }))).toContain("add=flight&amp;on=2027-05-12&amp;from=tokyo-city&amp;to=sapporo#add-booking");
  });

  it("starts with them chosen, and with none for any other card or an unknown city", () => {
    const html = form({ defaultFromCityId: "tokyo-city", defaultToCityId: "sapporo" });
    expect([chosen(html, "cityId"), chosen(html, "toCityId")]).toEqual(["tokyo-city", "sapporo"]);
    for (const over of [{}, { defaultFromCityId: "nowhere", defaultToCityId: "nowhere" }]) expect([chosen(form(over), "cityId"), chosen(form(over), "toCityId")]).toEqual(["", ""]);
  });
});

describe("the booking form's first choice", () => {
  it("asks what it is before anything else, so a kind chosen for you (the chat's flight) is the first thing seen", () => {
    const html = form({});
    const kind = html.indexOf(`>${copy.vault.form.kind}</label>`);
    const paste = html.indexOf(`>${copy.vault.form.paste}</label>`);
    expect(kind).toBeGreaterThan(-1);
    expect(paste).toBeGreaterThan(kind);
    expect(html).toMatch(/aria-pressed="true"[^>]*>Flight</);
  });
});
