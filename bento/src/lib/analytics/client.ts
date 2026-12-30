"use client";

import type { PostHog } from "posthog-js";
import { safeError } from "./safe-error";
import { scrubEvent } from "./scrub";

/** The one door to PostHog. Nothing here runs until the traveller has said
 *  yes (`start`), and every call is a no-op before that, so feature code can
 *  call `track` without checking consent itself. The SDK itself is only
 *  downloaded after a yes.
 *
 *  What may be sent: event names, counts, durations, ids, booleans, and
 *  enum-like labels. Never chat text, a booking's title or reference, an
 *  email, a name or a birth date. Autocapture keeps no element text,
 *  session replays blank out every piece of text, attribute and field, and
 *  an error leaves without its message (`scrubEvent`). */

type Prop = string | number | boolean | null | string[];

// `ph`: the SDK, once downloaded and initialised (init runs once per page).
// `started`: capturing now, i.e. the answer is yes.
// `wanted`: the latest answer, so a "no" that lands while the SDK is still
// downloading wins.
let ph: PostHog | null = null;
let sdk: Promise<PostHog> | null = null;
let started = false;
let wanted = false;
// Until the root component has read the answer, events are held (a page's
// own effects run first). A no, or no answer, drops them unsent.
let refused = false;
// Another tab said no: the answer this page was loaded with is out of date,
// so only a new yes given here starts it.
let heardNo = false;
let pendingUser: string | null = null;
// A signed-out page asked to unlink before PostHog had started.
let forgetPending = false;

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;

export const analyticsConfigured = () => Boolean(KEY);

// Events from the moments between a yes and the SDK being ready (a cold
// page load), sent once it is. Dropped if the answer turns to no.
type Queued = ["event", string, Record<string, Prop> | undefined] | ["error", unknown, Record<string, Prop> | undefined];
let queue: Queued[] = [];
const MAX_QUEUE = 50;

function init(posthog: PostHog, key: string) {
    posthog.init(key, {
      // Through our own domain (next.config rewrites), so blockers that drop
      // third-party trackers don't hide real errors.
      api_host: "/ingest",
      ui_host: "https://eu.posthog.com",
      defaults: "2026-05-30",
      person_profiles: "identified_only",
      capture_pageview: "history_change",
      // Off: PostHog's own catcher would hand it errors as thrown, message
      // and all. Bento's listeners below send them through safeError instead.
      capture_exceptions: false,
      // Clicks are recorded by element, never by the words on it: a chat
      // bubble or a booking name must not reach analytics.
      mask_all_text: true,
      mask_all_element_attributes: true,
      session_recording: {
        maskAllInputs: true,
        maskTextSelector: "*",
        // Names also sit in attributes (aria-label="Delete Kyoto trip").
        maskAllElementAttributes: true,
        // No network requests in recordings, whatever the project settings.
        recordHeaders: false,
        recordBody: false,
      },
      // Each of these is off here so PostHog's project settings can't turn
      // it on: console output (could hold anything; recordings and the logs
      // pipeline, which skips before_send), its own page-speed capture (Bento
      // sends three numbers itself, without the element), dead clicks,
      // marketing parameters taken from the address, and features Bento
      // doesn't use.
      enable_recording_console_log: false,
      logs: { captureConsoleLogs: false, beforeSend: () => null },
      capture_performance: false,
      capture_dead_clicks: false,
      save_campaign_params: false,
      disable_product_tours: true,
      disable_conversations: true,
      disable_web_experiments: true,
      // Opted out unless told otherwise, so reset() (sign-out, withdrawal) or
      // cleared storage can only ever fall back to not capturing.
      opt_out_capturing_by_default: true,
      disable_surveys: true,
      before_send: (event) => {
        if (!event) return event;
        // No location from the IP address: Bento has no use for it (the
        // privacy page says so).
        event.properties = { ...event.properties, $geoip_disable: true };
        // Error messages removed, addresses cut to their path, at any depth.
        return scrubEvent(event);
      },
    });
}

/** The answer is yes. `answered`: someone just said so here. */
export function start(answered = false) {
  if (!KEY || typeof window === "undefined") return;
  if (answered) heardNo = false;
  if (heardNo) return;
  wanted = true;
  refused = false;
  if (started) return;
  const key = KEY;
  sdk ??= import("posthog-js").then(({ default: posthog }) => posthog);
  void sdk.then((posthog) => {
    // Initialise only if the answer is still yes now the download is done,
    // so a no that landed meanwhile leaves nothing behind.
    if (!wanted || started) return;
    const first = ph === null;
    if (first) init(posthog, key);
    else {
      posthog.__loaded = true;
      posthog.set_config({ disable_persistence: false, advanced_disable_flags: false, request_batching: true });
    }
    ph = posthog;
    posthog.opt_in_capturing();
    if (!first) posthog.startSessionRecording();
    started = true;
    if (forgetPending) {
      forgetPending = false;
      forgetUser();
    }
    if (pendingUser) posthog.identify(pendingUser);
    for (const q of queue) {
      if (q[0] === "event") posthog.capture(q[1], q[2]);
      else posthog.captureException(q[1], q[2]);
    }
    queue = [];
  });
}

