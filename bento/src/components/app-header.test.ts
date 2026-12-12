/** The way to the guides: general help for anyone, so every page's header
 *  has it, signed in or not. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(auth)/actions", () => ({ signOut: async () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [] }) }));

import { copy } from "@/copy";
import { AppHeader } from "./app-header";
import Home from "@/app/page";

const guidesLink = (html: string) => html.match(/<a[^>]*href="\/guides"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? null;

describe("the guides link", () => {
  it("is in the signed-in header, named on every screen size", () => {
    const link = guidesLink(renderToStaticMarkup(createElement(AppHeader)));
    expect(link).not.toBeNull();
    expect(link).toContain(copy.common.guides);
  });

  it("shows its word on phones where there's room: the trips list has no back link", () => {
    const link = guidesLink(renderToStaticMarkup(createElement(AppHeader)))!;
    expect(link).not.toContain("<svg");
    expect(link).not.toMatch(/sr-only/);
  });

  it("stays beside a back link as a book on phones, still named for screen readers", () => {
    const html = renderToStaticMarkup(createElement(AppHeader, { back: { href: "/trips", label: "Trips" } }));
    const link = guidesLink(html)!;
    expect(link).toContain("<svg");
    expect(link).toMatch(new RegExp(`<span class="sr-only sm:not-sr-only">${copy.common.guides}</span>`));
  });

  it("is on the home page for a visitor who isn't signed in", async () => {
    const html = renderToStaticMarkup(await Home({ searchParams: Promise.resolve({}) } as Parameters<typeof Home>[0]));
    const link = guidesLink(html);
    expect(link).not.toBeNull();
    expect(link).toContain(copy.common.guides);
  });
});
