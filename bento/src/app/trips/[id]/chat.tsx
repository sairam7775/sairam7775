"use client";

import { apiErrorMessage } from "@/lib/maintenance/api-error";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { onAsk, onOpenBentoMan, openBentoMan } from "./ask-event";
import { CutOffError, doneNotice, nextContent, readTurn, withUnfinished, type Unfinished } from "./chat-stream";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BentoManFigure } from "@/components/mascot/figure";
import { BentoManSays } from "@/components/mascot/says";
import type { Proposal } from "@/lib/bento-man/diff";
import { ReplyText } from "./reply-text";
import type { ProviderName } from "@/lib/bento-man/provider";
import { ProposalCard, type ProposalStatus } from "./proposal-card";
import { copy } from "@/copy";
import { reasonOf, track } from "@/lib/analytics/client";
import { starterKey } from "@/lib/trips/starter-key";
import { draftHeight } from "./draft-height";
import { afterRouteMoved, showsAfterRoute, type AfterRoute, type AfterRouteStep } from "@/lib/trips/after-route";
import { AfterRouteMessage, afterRouteText, sayStepAloud } from "./after-route-message";
import { letGoAfterSend, typedOnScreen } from "./on-screen-keyboard";
import { AfterRejectMessage, afterReject, rejectedNoteKept, rejectedNoteSaid, rejectedTail } from "./after-reject";

const t = copy.chat;

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  proposal: Proposal | null;
  status: ProposalStatus | null;
  /** The reply broke off: this is the part that came. */
  unfinished?: boolean;
}

const TOOL_LABEL: Record<string, string> = t.tools;

/** Puts a line in a live region so it is heard even when it repeats: the
 *  region is emptied, and the line goes in a frame later (the same words
 *  set twice are no change, so they wouldn't be read again). */
export function speak(set: (text: string) => void, text: string, frame: (run: () => void) => number = requestAnimationFrame): number {
  set("");
  return frame(() => set(text));
}

type Answers = { statuses: ReadonlyMap<string, ProposalStatus | null>; step: AfterRouteStep | null };

/** Something the traveller did has since worked: a proposal turned accepted
 *  or rejected, or the chat's own step moved on to another (a scripted
 *  answer kept). An alert from an earlier failure is stale then. A page
 *  refreshed with nothing new (the failure refreshes it too) isn't that,
 *  nor a step ending: a first message stored and then failing ends the
 *  step in the same refresh that brings its alert. */
export function laterSuccess(prev: Answers, next: Answers): boolean {
  if (prev.step !== next.step && next.step !== null) return true;
  for (const [id, status] of next.statuses) if (prev.statuses.get(id) === "proposed" && (status === "accepted" || status === "rejected")) return true;
  return false;
}

/** A proposal's status as the card shows it: the server's answer as soon as
 *  the page has it, in the same render as the rest of the page's news (the
 *  chat's next step after a first route), rather than a render later when
 *  the list catches up. While Bento Man is answering the list is the
 *  chat's own, as the sync below keeps it. */
export function shownStatus(m: Pick<ChatMessage, "id" | "status">, server: ReadonlyMap<string, ProposalStatus | null>, busy: boolean): ProposalStatus | null {
  return busy ? m.status : (server.get(m.id) ?? m.status);
}

/** What the reply status was last given: the words (`doneNotice`), the
 *  reply they are about, and whether it brought a proposal. */
export type Told = { id: string; text: string; proposal: boolean };

/** The reply status as it reads now. A proposal is "for you to accept or
 *  reject" only while its card is still proposed, as the card shows it:
 *  once it is accepted, rejected or closed by the server, or the reply is
 *  gone, the line is emptied. Emptied, not reworded: a new line would be
 *  said again. What follows is told elsewhere only in some cases: the focus
 *  moves to the chat's next step or the card's answer when the pressed
 *  button had it (`focusAfterAnswer`), and the chat's own line says a first
 *  route's next step or a rejected card's line. An Accept of any other
 *  proposal, with the focus put elsewhere, is announced by nothing. */
