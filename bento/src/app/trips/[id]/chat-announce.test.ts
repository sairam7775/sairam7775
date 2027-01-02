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
const { Chat, ChatStatus, flowNotice, replyNotice } = await import("./chat");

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

describe("replyNotice: the reply status never says a proposal waits once it doesn't", () => {
  type Status = "proposed" | "accepted" | "rejected";
  const reply = (id: string, status: Status | null) => ({ id, proposal: status ? proposal : null, status });
  const told = (id: string, withProposal: boolean) => ({ id, text: withProposal ? t.repliedWithProposal : t.replied, proposal: withProposal });
  const server = (entries: [string, Status | null][]) => new Map(entries);

  it("says nothing before a reply has finished, or after a reload", () => {
    expect(replyNotice(null, [reply("r1", "proposed")], server([["r1", "proposed"]]), false)).toBe("");
  });

  it("says a proposal waits while it does, the answer having failed included", () => {
    // A refused Accept leaves the card proposed: it still waits.
    expect(replyNotice(told("r1", true), [reply("r1", "proposed")], server([["r1", "proposed"]]), false)).toBe(t.repliedWithProposal);
  });

  it("is emptied once the proposal is accepted, not reworded, so nothing is said again", () => {
    expect(replyNotice(told("r1", true), [reply("r1", "proposed")], server([["r1", "accepted"]]), false)).toBe("");
  });

  it("is emptied once the proposal is rejected, or closed by the server", () => {
    expect(replyNotice(told("r1", true), [reply("r1", "proposed")], server([["r1", "rejected"]]), false)).toBe("");
    expect(replyNotice(told("r1", true), [reply("r1", "rejected")], server([]), false)).toBe("");
  });

  it("is emptied when the reply is no longer in the chat", () => {
    expect(replyNotice(told("r1", true), [], server([]), false)).toBe("");
  });

  it("follows a second proposal, not the first one answered", () => {
    const messages = [reply("r1", "accepted"), reply("r2", "proposed")];
    expect(replyNotice(told("r2", true), messages, server([["r1", "accepted"], ["r2", "proposed"]]), false)).toBe(t.repliedWithProposal);
    expect(replyNotice(told("r2", true), messages, server([["r1", "accepted"], ["r2", "accepted"]]), false)).toBe("");
  });

  it("keeps a reply with no proposal as it was said", () => {
    expect(replyNotice(told("r1", false), [reply("r1", null)], server([["r1", null]]), false)).toBe(t.replied);
  });

  it("reads the card's status as the card shows it (the chat's own while he answers)", () => {
    expect(replyNotice(told("r1", true), [reply("r1", "proposed")], server([["r1", "accepted"]]), true)).toBe(t.repliedWithProposal);
  });
});

describe("ChatStatus: the two lines on the page say what is still true", () => {
  const lines = (props: Partial<Parameters<typeof ChatStatus>[0]>) => {
    const html = renderToStaticMarkup(createElement(ChatStatus, { told: null, flowSaid: null, messages: [], server: new Map(), busy: false, step: null, rejected: null, ...props }));
    const text = (id: string) => html.match(new RegExp(`<p[^>]*id="${id}"[^>]*>([^<]*)</p>`))![1];
    return { replied: text("bento-man-replied"), flow: text("after-route-said") };
  };
  const card = [{ id: "r1", proposal, status: "proposed" as const }];
  const told = { id: "r1", text: t.repliedWithProposal, proposal: true };

  it("the reply status says a proposal waits while it does, and nothing once it is accepted", () => {
    expect(lines({ told, messages: card, server: new Map([["r1", "proposed"]]) }).replied).toBe(t.repliedWithProposal);
    expect(lines({ told, messages: card, server: new Map([["r1", "accepted"]]) }).replied).toBe("");
  });

  it("the chat's own line says a step while it shows, and nothing once the chat has moved on", () => {
    const said = { text: copy.chat.afterRoute.bookings.text, step: "bookings" as const };
    expect(lines({ flowSaid: said, step: "bookings" }).flow).toBe(copy.chat.afterRoute.bookings.text);
    expect(lines({ flowSaid: said, step: "places" }).flow).toBe("");
  });
});

describe("flowNotice: the chat's own line holds its words only while they are on screen", () => {
  const a = copy.chat.afterRoute;

  it("says a step while that step shows", () => {
    expect(flowNotice({ text: a.dates.text, step: "dates" }, { step: "dates", rejected: null })).toBe(a.dates.text);
  });

  it("is emptied once the chat has moved on to a step the focus read instead", () => {
    expect(flowNotice({ text: a.bookings.text, step: "bookings" }, { step: "places", rejected: null })).toBe("");
  });

  it("is emptied once the steps have gone (a message sent, Bento Man answering)", () => {
    expect(flowNotice({ text: a.places.text, step: "places" }, { step: null, rejected: null })).toBe("");
  });

  it("says the line under a rejected card only while that card is the last thing in the chat", () => {
    const said = { text: copy.chat.afterReject.route, rejected: "r1" };
    expect(flowNotice(said, { step: null, rejected: "r1" })).toBe(copy.chat.afterReject.route);
    expect(flowNotice(said, { step: null, rejected: null })).toBe("");
    expect(flowNotice(said, { step: null, rejected: "r2" })).toBe("");
  });

  it("says nothing when nothing was said", () => {
    expect(flowNotice(null, { step: "dates", rejected: null })).toBe("");
  });
});
