/** One turn of Bento Man: the traveller says something, the model picks
 *  tools, the engine answers, the model narrates. Streams the prose as it
 *  arrives and returns the proposal the turn produced, if any.
 *
 *  Prompt caching (§09): the system prompt and tool list are byte-stable;
 *  everything that changes per turn — today's date, the trip state — rides
 *  in the final user message, after the cache breakpoint. */
import { copy } from "@/copy";
import { addUsage, CHAT_INPUT_BOUND, CHAT_MAX_OUTPUT_TOKENS, costUsd, estimateInputTokens, totalUsage, ZERO_USAGE, type Usage, type UsageByModel } from "./cost";
import { ProviderCallError, type ChatProvider, type ModelMessage, type ToolResult } from "./provider";
import { buildContext } from "./context";
import type { Proposal } from "./diff";
import { clean, cleanToolResult, GuardedStream, leaksPrompt, travellerMessage } from "./guard";
import { CHANGE_TOOLS, needsNotChanged, saysNotChanged } from "./honesty";
import { SYSTEM_PROMPT } from "./prompt";
import { OutcomeUnknownError, type TripStore } from "./store";
import { runTool, TOOLS, type ToolContext } from "./tools";

export interface ChatEvents {
  onText?: (delta: string) => void;
  onTool?: (name: string, phase: "start" | "end", ok: boolean) => void;
  /** The whole reply so far, to replace what streamed: sent when a call is
   *  refused, before the reply is saved, so a failed save can't leave the
   *  refused call's text on screen. */
  onReplace?: (text: string) => void;
}

export interface RunOptions {
  store: TripStore;
  provider: ChatProvider;
  /** "YYYY-MM-DD" */
  today: string;
  message: string;
  events?: ChatEvents;
  /** Tool rounds per turn. Eight is plenty for plan-then-explain. */
  maxIterations?: number;
  historyLimit?: number;
  /** Skip persisting the turn (the eval runner keeps its own record). */
  persist?: boolean;
  /** The ids to save the turn's two messages under. The route picks them
   *  and tells the page first, so a page that lost the connection knows
   *  this turn's reply when it sees it. */
  ids?: { messageId: string; replyId: string };
  /** Asked for before EVERY model call, with that request's estimated input
   *  tokens. It holds budget for that call and throws when none is left;
   *  the returned hold is settled with what the call really cost. The eval
   *  holds against the project's cap (evals/spend.ts); absent in the tests. */
  spend?: { hold(inputTokens: number): Promise<CallHold> };
  /** Epoch ms by which every model call must be over (the route sets it
   *  from the request's start, `TURN_DEADLINE_MS`). No call starts with
   *  less than `MIN_CALL_MS` left (counted again after its spend hold), no
   *  tool with less than `MIN_TOOL_MS`, and each call is cut off at it.
   *  Absent in the eval, which has no platform limit. */
  deadline?: number;
  /** The clock the deadline is read against (tests). */
  now?: () => number;
}

/** The last moment of a turn's model calls, from the request's start. The
 *  route's maxDuration is 120 s; the rest is for what follows the last call:
 *  its settle (one round per hold, at most about 20 s: tries start only in
 *  its first 5 s and each is a write bounded at 15 s by the Supabase fetch
 *  timeout; `SETTLE_RETRY_WINDOW_MS` in guards/spend.ts) and the reply's
 *  save (one such write), 35 s in all, with 10 s to spare. The route's
 *  closing `settle(null)` on its first hold adds no time when that hold
 *  was used: it waits on the round already run, never starts another. An
 *  unused first hold gets its only round there, after the turn's last write. */
export const TURN_DEADLINE_MS = 75_000;
/** A call given less than this would mostly be paid for and cut off. */
export const MIN_CALL_MS = 10_000;
/** No tool starts with less than this left: what it proposes still shows
 *  (a capped ending), but a stalled database can't carry it far past the
 *  deadline (each of its reads stops at 10 s). */
export const MIN_TOOL_MS = 5_000;

export interface CallHold {
  settle(usage: { model: string; inputTokens: number; outputTokens: number; cachedTokens?: number; costUsd: number } | null): Promise<void>;
}

/** The route takes the first hold before the turn starts, sized to the
 *  usual ceiling, so a refusal can still be a plain 402. The first call
 *  uses it when its request fits; a bigger one gives it back and takes a
 *  hold its own size. Every later call takes a fresh hold. */
export function firstHoldThen(first: CallHold, take: (inputTokens: number) => Promise<CallHold>): { hold(inputTokens: number): Promise<CallHold> } {
  let pending: CallHold | null = first;
  return {
    async hold(inputTokens) {
      const h = pending;
      pending = null;
      if (h) {
        if (inputTokens <= CHAT_INPUT_BOUND) return h;
        await h.settle(null);
      }
      return take(inputTokens);
    },
  };
}

