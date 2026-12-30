/** A screen reader hears once that Bento Man's reply has finished: from a
 *  polite status outside the transcript (which is busy while he answers),
 *  never word by word as the reply streams in. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import type { Proposal } from "@/lib/bento-man/diff";
import { doneNotice, type ChatStreamEvent } from "./chat-stream";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./proposal-card", () => ({ ProposalCard: () => null }));
const { Chat } = await import("./chat");

const t = copy.chat;
const proposal = { days: [], route: null, dates: null } as unknown as Proposal;

describe("doneNotice", () => {
  it("says nothing while the reply is still coming", () => {
    const streaming: ChatStreamEvent[] = [
      { type: "start", messageId: "m1", replyId: "r1" },
      { type: "text", delta: "Gion is " },
      { type: "tool", name: "plan_days", phase: "start", ok: true },
      { type: "tool", name: "plan_days", phase: "end", ok: true },
      { type: "replace", text: "Gion is best after dark." },
    ];
    for (const ev of streaming) expect(doneNotice(ev)).toBeNull();
  });

  it("says once that he has replied, and whether there is a proposal to answer", () => {
    expect(doneNotice({ type: "done", messageId: "r1", text: "Gion is best after dark.", proposal: null })).toBe(t.replied);
    expect(doneNotice({ type: "done", messageId: "r1", text: "Here you go.", proposal })).toBe(t.repliedWithProposal);
  });
});

describe("the chat's reply status", () => {
  const html = renderToStaticMarkup(createElement(Chat, { tripId: "t1", cityNames: {}, initial: [], provider: null }));
  const transcript = html.indexOf('aria-busy="false"');
  const status = html.match(/<p[^>]*id="bento-man-replied"[^>]*>([^<]*)<\/p>/);

  it("is a polite status, empty until a reply finishes", () => {
    expect(status).not.toBeNull();
    expect(status![0]).toContain('role="status"');
    expect(status![0]).toContain('aria-live="polite"');
    expect(status![1]).toBe("");
  });

  it("sits outside the transcript, which is marked busy while he answers", () => {
    expect(transcript).toBeGreaterThan(-1);
    // Where the transcript's own <div> closes.
    const tags = /<\/?div\b/g;
    tags.lastIndex = html.lastIndexOf("<div", transcript);
    let depth = 0;
    let end = -1;
    for (let m = tags.exec(html); m; m = tags.exec(html)) {
      depth += m[0] === "<div" ? 1 : -1;
      if (depth === 0) { end = m.index; break; }
    }
    expect(end).toBeGreaterThan(transcript);
    expect(html.indexOf('id="bento-man-replied"')).toBeGreaterThan(end);
  });
});