export function replyNotice(told: Told | null, messages: readonly Pick<ChatMessage, "id" | "proposal" | "status">[], server: ReadonlyMap<string, ProposalStatus | null>, busy: boolean): string {
  if (!told) return "";
  if (!told.proposal) return told.text;
  const m = messages.find((x) => x.id === told.id);
  return m?.proposal && shownStatus(m, server, busy) === "proposed" ? told.text : "";
}

/** What the chat's own line (`after-route-said`) was last given: a step of
 *  the chat after a first route, or the line under a rejected card. */
export type FlowSaid = { text: string; step: AfterRouteStep } | { text: string; rejected: string };

/** The chat's own line as it reads now: its words only while what they are
 *  about is on screen (that step; that rejected card, still the last thing
 *  here). Once it has gone (the next step took the focus instead, a message
 *  was sent) the line is emptied, never left asking what has been answered. */
export function flowNotice(said: FlowSaid | null, now: { step: AfterRouteStep | null; rejected: string | null }): string {
  if (!said) return "";
  const still = "step" in said ? said.step === now.step : said.rejected === now.rejected;
  return still ? said.text : "";
}

/** `ask` arrives from a gap card's "Ask Bento Man": it starts in the box,
 *  ready to send or edit — never sent on the traveller's behalf.
 *  `provider` is the company his words come from, named under the box
 *  (`namedProvider()`); null names none. `onBookings`: the chat beside
 *  Bookings, where an accepted change to the days or route links to the plan.
 *  `afterRoute`: on the plan, what the chat says by itself after the trip's
 *  first route (`lib/trips/after-route.ts`), shown right after that route
 *  while nothing has been said since. */