const isSpendCap = (e: unknown) => e instanceof Error && e.name === "SpendCapExceeded";

export interface ToolCallRecord {
  name: string;
  input: unknown;
  ok: boolean;
  /** Refused on purpose so the traveller is asked first (overpacked). */
  asks?: true;
  /** It threw an `OutcomeUnknownError`: it may have changed something. */
  outcomeUnknown?: true;
}

export interface RunResult {
  text: string;
  proposal: Proposal | null;
  usage: Usage;
  /** Priced per model: a refusal fallback bills two models in one turn. */
  usageByModel: UsageByModel;
  stopReason: string | null;
  toolCalls: ToolCallRecord[];
  assistantMessageId: string | null;
  /** Which model actually served the turn (a fallback may have). */
  servedBy: string;
}

/** Adaptive thinking comes out of this too, so leave room: a truncated
 *  turn can cut a tool_use block in half. */
const MAX_TOKENS = CHAT_MAX_OUTPUT_TOKENS;
const REFUSAL_TEXT = copy.chat.refused;
/** Said instead of a reply that repeated the system prompt (guard.ts). */
const WITHHELD_TEXT = copy.chat.withheld;

export async function runBentoMan(opts: RunOptions): Promise<RunResult> {
  const { store, provider, today } = opts;
  const message = clean(opts.message);
  const maxIterations = opts.maxIterations ?? 8;
  const persist = opts.persist ?? true;

  const [history, state, cities] = await Promise.all([store.history(opts.historyLimit ?? 30), store.state(), store.cities()]);
  if (persist) await store.append("user", message, null, opts.ids?.messageId);

  const context = buildContext(state, cities, today);
  // Earlier turns of either role are stored rows the traveller can write
  // themselves, so they are cleaned like the message.
  const said = history.map((h) => ({ ...h, content: clean(h.content) }));
  const messages = conversation(said, `${context}\n\n${travellerMessage(message)}`);

  // Every call's text streams through one guard (guard.ts), joined as the
  // final reply is, so nothing that could start a prompt leak is sent, even
  // across a tool round. The final text below replaces the stream on the
  // client ("done"), and a leak is swapped there as a whole.
  const stream = new GuardedStream((delta) => opts.events?.onText?.(delta));
  const events: ChatEvents | undefined = opts.events && { ...opts.events, onText: (delta) => stream.push(delta) };

  const ctx: ToolContext = { store, today, proposal: null };
  const texts: string[] = [];
  // How a turn ended other than by the model finishing: its line closes the
  // reply, after the model's words.
  let ending: { kind: "budget" | "refusal" | "cutOff"; text: string } | null = null;
  const toolCalls: ToolCallRecord[] = [];
  const usageByModel: UsageByModel = {};
  let stopReason: string | null = null;
  let servedBy = provider.model;
  /** The last tool round ran with no model call left to close the turn:
   *  out of rounds, or out of time. */
  let ranOut = false;
  /** A stalled call was sent again to another model this turn. */
  let retried = false;

  // A turn that dies after a model call still cost money. The partial
  // usage rides on the error so the caller can record it (E2).
  const fail = (e: unknown) => {
    if (e instanceof Error) (e as Error & { usageByModel?: UsageByModel }).usageByModel = usageByModel;
    return e;
  };

  const account = async (model: string, usage: Usage, hold?: CallHold) => {
    usageByModel[model] = addUsage(usageByModel[model] ?? ZERO_USAGE, usage);
    await hold?.settle(
      usage.inputTokens || usage.outputTokens
        ? { model, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, cachedTokens: usage.cacheReadTokens, costUsd: costUsd(model, usage) }
        : null,
    );
  };

  const now = opts.now ?? Date.now;
  const deadline = opts.deadline;

  try {
  for (let i = 0; i < maxIterations; i++) {
    // Out of time: no new round, so the platform never cuts the turn off
    // with nothing saved. A later round ends like a turn out of tool rounds
    // (the closing below); a first call has nothing to save and fails as a
    // call that took too long, before any hold is taken.
    const left = deadline === undefined ? Infinity : deadline - now();
    if (left < MIN_CALL_MS) {
      if (i === 0) throw new ProviderCallError("No time left for a model call", provider.model, undefined, undefined, true);
      ranOut = true;
      break;
    }
    // As the provider will send it: it may add back retained thinking.
    const sizing = { system: SYSTEM_PROMPT, tools: TOOLS, messages };
    const inputEstimate = provider.inputTokens?.(sizing) ?? estimateInputTokens(sizing);
    let hold: CallHold | undefined;
    if (opts.spend) {
      try {
        hold = await opts.spend.hold(inputEstimate);
      } catch (e) {
        // Out of budget before the first call is the caller's to report;
        // out of budget between tool rounds, or between a stalled model
        // and the next one, just ends the turn here.
        if ((i === 0 && !retried) || !isSpendCap(e)) throw fail(e);
        ending = { kind: "budget", text: "I've reached this month's Bento Man budget, so I'll stop here. Planning still works without me." };
        break;
      }
    }
    // Taking the hold is a database call too: count the time again. A call
    // that can't start gives its hold back, like a call that never ran.
    const callLeft = deadline === undefined ? Infinity : deadline - now();
    if (callLeft < MIN_CALL_MS) {
      await hold?.settle(null);
      if (i === 0) throw new ProviderCallError("No time left for a model call", provider.model, undefined, undefined, true);
      ranOut = true;
      break;
    }
    let msg;
    try {
      // Each call gets only the turn's time left (the provider's own limit
      // per request still applies when it is shorter).
      const signal = deadline === undefined ? undefined : AbortSignal.timeout(callLeft);
      msg = await provider.call({ system: SYSTEM_PROMPT, messages, tools: TOOLS, maxOutputTokens: MAX_TOKENS, onText: events?.onText, signal });
    } catch (e) {
      if (e instanceof ProviderCallError && e.timedOut && e.reachedModel) {
        // Cut off after the request went out: the model was working, and
        // output is only reported when a stream ends (Anthropic), or not at
        // all before the first chunk. Charge it as the hold assumed: the
        // request's whole input at the full rate and the whole output
        // allowance, or what it reported if that is more.
        const r = e.usage;
        await account(e.model, {
          inputTokens: Math.max(inputEstimate, (r?.inputTokens ?? 0) + (r?.cacheReadTokens ?? 0) + (r?.cacheWriteTokens ?? 0)),
          outputTokens: Math.max(r?.outputTokens ?? 0, MAX_TOKENS),
          cacheWriteTokens: 0,
          cacheReadTokens: 0,
        }, hold);
      } else if (e instanceof ProviderCallError && e.usage) await account(e.model, e.usage, hold);
      else await hold?.settle(null);
      // It never started answering and the provider has another model to
      // try: the same round again, if there is time, with a hold of its own.
      if (e instanceof ProviderCallError && e.stalled) {
        retried = true;
        i--;
        continue;
      }
      // A later call that ran out of time ends the turn as one out of tool
      // rounds, so what earlier rounds proposed is saved, not lost to an
      // error. Its streamed text is dropped (replaced on screen below).
      if (i > 0 && e instanceof ProviderCallError && e.timedOut) {
        stream.stop();
        ranOut = true;
        break;
      }
      throw e;
    }

    // Price against the model that served this iteration, not the last one.
    await account(msg.model, msg.usage, hold);
    servedBy = msg.model;
    stopReason = msg.stopReason;

    if (msg.stopReason === "refusal") {
      // A provider can stream text before it decides to block (Gemini's
      // SAFETY). None of that call's text is kept: the reply is the earlier
      // calls' checked text and the refusal copy, sent to replace what
      // streamed ("replace", below) before anything is saved. Nothing more
      // streams this turn.
      stream.stop();
      ending = { kind: "refusal", text: REFUSAL_TEXT };
      break;
    }
    stream.endCall();
    if (msg.text.trim()) texts.push(msg.text.trim());
    if (msg.stopReason === "max_tokens") {
      // A cut-off turn can hold half a tool call. Never run it.
      ending = { kind: "cutOff", text: "That answer ran long and got cut off. Ask me again, or narrower." };
      break;
    }
    if (msg.stopReason !== "tool_use") break;

    const uses = msg.toolCalls;
    if (!uses.length) break;
    messages.push({ role: "assistant", content: msg.text, toolCalls: uses });

    const results: ToolResult[] = [];
    let outOfTime = false;
    for (const use of uses) {
      // Too close to the deadline: no more tools. What earlier ones proposed
      // stays, and the turn ends like one out of rounds.
      if (deadline !== undefined && deadline - now() < MIN_TOOL_MS) {
        outOfTime = true;
        break;
      }
      events?.onTool?.(use.name, "start", true);
      let outcome;
      let unknown = false;
      try {
        outcome = await runTool(use.name, use.input, ctx);
      } catch (e) {
        unknown = e instanceof OutcomeUnknownError;
        outcome = { result: `tool failed: ${e instanceof Error ? e.message : String(e)}`, isError: true };
      }
      toolCalls.push({ name: use.name, input: use.input, ok: !outcome.isError, ...("asks" in outcome && outcome.asks ? { asks: true as const } : {}), ...(unknown ? { outcomeUnknown: true as const } : {}) });
      events?.onTool?.(use.name, "end", !outcome.isError);
      // Tool results carry stored text (titles, preferences, place notes):
      // cleaned at the boundary, byte-identical when nothing needs it.
      results.push({ id: use.id, name: use.name, content: cleanToolResult(outcome.result), isError: outcome.isError || undefined });
    }
    if (outOfTime) {
      ranOut = true;
      break;
    }
    messages.push({ role: "user", content: results });
    if (i === maxIterations - 1) ranOut = true;
  }

  } catch (e) {
    throw fail(e);
  }

  // Out of tool rounds (or time) with no closing words: whatever was proposed may be a
  // step towards the request, not all of it, so it isn't called "what I'd
  // suggest"; with nothing proposed, there was no reply.
  let corrected = false;
  let text = texts.join("\n\n");
  let closing: string | null = null;
  if (ending) closing = ending.text;
  else if (!text || ranOut) {
    closing = !ctx.proposal ? copy.chat.noReply : ranOut ? copy.chat.cappedSuggestion : copy.chat.suggestion;
    corrected = true;
  }
  let withheld = false;
  if (stream.withheld || leaksPrompt(text)) {
    console.warn("Bento Man: withheld a reply that repeated the system prompt.");
    text = WITHHELD_TEXT;
    closing = null;
    corrected = true;
    withheld = true;
  }
  // The honesty net (honesty.ts): on a turn that made no change, after a
  // failed change (whatever the reply says) or a claimed proposal, the reply
  // keeps its words, with the truth after them.
  // It is the one closing line: it takes the place of noReply (the only
  // closing a turn with no proposal gets) and of the cut-off line. Before a
  // refusal or the budget line, which end the turn, the plain
  // `notChangedStopped` goes first ("tell me again" would be wrong there). A
  // withheld reply shows none of the model's words, so it stands alone. A
  // reply that already says it (copied from the history) isn't given it
  // again.
  const change = toolCalls.filter((c) => CHANGE_TOOLS.has(c.name));
  // Applied at once, or may have been: a write whose outcome isn't known.
  const appliedAtOnce = change.some((c) => (c.ok && (c.name === "set_trip_dates" || c.name === "set_preferences")) || c.outcomeUnknown);
  const failedChange = change.some((c) => !c.ok && !c.asks && !c.outcomeUnknown);
  const askedChange = change.some((c) => c.asks);
  if (!withheld && needsNotChanged(text, { proposed: ctx.proposal != null, appliedAtOnce, pendingEarlier: state.pendingProposal != null, failedChange, askedChange })) {
    // A refusal or the budget ends the turn: the plain line goes before it.
    const stop = ending?.kind === "refusal" || ending?.kind === "budget" ? ending.text : null;
    if (saysNotChanged(text)) closing = stop;
    else closing = stop ? `${copy.chat.notChangedStopped}\n\n${stop}` : copy.chat.notChanged;
    corrected = true;
  }
  if (closing) text = text ? `${text}\n\n${closing}` : closing;
  // The refused call's text may be on screen already, and a corrected or
  // withheld reply
  // differs from what streamed; "done" would replace it, but only after the
  // save below, which can fail.
  if (stopReason === "refusal" || corrected) opts.events?.onReplace?.(text);
  let assistantMessageId: string | null = null;
  if (persist) {
    // The model has been paid by now: if saving the reply fails, the usage
    // must still ride on the error (E2).
    try {
      assistantMessageId = (await store.append("assistant", text, ctx.proposal, opts.ids?.replyId)).id;
    } catch (e) {
      throw fail(e);
    }
  }

  return { text, proposal: ctx.proposal, usage: totalUsage(usageByModel), usageByModel, stopReason, toolCalls, assistantMessageId, servedBy };
}

/** The stored history as the API wants it: starting with the traveller,
 *  alternating, ending on this turn's message. The store doesn't guarantee
 *  that shape — "re-plan this day" writes a Bento Man message with no
 *  traveller turn before it, a failed turn leaves a traveller message with
 *  no reply, and the history window can start mid-exchange. Leading
 *  assistant turns are dropped and same-role neighbours merged, so one odd
 *  row can't make every later turn on the trip fail. */
export function conversation(history: { role: "user" | "assistant"; content: string }[], current: string): ModelMessage[] {
  const out: Extract<ModelMessage, { content: string }>[] = [];
  for (const h of [...history, { role: "user" as const, content: current }]) {
    if (!h.content.trim()) continue;
    if (!out.length && h.role === "assistant") continue;
    const last = out[out.length - 1];
    if (last && last.role === h.role) last.content = `${last.content}\n\n${h.content}`;
    else out.push(h.role === "user" ? { role: "user", content: h.content } : { role: "assistant", content: h.content });
  }
  return out;
}

/** Partial usage from a turn that threw, so a failed turn still counts. */
export function usageFromError(e: unknown): UsageByModel {
  return (e as { usageByModel?: UsageByModel })?.usageByModel ?? {};
}
