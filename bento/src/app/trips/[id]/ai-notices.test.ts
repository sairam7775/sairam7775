/** Before anything is sent, the page says it goes to an AI: the chat (on
 *  the plan, the Bookings page and the phone sheet, which all show <Chat>)
 *  labels Bento Man as one in his empty conversation, and "Read it" carries
 *  its note. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./actions", () => ({}));
vi.mock("./vault/actions", () => ({ saveBooking: vi.fn(), dismissGap: vi.fn(), restoreGap: vi.fn() }));
const { Chat } = await import("./chat");
const { TripChat } = await import("./trip-chat");
const { BookingForm } = await import("./vault/booking-form");

const chat = (provider: "gemini" | "anthropic" | null) =>
  renderToStaticMarkup(createElement(TripChat, null, createElement(Chat, { tripId: "t1", cityNames: {}, initial: [], provider })));
const text = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&");

describe("Bento Man's empty chat", () => {
  it("names him as an AI guide in the heading the phone sheet is labelled by", () => {
    const heading = chat("gemini").match(/<h2 id="bento-man-title"[^]*?<\/h2>/)?.[0] ?? "";
    expect(text(heading)).toContain(copy.chat.name);
    expect(text(heading)).toContain(copy.chat.aiLabel);
  });

  it("says, before any message, where his facts and his words come from, with this deployment's company", () => {
    for (const provider of ["gemini", "anthropic", null] as const) expect(text(chat(provider))).toContain(copy.chat.trust(provider));
    expect(text(chat("gemini"))).toContain("Google (Gemini)");
  });

  it("links to the privacy page's section about him", () => {
    expect(chat("gemini")).toMatch(new RegExp(`<a[^>]*href="/privacy#bentoMan"[^>]*>${copy.chat.trustLink}</a>`));
  });
});

describe("Read it", () => {
  it("is described by the note beside it, which says what is sent and to whom", () => {
    const html = renderToStaticMarkup(createElement(BookingForm, { heading: null, tripId: "t1", cities: [], defaultType: "accommodation" }));
    const button = html.match(/<button[^>]*>(?:(?!<\/button>)[^])*?<\/button>/g)!.find((b) => text(b) === copy.vault.form.read)!;
    const id = button.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    const note = html.match(new RegExp(`<[a-z]+ id="${id}"[^>]*>([^<]*)<`))?.[1];
    expect(text(note ?? "")).toBe(copy.vault.form.readNote);
  });
});
