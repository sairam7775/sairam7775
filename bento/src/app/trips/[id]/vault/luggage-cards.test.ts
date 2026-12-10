/** The luggage cards on Bookings, rendered to static HTML. */
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import type { LuggageNote } from "@/lib/vault/luggage";

vi.mock("./actions", () => ({ dismissGap: vi.fn(), restoreGap: vi.fn() }));

const { LuggageCards } = await import("./luggage-cards");
const { DismissedGaps } = await import("./gap-cards");

const note = (date: string, title: string): LuggageNote => ({ key: "luggage:kyoto-city:hiroshima-city", date, title, detail: `Detail of ${title}` });
const one = note("2026-11-27", "Kyoto → Hiroshima, 27 Nov: got a big case?");
const two = note("2026-12-03", "Kyoto → Hiroshima, 3 Dec: got a big case?");

const cards = (notes: LuggageNote[]) => renderToStaticMarkup(createElement(LuggageCards, { tripId: "t1", notes }));
const keysOf = (el: ReactElement | null) => ((el?.props as { children: ReactElement[] }).children).map((c) => c.key);

afterEach(() => vi.restoreAllMocks());

describe("LuggageCards", () => {
  it("links to the guide", () => {
    const link = cards([one]).match(/<a [^>]*>[^<]*<\/a>/)?.[0] ?? "";
    expect(link).toContain('href="/guides/luggage"');
    expect(link).toContain(">Show me how<");
    expect(link).not.toContain("target=");
  });

  it("shows the note under a label", () => {
    const html = cards([one]);
    expect(html).toContain(`<section aria-label="${copy.vault.luggage.label}"`);
    expect(html).toContain(copy.vault.severity.worth_knowing);
    expect(html).toContain(one.title);
    expect(html).toContain(one.detail);
  });

  it("dismisses by the note's key", () => {
    const html = cards([one]);
    expect(html).toMatch(/<input type="hidden" name="tripId" value="t1"\/>/);
    expect(html).toMatch(/<input type="hidden" name="gapKey" value="luggage:kyoto-city:hiroshima-city"\/>/);
    expect(html).toContain(`>${copy.vault.dismiss}</button>`);
  });

  it("shows both cards when two moves share a key", () => {
    const errors = vi.spyOn(console, "error");
    const html = cards([one, two]);
    expect(html).toContain(one.title);
    expect(html).toContain(two.title);
    // The server renderer says nothing about equal keys, so look at them.
    expect(new Set(keysOf(LuggageCards({ tripId: "t1", notes: [one, two] }))).size).toBe(2);
    expect(errors).not.toHaveBeenCalled();
  });

  it("renders nothing for no notes", () => {
    expect(cards([])).toBe("");
  });
});

describe("DismissedGaps", () => {
  it("lists a dismissed luggage note, to bring back", () => {
    const html = renderToStaticMarkup(createElement(DismissedGaps, { tripId: "t1", gaps: [{ key: "flight:none", title: "No flight yet." }, one] }));
    expect(html).toContain(copy.vault.dismissed(2));
    expect(html).toContain("No flight yet.");
    expect(html).toContain(one.title);
    expect(html).toMatch(/name="gapKey" value="luggage:kyoto-city:hiroshima-city"/);
    expect(html).toContain(copy.vault.restore);
  });
});
