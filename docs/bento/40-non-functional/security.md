---
type: non-functional
status: accepted
implementation: shipped
code:
  - bento/src/lib/guards/
  - bento/src/lib/security/
  - bento/src/lib/supabase/
  - bento/src/proxy.ts
  - bento/supabase/migrations/0029_security_hardening.sql
last_reviewed: 2027-01-02
---

# Security

## Target

| # | Requirement |
|---|---|
| S1 | Every user table has row-level security; travellers reach only their own rows |
| S2 | Supabase is only called from the server; session cookies are httpOnly, and https-only in production; there's no browser-side Supabase client |
| S3 | Every password, reset and two-factor attempt passes `authGate` (rate limits per visitor address, per email, and per account) **before** Supabase is asked; when the limiter can't answer, the attempt is refused |
| S4 | An email link never signs straight in: `/auth/confirm` shows the account and needs **Continue**, bound to that account |
| S5 | A content security policy is **enforced** in production; violations are reported. A stricter script policy (a nonce per request, no `'unsafe-inline'` for scripts) waits behind a switch, off by default |
| S6 | Redirects after sign-in go through `safeNext` ("starts with /" isn't enough: `//evil` leaves the site, and so does `/.//evil` once its dots are worked out) |
| S7 | Every new view revokes insert, update and delete from `anon` and `authenticated`; every `SECURITY DEFINER` function sets a safe `search_path` |
| S8 | The database bounds direct writes: row caps per parent, 90 nights a city, a year a trip, and 1 MB a statement and 10 MB a day per account |
| S9 | Stored booking references are encrypted at rest (AES-256-GCM), never logged, never put in a model prompt. Pasted confirmations are redacted before the model reads them, as a best effort for labelled references ([booking vault](../10-product/booking-vault.md)) |
| S10 | Admin pages and actions need an admin **and** a second factor this session (`requireAdmin()`) |
| S11 | The scheduled job's bearer check is timing-safe; the server doesn't advertise its software |
| S12 | Chat input can't reach anyone else's data: Bento Man's tools reach only the signed-in traveller's own trip. In code, everything the model reads from outside Bento's own code (messages, stored rows, tool results) is cleaned of hidden characters and of Bento's framing names, and a reply repeating eight or more consecutive words of his instructions is withheld, with at most one word of that run streamed first, across tool rounds too. Words are compared after case, NFKC and invisible and default-ignorable characters are set aside; look-alike letters, hyphens or spaces inside words and filler words between them are known gaps. Prompt passages that are advice for the traveller, the emergency numbers first, are listed in code and never withheld. A refused call's streamed text is replaced on screen before the reply is saved. Keeping to scope and refusing paraphrase or translation of his instructions are model behaviour, checked by the live eval only ([Bento Man (software)](../30-software/bento-man.md)) |
| S13 | Who is signed in is only ever `getUser()`'s answer, which sends the token to Supabase: never `getSession()` or `getClaims()`, which read the cookie. Since supabase-js 2.121, `getSession()` returns a stored session whose token hasn't expired even when its refresh failed; Bento doesn't read it. Bento offers no passkey sign-in: the library now enables passkeys with no switch to turn them off, so whether Supabase accepts one is the project's own Auth setting |

## How it's checked

- Unit tests run on every change (`npm test`); see Evidence.
- Supabase's security advisors after every schema change. On 13 November 2026, Tokyo and Mumbai showed the same findings, all expected:
  - views that run with their owner's rights, on purpose, to hide unverified fields;
  - the shared-trip function open to anyone;
  - tables with RLS on but no policy, which only database functions use.
- A fresh sign-in after any deploy that touches sign-in (see [deploying](../50-operations/deploying.md)).
- A security review checklist: `knowledge/checklists/security.md` in the shared knowledge base.

## Evidence

- S3: `bento/src/lib/guards/__tests__/auth-limit.test.ts`. Live check, 13 November 2026: a fresh sign-in and a 2FA code each recorded a limiter bucket on Tokyo.
- S2: `bento/src/lib/supabase/cookie-options.test.ts`.
- S13: `bento/src/lib/supabase/refresh-failure.test.ts`, on the real client over a fake Supabase: a valid session, an expired one whose refresh fails, an unexpired one whose refresh fails (Supabase's answer for the token decides) and none; no source file calls `getSession()`, `getClaims()` or any passkey or WebAuthn API.
- S4: `bento/src/lib/pending-sign-in.test.ts`, `bento/src/app/__tests__/confirm-sign-in.test.ts`.
- S5: `bento/src/lib/security/csp.test.ts`, `bento/src/proxy.test.ts` (the switch), `bento/src/app/api/csp-report/route.test.ts` (what a report logs, and its limits); `client-imports.test.ts` keeps zod out of the browser bundle (its `Function("")` probe broke the policy). Live check: the enforced header is served (13 November 2026).
- S6: `bento/src/lib/safe-next.test.ts`.
- S7: `bento/src/lib/db/definer-functions.test.ts`; migration `0013_lock_public_views.sql`.
- S8: migration `0029_security_hardening.sql`, tested on PGlite (31 checks, 30 October 2026) and applied to both projects.
- S9: `bento/src/lib/vault/__tests__/crypto.test.ts`, `redact.test.ts`.
- S11: `bento/src/lib/security/bearer.test.ts`; `poweredByHeader: false` in `next.config.ts`.
- The security review of 30 October 2026, with Codex reviews of the fixes: PR #64.

## The stricter script policy

`BENTO_CSP_STRICT` (`bento/src/lib/security/csp.ts`, read by `bento/src/proxy.ts` on each request) has three modes:

- **off** (unset, or any other value): today's policy from `next.config.ts`, exactly as before.
- **report-only**: today's policy is still enforced; the proxy adds the stricter one as `Content-Security-Policy-Report-Only`, so browsers report what it would block and block nothing more.
- **enforce**: the proxy sends the stricter one as `Content-Security-Policy`. `next.config.ts` still sends today's on every path (static files keep a policy); on pages the proxy's replaces it, and a host that sent both would enforce both, which allows only what the stricter one allows, since the two differ only in `script-src`.

The stricter `script-src` is `'self' 'nonce-…' 'strict-dynamic'`: a script runs only if it carries this request's nonce (16 random bytes, new every request) or was loaded by one that does. Next.js reads the nonce from the request's policy header and puts it on its own scripts, inline and file; the proxy replaces any policy header a visitor sent, so nobody picks the nonce. Bento has no inline script of its own: no theme script (the theme is a cookie read on the server), no JSON-LD, no `dangerouslySetInnerHTML`; posthog-js and Lottie load as Bento's own chunks, and PostHog's extra files from `/ingest/static` are allowed by `'strict-dynamic'`. Every other directive is today's. Styles keep `'unsafe-inline'`: React's `style={…}` attributes can't carry a nonce, and pages use them.

A nonce needs a page rendered per request. Every Bento page already is: the root layout reads cookies (theme, background, analytics answer), so the build's route table shows every page as dynamic, and turning the switch on changes no page's rendering. The only prerendered routes are the icons, the manifest, the social card and `/_global-error`, which is Next's own default error page, not Bento's. When the root layout itself fails, Next answers that request with an empty page shell and draws Bento's whole-app error page (`global-error.tsx`) with scripts; in a production build with the policy enforced, that shell's scripts carried the request's nonce (31 December 2026). Its Try again is a button that reads again in place. Without scripts a root-layout failure shows an empty page: a known limit, since Next draws that page only with scripts. Hashes (Next's experimental `sri`) were not chosen: they cover script files, not Next's inline scripts, which would still need `'unsafe-inline'` or a hash per page.

Its reports go to `/api/csp-report?policy=strict`. The endpoint logs one line per report, `CSP violation` with the policy (`current` or `strict`), the directive, the blocked origin (cut to 200 characters) or a fixed word (`inline`, `eval`, `wasm-eval`, `self`, `data`, `blob`; browsers send a scheme's word alone, and `url` or `other` for anything else) and how often this server has seen that, never an address with its path or query, a script sample or anything from the page; at most five a request and 30 lines a minute per server (then `CSP reports not logged` with how many), counting at most 200 kinds in memory.

## The emergency switch in the proxy

`BENTO_MAINTENANCE` ([deploying → emergency switches](../50-operations/deploying.md#emergency-switches)) is read first in `bento/src/proxy.ts`, before the session check, from the environment only. While `down`, the proxy asks Supabase nothing: the pages it still serves need no session, and everything else gets the maintenance page, which carries its own policy (`default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:`, no script at all) or 503 JSON. The pages it still serves keep the stricter script policy's nonce when `BENTO_CSP_STRICT` is on. While `readonly`, the session check, the sign-in redirect and the age question run as usual; only writing API calls are refused in the proxy, and server actions meet their own guard (`lib/maintenance/guard.ts`), because the proxy's answer to one would be an error on the page. Server actions (a POST with `Next-Action`, nothing else) are let through to that guard while down too, without a session check; the guard answers before anything is read. A GET or HEAD carrying the header is not a server action: until review it let the whole signed-in page through while down, which `proxy.test.ts` now checks for every signed-in area.

## Known gaps

- `authGate` doesn't cover someone calling Supabase Auth directly with the public key; only Supabase's own per-IP limits apply there. A CAPTCHA (such as Turnstile) turned on in Supabase would close it; that's the owner's decision.
- Row caps can be overshot slightly by parallel requests (accepted in the review).
- Today's enforced policy still allows `'unsafe-inline'` scripts. The stricter one below is built and tested, but off on the live site until the owner turns it on ([deploying](../50-operations/deploying.md)). Both keep `'unsafe-inline'` for styles.
- Leaked-password protection needs Supabase's paid plan.
- A security event log is planned, not built.

Agent rules: [bento/CLAUDE.md](../../../bento/CLAUDE.md), "Invariants".
