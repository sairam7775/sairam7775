import type { Proposal } from "@/lib/bento-man/diff";
import { copy } from "@/copy";

/** What /api/chat streams for one turn (route.ts). */
export type ChatStreamEvent =
  /** First: the ids this turn's two messages are saved under. */
  | { type: "start"; messageId: string; replyId: string }
  | { type: "text"; delta: string }
  | { type: "tool"; name: string; phase: "start" | "end"; ok: boolean }
  /** Replaces everything streamed so far. Sent when a model call is refused,
   *  before the reply is saved, so a failed save can't leave refused text
   *  on screen. */
  | { type: "replace"; text: string }
  | { type: "done"; messageId: string | null; text: string; proposal: Proposal | null }
  | { type: "error"; message: string };

/** The reply on screen after one event, before "done" settles it. */
export function nextContent(content: string, ev: ChatStreamEvent): string {
  if (ev.type === "text") return content + ev.delta;
  if (ev.type === "replace") return ev.text;
  if (ev.type === "tool" && ev.phase === "end" && content) return `${content}\n\n`;
  return content;
}

/** What a screen reader is told about one event: only that the reply has
 *  finished (and whether it brought a proposal), once, never a word of it
 *  while it streams in. */
export function doneNotice(ev: ChatStreamEvent): string | null {
  if (ev.type !== "done") return null;
  return ev.proposal ? copy.chat.repliedWithProposal : copy.chat.replied;
}

/** The reply stopped before its end: the network went, or the server did.
 *  It may still be finished and saved on the server. */
export class CutOffError extends Error {
  constructor() {
    super("cut off");
    this.name = "CutOffError";
  }
}

/** Reads one turn to its end, handing on each event. Returns only after
 *  "done": a stream that just stops is a `CutOffError`, never a finished
 *  reply (after "done", how the connection ends doesn't matter). Bento's own "error" event is thrown with its words. */
export async function readTurn(body: ReadableStream<Uint8Array>, onEvent: (ev: ChatStreamEvent) => void): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;
  for (;;) {
    const { value, done } = await reader.read().catch(() => {
      if (finished) return { value: undefined, done: true };
      throw new CutOffError();
    });
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf("\n\n")) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 2);
      if (!line.startsWith("data: ")) continue;
      let ev: ChatStreamEvent;
      try {
        ev = JSON.parse(line.slice(6)) as ChatStreamEvent;
      } catch {
        throw new CutOffError();
      }
      if (ev.type === "error") throw new Error(ev.message);
      onEvent(ev);
      if (ev.type === "done") finished = true;
    }
  }
  if (!finished) throw new CutOffError();
}

interface Said {
  id: string;
  role: "user" | "assistant";
  content: string;
}

/** A turn that broke off: what was asked and the part of the reply that
 *  came ("" when none did), under the ids the server saves them with. */
export interface Unfinished<M extends Said> {
  user: M;
  reply: M;
}

/** The server's messages, with a turn that broke off kept in its place.
 *  Once the server has the reply itself, that is shown instead
 *  (`finished`). Told by its id: "Re-plan this day" and an earlier reply
 *  that finished late are messages of Bento Man's too. */
export function withUnfinished<M extends Said>(saved: M[], { user, reply }: Unfinished<M>): { messages: M[]; finished: boolean } {
  if (saved.some((m) => m.id === reply.id)) return { messages: saved, finished: true };
  if (!reply.content) return { messages: saved, finished: false };
  const asked = saved.findIndex((m) => m.id === user.id);
  if (asked < 0) return { messages: [...saved, user, reply], finished: false };
  return { messages: [...saved.slice(0, asked + 1), reply, ...saved.slice(asked + 1)], finished: false };
}
