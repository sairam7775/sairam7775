/** Which server actions meet which strength of the emergency guard
 *  (guard.ts), and which route handlers need none. Read by the tests that
 *  hold every action and route to it (`guard-coverage.test.ts`,
 *  `actions-paused.test.ts`, `routes-paused.test.ts`); nothing else. */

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

/** Route handlers without the guard, and why ("<file> <METHOD>"). */
export const ROUTES_WITHOUT_GUARD: Record<string, string> = {
  "app/api/csp-report/route.ts POST": "logs a browser's policy report, nothing else; no database",
  "app/api/reminders/stop/route.ts GET": "only sends the visitor on to the stop page; changes nothing",
  "app/auth/callback/route.ts GET": "signing in, allowed while read-only; the proxy answers it while down",
  "app/api/transit/route.ts GET": "reads only; the proxy answers it while down",
  "app/api/health/route.ts GET": "one read to say whether the database answers; answers the switch itself while down",
};

/** Route handlers refused only while down. The reminder stop link withdraws
 *  consent, so it works while read-only: it must never fail quietly. */
export const ROUTES_DOWN_ONLY = new Set(["app/api/reminders/stop/route.ts POST"]);
