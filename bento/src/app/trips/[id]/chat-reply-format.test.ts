/** Bento Man's replies are drawn with their light markdown read (bold, lists)
 *  as real elements; the traveller's own message stays exactly as typed. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ChatMessage } from "./chat";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./proposal-card", () => ({ ProposalCard: () => null }));
const { Chat } = await import("./chat");
const { ReplyText } = await import("./reply-text");

const msg = (id: string, role: ChatMessage["role"], content: string): ChatMessage => ({ id, role, content, proposal: null, status: null });

const REPLY = "Here is the breakdown:\n\n*   **Tokyo (3 nights):** A mix of the old and the new.\n*   **Kyoto (3 nights):** The heart of the trip.\n\n3. Nara\n4. Osaka";
const TYPED = "I *really* want **two** nights\n* in Kyoto";

function chatHtml(): string {
  return renderToStaticMarkup(createElement(Chat, { tripId: "t1", cityNames: {}, initial: [msg("u1", "user", TYPED), msg("a1", "assistant", REPLY)], provider: null }));
}

describe("Bento Man's reply in the chat", () => {
  const html = chatHtml();
  const reply = html.slice(html.indexOf("Here is the breakdown"));

  it("draws bold as strong and bullets as a real list, with no stars left", () => {
    expect(reply).toContain("<strong>Tokyo (3 nights):</strong>");
    expect(reply).toMatch(/<ul[^>]*><li[^>]*><strong>Tokyo/);
    expect((reply.match(/<li/g) ?? []).length).toBe(4);
    expect(reply).not.toContain("**");
    expect(reply).not.toContain("*   ");
  });

  it("keeps a numbered list's numbers", () => {
    expect(reply).toMatch(/<ol[^>]*start="3"[^>]*><li[^>]*value="3"[^>]*>Nara<\/li><li[^>]*value="4"[^>]*>Osaka<\/li><\/ol>/);
  });

  it("leaves the traveller's own message exactly as typed", () => {
    const bubble = html.match(/<p class="[^"]*bg-lacquer[^"]*">([^<]*)<\/p>/);
    expect(bubble?.[1]).toBe(TYPED);
    expect(html.indexOf("<strong>")).toBeGreaterThan(html.indexOf(TYPED));
  });
});

describe("ReplyText", () => {
  const draw = (text: string) => renderToStaticMarkup(createElement(ReplyText, { text }));

  it("shows HTML in a reply as text, never as elements", () => {
    const html = draw("Try <script>alert(1)</script> and <b>this</b>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<b>");
  });

  it("shows a link's words with no link", () => {
    const html = draw("See [the JR site](https://www.jreast.co.jp/) or [this](javascript:alert(1)).");
    expect(html).toContain("See the JR site or this.");
    expect(html).not.toMatch(/<a\b|href|javascript/);
  });

  it("makes a heading a bold line, not a heading", () => {
    const html = draw("## Day 1\nTemples.");
    expect(html).toContain("<strong>Day 1</strong>");
    expect(html).not.toMatch(/<h\d/);
  });

  it("draws a nested list inside its item, one numbered list around it", () => {
    const html = draw("1. **Tokyo**\n   * Senso-ji\n2. **Kyoto**");
    expect(html).toMatch(/<ol[^>]*><li[^>]*value="1"[^>]*><strong>Tokyo<\/strong><ul[^>]*><li[^>]*>Senso-ji<\/li><\/ul><\/li><li[^>]*value="2"[^>]*><strong>Kyoto<\/strong><\/li><\/ol>/);
  });

  it("draws a rule line as a thin rule, not a bullet or dashes", () => {
    const html = draw("Tokyo.\n* * *\nKyoto.");
    expect(html).toContain("<hr");
    expect(html).not.toMatch(/<li|\* \*/);
  });

  it("draws emphasis as em", () => {
    expect(draw("a *quiet* morning")).toContain("<em>quiet</em>");
  });
});