export function Chat({ tripId, cityNames, cityTiers, initial, ask, provider, onBookings = false, afterRoute = null }: { tripId: string; cityNames: Record<string, string>; cityTiers?: Record<string, string>; initial: ChatMessage[]; ask?: string; provider: ProviderName | null; onBookings?: boolean; afterRoute?: AfterRoute | null }) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>(initial);
  const [input, setInput] = useState(ask ?? "");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [activity, setActivity] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Told to a screen reader once a reply has finished: the transcript is
  // busy while he answers, so its own words aren't read out as they come.
  // Read through `replyNotice`, so it never outlives its proposal.
  const [told, setTold] = useState<Told | null>(null);
  // A turn that broke off, kept until it is sent again or turns up finished:
  // the refresh after it would otherwise take the words off the screen.
  const unfinished = useRef<Unfinished<ChatMessage> | null>(null);
  // The server is the truth for a proposal's status. After Accept or
  // Reject the page re-renders with a new `initial`; without this the card
  // keeps its buttons and a second click hits an already-answered
  // proposal. Skipped mid-turn, when the server doesn't have the turn yet;
  // once a turn is done both its messages are stored, so the server's list
  // is complete. (Keeping local "u-" copies here duplicated the traveller's
  // message: it never gets its server id, so it was always "in flight".)
  useEffect(() => {
    if (busyRef.current) return;
    const cut = unfinished.current;
    if (!cut) return setMessages(initial);
    const now = withUnfinished(initial, cut);
    setMessages(now.messages);
    if (!now.finished) return;
    // The server finished it after all: nothing to send again.
    unfinished.current = null;
    setError(null);
    setInput((current) => (current === cut.user.content ? "" : current));
  }, [initial]);
  const server = useMemo(() => new Map(initial.map((m) => [m.id, m.status])), [initial]);
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  // Follow new text only while the traveller is at the bottom; someone
  // scrolled up to re-read a proposal shouldn't be yanked back down.
  // Scrolls the conversation itself — scrollIntoView moved the whole page.
  const pinned = useRef(true);

  useEffect(() => {
    const el = list.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [messages, activity, error]);

  // A trip started from "Plan a Japan trip" leaves its first message in the
  // tab's session storage (lib/trips/guided-start.ts): it goes in the box,
  // once, ready to send or edit, never sent for the traveller. Set in a
  // frame, not the effect body; storage can be off, which just skips it.
  useEffect(() => {
    if (ask || initial.length > 0) return;
    // Read and removed together in the frame, so an effect run twice in
    // development doesn't lose it.
    const frame = requestAnimationFrame(() => {
      try {
        const text = sessionStorage.getItem(starterKey(tripId));
        if (!text) return;
        setInput(text);
        sessionStorage.removeItem(starterKey(tripId));
      } catch {
        // Storage off (a private window): the box simply starts empty.
      }
    });
    return () => cancelAnimationFrame(frame);
    // Only on arrival: a later re-render must not put it back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A question from a button on the page (Bookings): into the box, ready to
  // send or edit, every time it's pressed.
  useEffect(() => onAsk((q) => {
    setInput(q);
    field.current?.focus({ preventScroll: true });
  }), []);

  // The chat's own next steps after a first route (lib/trips/after-route.ts).
  // A new step is said in a live region that is always there (one put in
  // together with its words is often not read); after dates are saved, the
  // chat is brought back (the phone's sheet reopens, the chat scrolls into
  // view), since Add dates closed it to show the dates.
  // Read through `flowNotice`, so it holds its words only while they show.
  const [flowSaid, setFlowSaid] = useState<FlowSaid | null>(null);
  const flowWas = useRef<AfterRouteStep | null | undefined>(undefined);
  const flowStep = afterRoute?.step ?? null;
  useEffect(() => {
    const moved = afterRouteMoved(flowWas.current, flowStep);
    flowWas.current = flowStep;
    if (!moved || !flowStep) return;
    const frame = requestAnimationFrame(() => {
      // Said once: not in the live region when the focus has just moved onto
      // the step (the pressed button went), since the focus reads it.
      const step = list.current?.querySelector("[data-after-route]") ?? null;
      if (moved.announce && sayStepAloud(step, document.activeElement)) setFlowSaid({ text: afterRouteText(flowStep, afterRoute?.uncovered ?? []), step: flowStep });
      if (moved.reopen) openBentoMan();
    });
    return () => cancelAnimationFrame(frame);
    // Only when the step itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flowStep]);

  // An alert from an earlier failure goes once something later works: an
  // answered proposal, or the chat's step moving on. A message sent clears
  // it as it goes (send).
  const answers = useRef<Answers | null>(null);
  useEffect(() => {
    const now: Answers = { statuses: server, step: flowStep };
    const clear = answers.current !== null && laterSuccess(answers.current, now);
    answers.current = now;
    if (!clear) return;
    const frame = requestAnimationFrame(() => setError(null));
    return () => cancelAnimationFrame(frame);
  }, [server, flowStep]);

  // Under a proposal just rejected, while it is the last thing here: one
  // line on what to say instead (after-reject.tsx), told once to a screen
  // reader through the same live region, since the focus is on the card.
  const rejected = rejectedTail(messages, server, busy);
  const rejectedId = rejected?.id ?? null;
  const rejectedWas = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const say = rejectedNoteSaid(rejectedWas.current, rejectedId);
    rejectedWas.current = rejectedNoteKept(rejectedWas.current, rejectedId);
    if (!say || !rejected) return;
    const text = afterReject(rejected.proposal).text;
    const id = rejected.id;
    let spoken = 0;
    const frame = requestAnimationFrame(() => { spoken = speak((words) => setFlowSaid(words ? { text: words, rejected: id } : null), text); });
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(spoken); };
    // Only when the rejected card changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rejectedId]);

  // "Continue with Bento Man" (the plan's card) or the chat brought back:
  // show its latest message, and on a wide screen the chat itself. Nothing
  // is focused or filled.
  useEffect(() => onOpenBentoMan(() => {
    pinned.current = true;
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
    root.current?.scrollIntoView({ block: "nearest" });
  }), []);

  // A conversation mounted out of sight (the phone's closed sheet) has no
  // height to scroll to the bottom of. When it appears, or its box changes
  // size, show the latest message, unless the traveller had scrolled up.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const resized = new ResizeObserver(() => {
      if (pinned.current) el.scrollTop = el.scrollHeight;
    });
    resized.observe(el);
    return () => resized.disconnect();
  }, []);

  // The box grows with what's typed, up to a few lines and never past a
  // quarter of the chat (draft-height.ts), then scrolls. Measured again when
  // the chat changes size: a phone turned on its side, the sheet opening.
  const root = useRef<HTMLDivElement>(null);
  const fitDraft = useCallback(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${draftHeight(el.scrollHeight, root.current?.clientHeight ?? 0)}px`;
  }, []);
  useEffect(() => fitDraft(), [input, fitDraft]);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const resized = new ResizeObserver(fitDraft);
    resized.observe(el);
    return () => resized.disconnect();
  }, [fitDraft]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    // On a phone the keyboard goes down, so the reply can be seen arriving.
    letGoAfterSend(field.current, typedOnScreen());
    setInput("");
    setError(null);
    setTold(null);
    // The traveller has moved on: the chat's own line is emptied. If this send
    // fails before a word and the step or the rejected card shows again, it
    // stays empty: the step isn't said again (the line comes back only with a
    // new step), nor the rejected card's line (`rejectedNoteKept`).
    setFlowSaid(null);
    setBusy(true);
    pinned.current = true;
    busyRef.current = true;
    unfinished.current = null;
    const userId = `u-${Date.now()}`;
    const draftId = `a-${Date.now()}`;
    const said: ChatMessage = { id: userId, role: "user", content: text, proposal: null, status: null };
    let content = "";
    // Replaced by the server's own as soon as the turn starts.
    let ids = { messageId: userId, replyId: draftId };
    setMessages((m) => [
      ...m,
      said,
      { id: draftId, role: "assistant", content: "", proposal: null, status: null },
    ]);
    const patch = (p: Partial<ChatMessage>) => setMessages((m) => m.map((x) => (x.id === draftId ? { ...x, ...p } : x)));
    // Analytics: how long, which tools, what came back. Never the text.
    const sentAt = performance.now();
    const tools: string[] = [];
    track("bento_man_message_sent", { first: messages.length === 0, chars: text.length });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId, message: text }),
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({}));
        throw new Error(apiErrorMessage(body, t.noAnswer(res.status)));
      }
      await readTurn(res.body, (ev) => {
        content = nextContent(content, ev);
        if (ev.type === "start") {
          ids = { messageId: ev.messageId, replyId: ev.replyId };
        } else if (ev.type === "text" || ev.type === "replace") {
          patch({ content });
        } else if (ev.type === "tool") {
          setActivity(ev.phase === "start" ? (TOOL_LABEL[ev.name] ?? t.working) : null);
          if (ev.phase === "end") tools.push(ev.ok ? ev.name : `${ev.name}:failed`);
        } else if (ev.type === "done") {
          patch({ id: ev.messageId ?? draftId, content: ev.text, proposal: ev.proposal, status: ev.proposal ? "proposed" : null });
          const text = doneNotice(ev);
          setTold(text ? { id: ev.messageId ?? draftId, text, proposal: Boolean(ev.proposal) } : null);
          track("bento_man_replied", {
            ms: Math.round(performance.now() - sentAt),
            tools,
            proposal: Boolean(ev.proposal),
            proposal_route: Boolean(ev.proposal?.route),
            proposal_dates: Boolean(ev.proposal?.dates),
            proposal_days: ev.proposal?.days.length ?? 0,
          });
        }
      });
    } catch (err) {
      track("bento_man_failed", {
        ms: Math.round(performance.now() - sentAt),
        reason: err instanceof TypeError ? "offline" : err instanceof CutOffError ? "cut_off" : err instanceof Error ? reasonOf(err.message, copy.server) : "other",
        tools,
      });
      // fetch() rejects with a TypeError when the network itself failed.
      setError(
        err instanceof TypeError
          ? t.offline
          : err instanceof CutOffError
            ? t.cutOff
          : err instanceof Error
            ? err.message
            : t.failed,
      );
      // Kept even when nothing had come: the server may still finish it, and
      // then there is nothing to send again.
      const cut: Unfinished<ChatMessage> = {
        user: { ...said, id: ids.messageId },
        reply: { id: ids.replyId, role: "assistant", content, proposal: null, status: null, unfinished: true },
      };
      unfinished.current = cut;
      setMessages((m) => m.flatMap((x) => (x.id === userId ? [cut.user] : x.id !== draftId ? [x] : content ? [cut.reply] : [])));
      // A refusal before the turn started (throttle, spend cap) never stored
      // the message; give the words back rather than lose them.
      setInput((current) => current || text);
    } finally {
      setActivity(null);
      busyRef.current = false;
      setBusy(false);
      // Refresh on every outcome, after busy clears, so the sync effect
      // above applies it. An Accept clicked mid-turn re-rendered the page
      // while we were busy and was skipped; this brings it back in, success
      // or failure.
      router.refresh();
    }
  }

  // Back to the box once a reply lands, so the next question can follow.
  // Not on first load, and never on a touch screen: either would raise the
  // keyboard over the reply and its proposal.
  const sentOnce = useRef(false);
  useEffect(() => {
    if (busy) sentOnce.current = true;
    else if (sentOnce.current && !typedOnScreen()) field.current?.focus();
  }, [busy]);

  const examples = Object.values(t.examples);
  // The step on screen now, if any: the chat's own line says only that one.
  const stepShown = afterRoute && showsAfterRoute(afterRoute, messages, busy) ? afterRoute.step : null;

  return (
    <div ref={root} className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-rule px-4 py-3 pr-20 lg:pr-4">
        <BentoManFigure figure="head-rest" size={28} />
        <div className="min-w-0">
          {/* The label is in the heading, so the phone sheet's name says it too. */}
          <h2 id="bento-man-title" className="flex flex-wrap items-center gap-x-2 text-[1rem] font-bold leading-tight">
            {t.name}
            <span className="rounded-full border border-rule px-2 py-px text-[0.7rem] font-medium text-ink-2">{t.aiLabel}</span>
          </h2>
          <p className="truncate text-[0.8rem] text-ink-3">{t.tagline}</p>
        </div>
      </div>

      <div
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4"
        data-conversation
        aria-busy={busy}
      >
        {messages.length === 0 && (
          <div className="up">
            <BentoManSays figure="full-hello" size={88} tone="panel" bubbleClassName="px-5 py-4 text-[0.95rem] leading-relaxed text-ink-2">
              <p>{t.intro}</p>
            </BentoManSays>
            <p className="mt-4 text-[0.8rem] font-medium text-ink-3">{t.tryThese}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {examples.map((x) => (
                <button
                  key={x}
                  type="button"
                  onClick={() => {
                    setInput(x);
                    track("bento_man_example_used", { example: Object.entries(t.examples).find(([, v]) => v === x)?.[0] ?? "other" });
                    field.current?.focus();
                  }}
                  className="tap relative min-h-9 rounded-full border border-rule bg-surface px-3 py-1.5 text-left text-[0.85rem] text-ink hover:border-ink/30"
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="flex justify-end">
              <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-tile rounded-br-md bg-lacquer px-4 py-2.5 text-[0.95rem] leading-relaxed text-rice">{m.content}</p>
            </div>
          ) : (
            <div key={m.id}>
              {/* One head: his own beside the bubble, thinking while he works. */}
              <BentoManSays figure={!m.content || (activity && busy && m.id.startsWith("a-")) ? "head-think" : "head-rest"} size={24} tone="panel" bubbleClassName="px-4 py-2.5">
                {m.content ? (
                  <ReplyText text={m.content} />
                ) : (
                  <Working bare label={activity ?? t.thinking} />
                )}
                {m.unfinished && <p className="mt-2 text-[0.82rem] text-ink-3">{t.unfinished}</p>}
                {m.content && activity && busy && m.id.startsWith("a-") && <Working bare label={activity} className="mt-2" />}
              </BentoManSays>
              {/* Under the bubble, lined up with it (24px head + 12px gap). */}
              {m.proposal && m.status && (
                <div className="pl-9">
                  <ProposalCard tripId={tripId} messageId={m.id} proposal={m.proposal} status={shownStatus(m, server, busy) ?? m.status} cityNames={cityNames} cityTiers={cityTiers} onBookings={onBookings} />
                </div>
              )}
            </div>
          ),
        )}
        {/* Said by the page, not the model: only while the first route is
            still the last thing here (gone the moment a message is sent). */}
        {afterRoute && stepShown && (
          <AfterRouteMessage
            tripId={tripId}
            step={afterRoute.step}
            chips={afterRoute.chips}
            uncovered={afterRoute.uncovered}
            onChip={(text) => {
              setInput(text);
              field.current?.focus({ preventScroll: true });
            }}
          />
        )}
        {rejected && (
          <AfterRejectMessage
            {...afterReject(rejected.proposal)}
            onChip={(text) => {
              setInput(text);
              field.current?.focus({ preventScroll: true });
            }}
          />
        )}
        {error && (
          <p role="alert" className="rounded-r-lg border-l-[3px] border-ume bg-ume-soft px-4 py-2.5 text-[0.9rem] text-ink-2">
            {error}
          </p>
        )}
      </div>

      <ChatStatus told={told} flowSaid={flowSaid} messages={messages} server={server} busy={busy} step={stepShown} rejected={rejectedId} />

      <form onSubmit={send} className="border-t border-rule bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-end gap-2">
          <label htmlFor="chat-input" className="sr-only">{t.inputLabel}</label>
          <textarea
            id="chat-input"
            ref={field}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            rows={1}
            placeholder={busy ? t.answering : t.placeholder}
            readOnly={busy}
            className="min-h-11 flex-1 resize-none rounded-tile border border-rule bg-paper px-4 py-2.5 text-[0.95rem] leading-snug read-only:opacity-60"
          />
          <button type="submit" disabled={busy || !input.trim()} className="h-11 shrink-0 rounded-full bg-accent px-5 text-[0.9rem] font-medium text-on-accent hover:bg-accent-deep disabled:opacity-50">
            {t.send}
          </button>
        </div>
        <p className="mt-1.5 hidden text-[0.75rem] text-ink-3 sm:block">{t.keys}</p>
        <p className="mt-1 text-[0.72rem] leading-snug text-ink-3">
          {t.trust(provider)}{" "}
          <Link href="/privacy#bentoMan" className="text-ink-2 underline underline-offset-2 hover:text-ink">{t.trustLink}</Link>
        </p>
      </form>
    </div>
  );
}

/** The chat's two hidden status lines, always on the page so a change in
 *  them is read: its own line (a step after a first route, the line under a
 *  rejected card) and the reply status. Each says only what is still true
 *  (`flowNotice`, `replyNotice`). */
export function ChatStatus({ told, flowSaid, messages, server, busy, step, rejected }: { told: Told | null; flowSaid: FlowSaid | null; messages: readonly Pick<ChatMessage, "id" | "proposal" | "status">[]; server: ReadonlyMap<string, ProposalStatus | null>; busy: boolean; step: AfterRouteStep | null; rejected: string | null }) {
  return (
    <>
      <p id="after-route-said" role="status" aria-live="polite" aria-atomic="true" className="sr-only">{flowNotice(flowSaid, { step, rejected })}</p>
      <p id="bento-man-replied" role="status" aria-live="polite" aria-atomic="true" className="sr-only">{replyNotice(told, messages, server, busy)}</p>
    </>
  );
}

/** What Bento Man is doing right now, in words, with him thinking beside it.
 *  The words are the live region; the figure is decoration. `bare` inside
 *  his reply's bubble, whose own head is thinking then. */
function Working({ label, className = "", bare = false }: { label: string; className?: string; bare?: boolean }) {
  return (
    <p role="status" aria-live="polite" className={`flex items-center gap-2 text-[0.85rem] text-ink-3 ${className}`}>
      {!bare && <BentoManFigure figure="head-think" size={20} />}
      {label}…
    </p>
  );
}
