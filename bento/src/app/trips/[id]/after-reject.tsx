"use client";

import { BentoManSays } from "@/components/mascot/says";
import { copy } from "@/copy";
import type { Proposal } from "@/lib/bento-man/diff";
import type { ProposalStatus } from "./proposal-card";

const t = copy.chat.afterReject;

/** What the line under a rejected proposal says: for a route, other cities,
 *  nights or order (a first route, with nothing before it, also gets one
 *  starter); for days, what to add, drop or swap; for dates alone, which
 *  dates instead. Page words only. */
export function afterReject(p: Proposal): { text: string; chip: string | null } {
  if (p.route) return { text: t.route, chip: p.route.before.length === 0 ? t.chip : null };
  if (p.days.length > 0) return { text: t.days, chip: null };
  return { text: t.dates, chip: null };
}

type Shown = { id: string; role: "user" | "assistant"; proposal: Proposal | null; status: ProposalStatus | null };

/** The rejected proposal the line follows: the last message, rejected (the
 *  server's answer as soon as the page has it), while Bento Man isn't
 *  answering. Null otherwise: the moment anything follows it, the chat is
 *  the traveller's again. */
export function rejectedTail<M extends Shown>(messages: readonly M[], server: ReadonlyMap<string, ProposalStatus | null>, busy: boolean): (M & { proposal: Proposal }) | null {
  const last = messages[messages.length - 1];
  if (busy || !last || last.role !== "assistant" || !last.proposal) return null;
  const status = server.get(last.id) ?? last.status;
  return status === "rejected" ? (last as M & { proposal: Proposal }) : null;
}

/** Said once to a screen reader, when a card is rejected while the page is
 *  open (`prev` undefined: the page has just arrived, so nothing is said).
 *  The focus is on the card's answer, so the line needs its own voice. */
export function rejectedNoteSaid(prev: string | null | undefined, next: string | null): boolean {
  return prev !== undefined && next !== null && prev !== next;
}

/** What `rejectedNoteSaid` compares with next time: the last rejected card
 *  seen, kept while none is (a send cut off before a word drops the unsent
 *  message, and the same card comes back: not news, so not said again); on
 *  the page's arrival, whatever was there. */
export function rejectedNoteKept(prev: string | null | undefined, next: string | null): string | null {
  return next ?? (prev === undefined ? null : prev);
}

/** His line, in his bubble, under the rejected card, and at most one
 *  starter that fills the box (`onChip`), never sent. Not stored as a
 *  message, so he never reads it as something he said. */
export function AfterRejectMessage({ text, chip, onChip }: { text: string; chip: string | null; onChip: (text: string) => void }) {
  return (
    <div data-after-reject>
      <BentoManSays figure="head-rest" size={24} tone="panel" bubbleClassName="px-4 py-2.5">
        <p className="whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed">{text}</p>
      </BentoManSays>
      {chip && (
        <div className="mt-2 pl-9">
          <button
            type="button"
            onClick={() => onChip(chip)}
            className="tap relative min-h-10 rounded-full border border-rule bg-surface px-4 text-left text-[0.88rem] text-ink hover:border-ink/30"
          >
            {chip}
          </button>
        </div>
      )}
    </div>
  );
}
