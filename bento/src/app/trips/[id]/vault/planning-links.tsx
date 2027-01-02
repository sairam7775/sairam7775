"use client";

import Link from "next/link";
import { useEffect } from "react";
import { copy } from "@/copy";
import { track } from "@/lib/analytics/client";

const t = copy.vault;
const primary = "inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-[0.9rem] font-medium text-on-accent hover:bg-accent-deep";
// The same way back beside the form or a saved booking: the page's main
// one stays at the top, under Bento Man's bubble.
const quiet = "inline-flex min-h-11 items-center rounded-full border border-rule bg-surface px-5 text-[0.9rem] font-medium text-ink hover:border-ink/30";

/** Bookings' main way out: back to the plan, where the days are planned.
 *  `beside`: a second, quiet one where the traveller is (by the form when
 *  they came from the chat's question, beside a saved booking), with no
 *  tour anchor. Counted by name, and whether the page was calm, only. */
export function BackToPlanLink({ tripId, calm, beside = false }: { tripId: string; calm: boolean; beside?: boolean }) {
  if (beside) {
    return (
      <Link href={`/trips/${tripId}`} onClick={() => track("back_to_planning", { calm })} className={quiet}>
        {t.backToPlan}
      </Link>
    );
  }
  return (
    <Link href={`/trips/${tripId}`} data-tour="back-to-plan" onClick={() => track("back_to_planning", { calm })} className={primary}>
      {t.backToPlan}
    </Link>
  );
}

/** In place of the ribbon and the gap cards before any day is planned and
 *  with nothing booked (`lib/vault/calm.ts`): nothing reads as blocking, and
 *  nothing claims no booking is needed. No buttons: the way back sits under
 *  Bento Man's bubble, and the form below has the one Add a booking.
 *  `plannable: false`: no city on the route can be planned yet, so nothing
 *  is said to wait on planned days. `booked`: something is already booked
 *  (listed below), so never "Nothing recorded yet". `sameDay`: arriving and
 *  leaving the same day, so no night or bed is mentioned (the ribbon says
 *  there are none). */
export function VaultCalm({ plannable = true, booked = false, sameDay = false }: { plannable?: boolean; booked?: boolean; sameDay?: boolean }) {
  const body = sameDay
    ? booked ? t.calm.bookedBodySameDay : t.calm.bodySameDay
    : booked ? t.calm.bookedBody : plannable ? t.calm.body : t.calm.bodyNotCovered;
  return (
    <section aria-labelledby="vault-calm" className="tile up mt-5 px-5 py-6" style={{ animationDelay: ".1s" }}>
      <h2 id="vault-calm" className="disp text-[1.15rem] font-bold">{booked ? t.calm.bookedTitle : t.calm.title}</h2>
      <p className="mt-2 max-w-[56ch] text-[0.92rem] leading-relaxed text-ink-2">{body}</p>
    </section>
  );
}

/** On arriving at the form (the chat's question) or back from a save: the
 *  form's block, with the confirmation and the way back at its top, brought
 *  to the top of the screen once the page has settled (two frames). The
 *  address's #add-booking alone didn't always hold on a phone, leaving the
 *  page at its top. So only from the top: a page that has moved (the hash
 *  scroll held, or the traveller scrolled before the page was ready to
 *  listen) stays where it is. Never once the traveller has touched,
 *  scrolled or pressed a key either: it would pull the page back from where
 *  they went. Scrolls only; takes no focus. Returns the function that stops
 *  it. */
export function rescrollForm({ target, scroll, frame, position }: { target: EventTarget; scroll: () => void; frame: (cb: () => void) => unknown; position: () => number }): () => void {
  let moved = false;
  let stopped = false;
  const onMove = () => {
    moved = true;
  };
  const kinds = ["touchstart", "wheel", "keydown", "pointerdown"];
  for (const k of kinds) target.addEventListener(k, onMove, { passive: true, once: true } as AddEventListenerOptions);
  const stop = () => {
    stopped = true;
    for (const k of kinds) target.removeEventListener(k, onMove);
  };
  frame(() => frame(() => {
    if (!moved && !stopped && position() <= 1) scroll();
    stop();
  }));
  return stop;
}

export function ScrollToForm() {
  useEffect(() => rescrollForm({
    target: window,
    scroll: () => document.getElementById("add-booking")?.scrollIntoView({ block: "start" }),
    frame: (cb) => requestAnimationFrame(cb),
    position: () => window.scrollY,
  }), []);
  return null;
}
