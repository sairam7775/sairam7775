/** Which server actions meet which strength of the emergency guard
 *  (guard.ts). Read by the tests that hold every action to it
 *  (`guard-coverage.test.ts`, `actions-paused.test.ts`); nothing else. */

/** Only set a cookie in this browser: nothing is written anywhere else. */
export const COOKIE_ONLY = new Set(["setTheme", "setBackground", "setAnalytics", "markTourSeen", "replayTours", "rememberNoUndo"]);

/** Refused only while down: a read-only site still lets travellers sign in,
 *  answer the one-time age question and read their plans. */
export const DOWN_ONLY = new Set([
  "signInWithPassword", "signInWithGoogle", "confirmSignIn", "cancelSignIn", "signOut", "confirmAdult", "leaveUnderAge",
  // An admin's second factor, needed to open /admin (and its switch status) while read-only.
  "startTwoFactorSetup", "verifyTwoFactor",
  // Reads only.
  "placesForDay", "checkSwap",
]);
