import type { Proposal } from "@/lib/bento-man/diff";

/** What /api/chat streams for one turn (route.ts). */
export type ChatStreamEvent =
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
 *  reply. Bento's own "error" event is thrown with its words. */
export async function readTurn(body: ReadableStream<Uint8Array>, onEvent: (ev: ChatStreamEvent) => void): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;
  for (;;) {
    const { value, done } = await reader.read().catch(() => { throw new CutOffError(); });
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

/** A turn that broke off: what was asked, the part of the reply that came,
 *  and the ids of the messages from before it. */
export interface Unfinished<M extends Said> {
  user: M;
  reply: M;
  known: ReadonlySet<string>;
}

/** The server's messages, with a turn that broke off kept at the end. Once
 *  the server has a reply to it, that is shown instead (`finished`). */
export function withUnfinished<M extends Said>(saved: M[], cut: Unfinished<M>): { messages: M[]; finished: boolean } {
  if (saved.some((m) => m.role === "assistant" && !cut.known.has(m.id))) return { messages: saved, finished: true };
  const last = saved.at(-1);
  const kept = last?.role === "user" && !cut.known.has(last.id) && last.content === cut.user.content;
  return { messages: [...saved, ...(kept ? [] : [cut.user]), cut.reply], finished: false };
}