// Withdrawing consent in one tab stops every open Bento tab: the answer is
// an httpOnly cookie other tabs can't watch, so this tab tells them.
const channel = typeof window !== "undefined" && "BroadcastChannel" in window ? new BroadcastChannel("bento-analytics") : null;
channel?.addEventListener("message", (e) => {
  if (e.data !== "stop") return;
  // Halted even while the SDK is still downloading, or it would start.
  heardNo = true;
  const wasOn = started;
  halt();
  if (wasOn) window.location.reload();
});

/** The answer is "no" (or changed to it): stop sending, remove what
 *  PostHog left in this browser, and (if it was running) reload so nothing
 *  queued goes out. A "no" leaves nothing of ours behind but the answer
 *  itself. Safe to call when it never started. `answered`: someone just said
 *  no here, so other tabs are told even if PostHog never ran in this one. */
export function stop(answered = false) {
  const wasOn = started;
  halt();
  if (wasOn || answered) channel?.postMessage("stop");
  // PostHog keeps batched and retrying requests after opting out; a reload
  // drops them (`halt` stops it sending them until then), and with the
  // answer now "no" the SDK never loads again.
  if (wasOn) window.location.reload();
}

function halt() {
  wanted = false;
  refused = true;
  queue = [];
  if (started && ph) {
    // Storage off first: PostHog saves on a short delay and would otherwise
    // write a fresh identity back after the cleanup below. Then reset()
    // (it clears consent; the default is opted out anyway). Flags off too:
    // reset() asks PostHog for them again, opted out or not.
    ph.set_config({ disable_persistence: true, advanced_disable_flags: true });
    ph.reset();
    ph.opt_out_capturing();
    ph.stopSessionRecording();
    // Leaving the page sends whatever is still waiting, opted out or not,
    // unless batching is off. Last: with it off, a capture goes at once.
    ph.set_config({ request_batching: false });
    // And its own timers would send it before a slow reload is answered.
    // PostHog sends nothing, waiting or retried, until this is true again.
    ph.__loaded = false;
    started = false;
  }
  if (typeof window === "undefined") return;
  const ours = (k: string) => k.startsWith("ph_") || k.startsWith("__ph_");
  for (const store of [window.localStorage, window.sessionStorage]) {
    try {
      for (const k of Object.keys(store)) if (ours(k)) store.removeItem(k);
    } catch {
      // Storage can be blocked; nothing to clear then.
    }
  }
  for (const c of document.cookie.split(";")) {
    const name = c.split("=")[0].trim();
    if (ours(name)) document.cookie = `${name}=; Max-Age=0; path=/`;
  }
}

/** Link events to the signed-in account by its internal id only. */
export function identify(userId: string) {
  pendingUser = userId;
  forgetPending = false;
  if (started && ph && ph.get_distinct_id() !== userId) ph.identify(userId);
}

/** On a signed-out page: if this browser was still linked to an account
 *  (someone signed out, or a session expired), the next person here is
 *  someone new. Done on the page, after sign-out really happened. */
export function forgetUser() {
  pendingUser = null;
  if (!started || !ph) {
    forgetPending = true;
    return;
  }
  if (ph.get_property("$user_state") !== "identified") return;
  // reset() clears consent; the traveller's "yes" still stands, so opt back in.
  ph.reset();
  ph.opt_in_capturing();
}

/** A server message as the name of its line in copy.server ("tooSlow"),
 *  never the sentence itself; "other" when it isn't one of ours. */
export function reasonOf(message: string, lines: Record<string, unknown>): string {
  return Object.entries(lines).find(([, v]) => v === message)?.[0] ?? "other";
}

export function track(event: string, props?: Record<string, Prop>) {
  if (started) ph?.capture(event, props);
  else if (!refused && queue.length < MAX_QUEUE) queue.push(["event", event, props]);
}

/** An error, sent without its message: a known type, the stack's frames
 *  and Bento's own properties (`safeError`; `scrubEvent` checks again). */
// A page that keeps failing sends the first few, not a flood.
const MAX_ERRORS = 20;
let errorsSent = 0;
const reported = new WeakSet<object>();

export function trackError(error: unknown, props?: Record<string, Prop>) {
  // Nothing is used up by an error that won't be sent or held.
  if (!started && (refused || queue.length >= MAX_QUEUE)) return;
  if (errorsSent >= MAX_ERRORS) return;
  // The same thrown object reported twice (a boundary and the window) is one.
  if (error && typeof error === "object") {
    if (reported.has(error)) return;
    reported.add(error);
  }
  errorsSent++;
  const safe = safeError(error);
  if (started) ph?.captureException(safe, props);
  else queue.push(["error", safe, props]);
}

// Errors nothing caught, in place of PostHog's capture_exceptions (marked
// unhandled in `source`). Held like any event until the answer is known,
// and dropped on a no. Never throws: a broken error object is skipped.
if (typeof window !== "undefined") {
  const send = (thrown: unknown, source: string) => {
    try {
      trackError(thrown, { source, unhandled: true });
    } catch {
      // Nothing to report with.
    }
  };
  window.addEventListener("error", (e) => send(e.error, "onerror"));
  window.addEventListener("unhandledrejection", (e) => send(e.reason, "unhandledrejection"));
}
