import { CONTACT } from "./contact";

/** The words for while Bento is paused by the emergency switches
 *  (lib/maintenance), re-exported as `copy.maintenance`. Kept apart so the
 *  proxy, which draws the maintenance page, loads only these. They promise
 *  nothing the site can't keep: there are no backups, and the switch may be
 *  on because data is at risk, so no "kept", "safe" or "nothing is lost"
 *  (maintenance-copy.test.ts). */
export const maintenance = {
  // The 503 page (BENTO_MAINTENANCE=down).
  pageTitle: "Bento is resting for a bit",
  downTitle: "Bento is resting for a bit",
  downBody: "Trips, bookings and Bento Man are paused while we fix something. The guides still work, and this page will say when your trips are back.",
  downStill: "The guides and the home page still work.",
  backBy: (when: string) => `Back by: ${when}`,
  noteLabel: "From us:",
  retry: "Try again",
  guides: "Read the guides",
  home: "Home page",
  contact: `Questions? Write to ${CONTACT}.`,
  // The strip at the top of pages still served while down.
  downStrip: "Bento is resting for a bit: trips and Bento Man are paused. The guides still work.",
  // The strip at the top of every page while read-only. No "share": a new
  // share link is a write.
  readonlyStrip: "Changes are paused for a little while. You can still open, print and download your plans.",
  // One sentence for every refused write.
  paused: "Changes are paused for a little while, so that wasn't saved. Try again later.",
  // The chat while read-only (the plan is there to read) and while down (it isn't).
  chatPausedReadonly: "Bento Man is resting while changes are paused. Your plan is still here to read; ask again later.",
  chatPausedDown: "Bento Man is resting for a bit. Try again later.",
  readerPaused: "Reading confirmations is paused for a little while. Try again later.",
  // Sign-in pages while paused.
  signInPaused: "Signing in is paused while Bento rests. Try again later.",
  signUpPaused: "New accounts are paused for a little while. Try again later.",
  resetPaused: "Password resets are paused for a little while. Try again later.",
  // Settings → Password while read-only: a reset link signs the person in,
  // but the new password can't be saved.
  passwordPaused: "Changes are paused for a little while, so a new password can't be saved yet. You're signed in; try again later.",
  // Delete account while paused: there is no queue, so say how to ask.
  deletePaused: `Deleting an account is paused for a little while. To have yours deleted, write to ${CONTACT} from the address you signed up with, and we'll do it by hand.`,
  // The stop link in a trip reminder while down (read-only lets it through).
  stopPaused: "Stopping reminders is paused for a little while, and no reminder is sent while it is. Open this link again later to stop them.",
  // A form whose button is off while read-only.
  formPaused: "Saving is paused for a little while.",
  // The banner (BENTO_BANNER).
  bannerLabel: "Notice",
  dismiss: "Dismiss this notice",
};
