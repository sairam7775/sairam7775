"use client";

import type { DayDiff, Proposal } from "@/lib/bento-man/diff";
import { clock, describeDates } from "@/lib/bento-man/diff-text";
import { ReplyInline } from "./reply-text";
import { SubmitButton } from "@/components/form-controls";
import { acceptProposal, rejectProposal } from "./actions";
import { copy } from "@/copy";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { answerEvents, recordProposalAnswered, type ProposalAnswered } from "@/lib/analytics/proposal-answered";
import { track } from "@/lib/analytics/client";
import { planLinkAfterAccept } from "@/lib/trips/plan-link";
import { BentoManFigure } from "@/components/mascot/figure";
import { cheers } from "@/components/mascot/playback";
import type { CoverageTier } from "@/lib/types";
import { coverageShown, hasKnownTrains, routeWideCoverage, showsMainSights, trainRows, uncoveredStays } from "@/lib/trips/route-card";
import { placeMapUrl } from "@/lib/maps/links";
import { focusLost } from "./focus-lost";

const t = copy.proposal;

export type ProposalStatus = "proposed" | "accepted" | "rejected";

const CHANGE: Record<DayDiff["after"][number]["change"], { label: string; cls: string }> = {
  kept: { label: t.change.kept, cls: "text-ink-3" },
  added: { label: t.change.added, cls: "bg-edamame-soft text-edamame" },
  moved: { label: t.change.moved, cls: "bg-tamago-soft text-tamago" },
  removed: { label: t.change.removed, cls: "bg-ume-soft text-ume" },
};

