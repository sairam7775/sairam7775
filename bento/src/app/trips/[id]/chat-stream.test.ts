/** A reply that stops before its end is never taken for a finished one, and
 *  what had arrived stays on screen. */
import { describe, expect, it } from "vitest";
import { CutOffError, readTurn, withUnfinished, type ChatStreamEvent } from "./chat-stream";

const bytes = (s: string) => new TextEncoder().encode(s);
const line = (ev: ChatStreamEvent) => `data: ${JSON.stringify(ev)}\n\n`;
const text = (delta: string) => line({ type: "text", delta });
const done = line({ type: "done", messageId: "m1", text: "Kyoto suits you.", proposal: null });
const body = (parts: (string | Uint8Array)[], fail?: Error) => new ReadableStream<Uint8Array>({
  start(c) {
    for (const p of parts) c.enqueue(typeof p === "string" ? bytes(p) : p);
    if (!fail) c.close();
  },
  pull(c) { if (fail) c.error(fail); },
});
const read = async (stream: ReadableStream<Uint8Array>) => {
  const seen: ChatStreamEvent[] = [];
  const end = await readTurn(stream, (ev) => seen.push(ev)).then(() => "finished", (e: unknown) => e);
  return { seen, end };
};

describe("readTurn", () => {
  it("finishes with the reply's own end, wherever the pieces split", async () => {
    const all = bytes(text("Kyoto · 京都 ") + done);
    const { seen, end } = await read(body([all.slice(0, 40), all.slice(40, 41), all.slice(41)]));
    expect(end).toBe("finished");
    expect(seen.map((e) => e.type)).toEqual(["text", "done"]);
    expect(seen[0]).toMatchObject({ delta: "Kyoto · 京都 " });
  });

  it.each<[string, ReadableStream<Uint8Array>]>([
    ["just stops", body([text("Kyoto ")])],
    ["stops inside an event", body([text("Kyoto "), done.slice(0, 20)])],
    ["loses the network", body([text("Kyoto ")], new TypeError("network error"))],
    ["never says anything", body([])],
    ["garbles an event", body([text("Kyoto "), "data: {oops\n\n", done])],
  ])("is cut off when it %s", async (_, stream) => {
    expect((await read(stream)).end).toBeInstanceOf(CutOffError);
  });

  it("is finished once its end has come, whatever the connection does next", async () => {
    expect((await read(body([text("Kyoto "), done], new TypeError("network error")))).end).toBe("finished");
  });

  it("passes on Bento's own error, in its own words", async () => {
    const { end } = await read(body([text("Kyoto "), line({ type: "error", message: "Too busy." })]));
    expect(end).not.toBeInstanceOf(CutOffError);
    expect(end).toMatchObject({ message: "Too busy." });
  });
});

describe("withUnfinished", () => {
  const msg = (id: string, role: "user" | "assistant", content: string) => ({ id, role, content });
  const old = [msg("1", "user", "Hello"), msg("2", "assistant", "Hi")];
  const asked = msg("9", "user", "Where first?");
  const cut = { user: asked, reply: msg("10", "assistant", "Kyoto ") };
  const replan = msg("11", "assistant", "Here is Friday again.");

  it("keeps the message and the part that arrived when the server has neither", () => {
    expect(withUnfinished(old, cut)).toEqual({ messages: [...old, asked, cut.reply], finished: false });
  });
  it("doesn't show the message twice when the server kept it", () => {
    expect(withUnfinished([...old, asked], cut)).toEqual({ messages: [...old, asked, cut.reply], finished: false });
  });
  it("shows the message again when it only reads like an earlier one", () => {
    const same = [...old, msg("3", "user", "Where first?")];
    expect(withUnfinished(same, cut).messages).toEqual([...same, asked, cut.reply]);
  });
  it("shows the whole reply once the server has it", () => {
    const saved = [...old, asked, msg("10", "assistant", "Kyoto suits you."), replan];
    expect(withUnfinished(saved, cut)).toEqual({ messages: saved, finished: true });
  });
  it("doesn't take another message of Bento Man's for the reply", () => {
    // "Re-plan this day", or an earlier reply that finished late.
    expect(withUnfinished([...old, asked, replan], cut)).toEqual({ messages: [...old, asked, cut.reply, replan], finished: false });
  });
  it("shows no empty reply when nothing had arrived, and still knows the reply when it comes", () => {
    const silent = { user: asked, reply: msg("10", "assistant", "") };
    expect(withUnfinished([...old, asked], silent)).toEqual({ messages: [...old, asked], finished: false });
    expect(withUnfinished([...old, asked, msg("10", "assistant", "Kyoto.")], silent).finished).toBe(true);
  });
});