const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString(copy.locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** A proposal as the traveller answers it: the day as it would be, each
 *  stop flagged against today, what was left out and why, and two buttons.
 *  Renders from stored data, so it looks the same an hour later. */
/** `cityNames` names every city the chat's proposals mention (from the
 *  catalogue, not just today's route), for days a proposal knows by id;
 *  `cityTiers` says how well Bento knows each of them, read when the page
 *  loads, so a day in a main-sights city carries its line. */
export function ProposalCard({ tripId, messageId, proposal, status, cityNames, cityTiers = {}, onBookings = false }: { tripId: string; messageId: string; proposal: Proposal; status: ProposalStatus; cityNames: Record<string, string>; cityTiers?: Record<string, string>; onBookings?: boolean }) {
  // Counted when the card itself turns accepted or rejected (the server
  // applied the answer), not when a button is pressed: a refused accept
  // leaves the card proposed and records nothing.
  const was = useRef(status);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The answer once per answer on this page, however often the card is
    // drawn (the message id lets a dashboard count it once across tabs), and
    // for a first route where it left the traveller.
    for (const [event, props] of answerEvents(messageId, was.current, status, proposal, onBookings)) {
      if (event === "proposal_answered") recordProposalAnswered(props as unknown as ProposalAnswered);
      else track(event, props);
    }
    const before = was.current;
    was.current = status;
    if (card.current) focusAfterAnswer(before, status, document, card.current);
  }, [status, proposal, messageId, onBookings]);
  // Accepted while the card was open: Bento Man cheers where the buttons
  // were, which is where the traveller is looking. A reload doesn't replay
  // it. (Compared during render, React's way to respond to a changed prop.)
  const [seen, setSeen] = useState(status);
  const [cheer, setCheer] = useState(false);
  if (status !== seen) {
    setSeen(status);
    if (cheers(seen, status)) setCheer(true);
  }
  const cityName = (id: string) => proposal.route?.after.find((c) => c.cityId === id)?.name ?? cityNames[id] ?? null;
  // The city's coverage now, as the page loaded it; the coverage stored with
  // a proposed route only until that arrives (a card streaming in), since a
  // city can be promoted or demoted after the proposal was made.
  const cityTier = (id: string) => cityTiers[id] ?? proposal.route?.after.find((c) => c.cityId === id)?.tier ?? null;
  const uncovered = proposal.route ? uncoveredStays(proposal.route.after) : null;
  const coverage = proposal.route ? coverageShown(proposal.route.after) : null;
  const routeWide = proposal.route ? routeWideCoverage(proposal.route.after) : null;
  return (
    <div ref={card} className="mt-3 overflow-hidden rounded-tile border border-rule bg-paper pop">
      <div
        // Rejected, the buttons are gone: this is where the focus goes, named
        // in words (the tag is upper case) with what was rejected.
        {...(status === "rejected" ? { "data-answered": "", tabIndex: -1, role: "group", "aria-label": t.answered.rejected(proposal.summary) } : {})}
        className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-sunk px-4 py-2.5 outline-none"
      >
        <span className="text-[0.88rem] leading-snug text-ink-2"><span className="font-semibold text-ink">{t.heading}</span> · {proposal.summary}</span>
        {status !== "proposed" && (
          <span className={`mono rounded-full px-2 py-0.5 text-[0.76rem] uppercase tracking-[0.1em] ${status === "accepted" ? "bg-edamame-soft text-edamame" : "bg-ume-soft text-ume"}`}>
            {t.status[status]}
          </span>
        )}
      </div>

      {proposal.dates && (
        <div className="border-b border-rule px-4 py-3">
          <p className="mono text-[0.76rem] uppercase tracking-[0.1em] text-ink-3">{t.dates}</p>
          <p className="mt-1.5 text-[0.92rem]">
            <span className="text-ink-3 line-through decoration-ink-3">{describeDates(proposal.dates.before)}</span>
            <span aria-hidden className="mx-2 text-ink-3">→</span>
            <span className="sr-only">{t.changesTo}</span>
            <span className="font-medium">{describeDates(proposal.dates.after)}</span>
          </p>
          {proposal.dates.after.partySize !== proposal.dates.before.partySize && (
            <p className="mt-1 text-[0.85rem] text-ink-2">{t.travelling(proposal.dates.after.partySize)}</p>
          )}
          <p className="mt-1 text-[0.82rem] text-ink-3">{t.datesNote}</p>
        </div>
      )}

      {proposal.route && (
        <div className="border-b border-rule px-4 py-3">
          <p className="mono text-[0.76rem] uppercase tracking-[0.1em] text-ink-3">{t.route}</p>
          <ol className="mt-2 flex flex-col gap-1.5">
            {proposal.route.after.map((c, i) => (
              <li key={c.cityId} className="flex flex-wrap items-baseline gap-x-2 text-[0.92rem]">
                <span className="mono text-[0.78rem] text-ink-3">{i + 1}.</span>
                <span className="font-medium">{c.name}</span>
                <span className="mono text-[0.78rem] text-ink-3">
                  {c.nights ? copy.trip.nights(c.nights) : t.dayTrip}
                  {c.arriveDate ? ` · ${fmtDate(c.arriveDate)}` : ""}
                </span>
                {coverage?.perCity && (
                  <span className={`basis-full text-[0.82rem] ${c.tier === "stub" ? "text-ink-3" : "text-ink-2"}`}>{t.canPlan[c.tier as CoverageTier]}</span>
                )}
                {c.reason && <span className="basis-full text-[0.85rem] text-ink-2"><ReplyInline text={c.reason} /></span>}
              </li>
            ))}
          </ol>
          {routeWide && <p className="mt-2 text-[0.85rem] text-ink-2">{t.canPlanEverywhere[routeWide]}</p>}
          {proposal.route.verdict === "overpacked" && <p className="mt-2 text-[0.85rem] font-medium text-ume">{t.overpacked}</p>}
          <p className={`mt-2 text-[0.85rem] ${proposal.route.verdict === "overpacked" ? "text-ume" : proposal.route.verdict === "tight" ? "text-tamago" : "text-ink-2"}`}>
            {proposal.route.arithmetic}
          </p>
          {proposal.route.legs && proposal.route.legs.length > 0 && (
            <div className="mt-3">
              <p className="mono text-[0.76rem] uppercase tracking-[0.1em] text-ink-3">{t.trains}</p>
              <ul className="mt-1.5 flex flex-col gap-1.5">
                {trainRows(proposal.route.legs).map((r, i) => (
                  <li key={`${i}-${r.summary}`} className="text-[0.86rem]">
                    {r.lines.length || r.back ? (
                      <details>
                        <summary className="cursor-pointer">
                          {r.summary}
                          {r.back && <span className="text-ink-3"> · {t.thereAndBack}</span>}
                        </summary>
                        <ul className="mt-1 flex flex-col gap-0.5 pl-4">
                          {r.lines.map((line) => <li key={line} className="mono text-[0.76rem] leading-snug text-ink-2">{line}</li>)}
                        </ul>
                        {r.back && (
                          <>
                            <p className="mt-1.5 pl-4 text-[0.82rem]">{r.back.summary}</p>
                            <ul className="mt-0.5 flex flex-col gap-0.5 pl-4">
                              {r.back.lines.map((line) => <li key={line} className="mono text-[0.76rem] leading-snug text-ink-2">{line}</li>)}
                            </ul>
                          </>
                        )}
                      </details>
                    ) : (
                      <span className="text-ink-2">{r.summary}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {uncovered && uncovered.names.length > 0 && (
            <p className="mt-3 border-l-[3px] border-tamago bg-tamago-soft px-3 py-2 text-[0.84rem] leading-snug text-ink-2">
              {t.limits(
                new Intl.ListFormat(copy.locale, { type: "disjunction" }).format(uncovered.names),
                uncovered.all,
                // A route proposed for a trip with no dates sets the route only.
                Boolean(proposal.dates) || proposal.route.after.some((c) => c.arriveDate),
                hasKnownTrains(proposal.route.legs),
              )}
            </p>
          )}
        </div>
      )}

      {proposal.days.map((d) => (
        <div key={d.date} className="border-b border-rule px-4 py-3 last:border-b-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-[0.95rem] font-bold">{fmtDate(d.date)} {cityName(d.cityId) && <span className="mono text-[0.76rem] font-normal text-ink-3">{cityName(d.cityId)}</span>}</p>
            <p className="mono text-[0.74rem] text-ink-3">{d.summary}</p>
          </div>
          {showsMainSights(cityTier(d.cityId), d.after.length) && <p className="mt-1 text-[0.82rem] text-ink-2">{copy.mainSightsDay}</p>}
          <ol className="mt-2 flex flex-col gap-2">
            {d.after.map((it) => (
              <li key={it.placeId} className="grid grid-cols-[3.4rem_1fr] gap-x-3 text-[0.9rem]">
                <span className="mono pt-0.5 text-[0.78rem] text-ink-3">{clock(it.startMin)}</span>
                <div>
                  <span className="font-medium">{it.name}</span>
                  <a
                    href={placeMapUrl({ name: it.name, nameJa: it.nameJa, cityName: cityName(d.cityId) ?? d.cityId })}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={copy.day.openMap(it.name)}
                    className="ml-2 inline-flex min-h-6 items-center text-[0.82rem] font-medium text-accent-ink hover:underline"
                  >
                    {copy.day.map}
                  </a>
                  {it.locked && <span className="mono ml-2 text-[0.74rem] uppercase tracking-[0.1em] text-accent-ink">{t.pinned}</span>}
                  {it.shelter && <span className="mono ml-2 text-[0.74rem] uppercase tracking-[0.1em] text-ink-3">{t.shelter[it.shelter]}</span>}
                  <span className={`mono ml-2 rounded-full px-1.5 py-0.5 text-[0.74rem] uppercase tracking-[0.1em] ${CHANGE[it.change].cls}`}>{CHANGE[it.change].label}</span>
                  <p className="text-[0.82rem] leading-snug text-ink-2">{it.reason}</p>
                  {it.arriveDetail && <p className="mono mt-0.5 text-[0.78rem] text-ink-3">↳ {it.arriveDetail}</p>}
                </div>
              </li>
            ))}
          </ol>
          {d.removed.length > 0 && (
            <p className="mt-2 text-[0.82rem] text-ink-2">
              {t.out(d.removed.map((r) => r.name).join(", "))}
            </p>
          )}
          {d.warnings.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1">
              {d.warnings.map((w) => (
                <li key={w} className="border-l-[3px] border-tamago bg-tamago-soft px-3 py-1.5 text-[0.8rem] text-ink-2">{w}</li>
              ))}
            </ul>
          )}
          {d.considered.length > 0 && (
            <details className="mt-2">
              <summary className="mono cursor-pointer text-[0.78rem] uppercase tracking-[0.1em] text-ink-3">{t.leftOut}</summary>
              <ul className="mt-1.5 flex flex-col gap-1">
                {d.considered.map((c) => (
                  <li key={c.name} className="text-[0.8rem] text-ink-2"><span className="font-medium text-ink">{c.name}</span> — {c.detail}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ))}

      {status === "proposed" && (
        <div className="flex flex-wrap items-center gap-2 bg-sunk px-4 py-3">
          <form action={acceptProposal} className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <input type="hidden" name="tripId" value={tripId} />
            <input type="hidden" name="messageId" value={messageId} />
            <SubmitButton className="min-h-10 rounded-full bg-accent px-5 text-[0.9rem] font-medium text-on-accent hover:bg-accent-deep" pending={t.accepting}>{proposal.route?.verdict === "overpacked" ? t.acceptAnyway : t.accept}</SubmitButton>
            {proposal.dates && (
              <label className="order-last flex min-h-11 basis-full cursor-pointer items-center gap-2 text-[0.84rem] text-ink-2">
                <input type="checkbox" name="remember" className="size-4 accent-accent" />
                {t.remember}
              </label>
            )}
          </form>
          <form action={rejectProposal}>
            <input type="hidden" name="tripId" value={tripId} />
            <input type="hidden" name="messageId" value={messageId} />
            <SubmitButton className="min-h-10 rounded-full border border-rule bg-surface px-5 text-[0.9rem] font-medium" pending={t.rejecting}>{t.reject}</SubmitButton>
          </form>
        </div>
      )}
      {cheer && status === "accepted" && (
        <AcceptedNote planHref={onBookings ? planLinkAfterAccept(tripId, proposal) : null} label={t.answered.accepted(proposal.summary)} />
      )}
    </div>
  );
}

/** Where the focus goes once a proposal is answered and its pressed button
 *  has gone: the chat's next step when a first route brings one, else the
 *  card's own answer (the accepted note, or "Rejected"). */
export function answeredFocusTarget(card: ParentNode, chat: ParentNode | null): HTMLElement | null {
  return chat?.querySelector<HTMLElement>("[data-after-route]") ?? card.querySelector<HTMLElement>("[data-answered]");
}

/** Once Accept or Reject has gone with its answer (the card was proposed
 *  and isn't now), a focus it had, now lost to the page, goes on to what
 *  comes next, read once as it lands. Focus the traveller put elsewhere
 *  stays. */
export function focusAfterAnswer(was: ProposalStatus, now: ProposalStatus, doc: Pick<Document, "activeElement" | "body">, card: HTMLElement): void {
  if (was !== "proposed" || now === "proposed" || !focusLost(doc)) return;
  answeredFocusTarget(card, card.closest("[data-conversation]"))?.focus({ preventScroll: true });
}

/** Bento Man cheering where the buttons were. `planHref`: on Bookings, where
 *  the plan isn't on screen, a link to the change (`planLinkAfterAccept`).
 *  What comes after a first route is the chat's own next message
 *  (`after-route-message.tsx`), right under this card, so the note offers no
 *  second button for the same step. */
export function AcceptedNote({ planHref, label }: { planHref: string | null; label?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-sunk px-4 py-2.5">
      <BentoManFigure figure="head-happy" size={32} />
      {/* Where the focus goes once Accept has gone, named with what was
          accepted; not a live region, so it is read once, as it lands. */}
      <p data-answered="" tabIndex={-1} role="group" aria-label={label} className="text-[0.9rem] text-ink-2 outline-none">{t.inPlan}</p>
      {planHref && (
        <Link href={planHref} className="inline-flex min-h-10 items-center text-[0.9rem] font-medium text-accent-ink hover:underline">
          {t.seeOnPlan}
        </Link>
      )}
    </div>
  );
}
