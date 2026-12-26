---
type: runbook
status: accepted
code:
  - bento/vercel.json
  - bento/next.config.ts
last_reviewed: 2026-12-12
---

# Deploying

## When to use it

Setting up or changing the Vercel deployment. Day to day, **merging to `main` deploys production**, and each PR gets a preview.

## Before you start

Access to the Vercel team `bento-box` and the Supabase project.

## Settings that must be right

- **Root directory: `bento`.** The repo also holds docs and design files; without this setting, Vercel finds no `package.json`.
- **Production branch:** `main`.
- **Region:** `bento/vercel.json` pins the functions to `hnd1` (Tokyo), next to the database in `ap-northeast-1`. One chat turn makes several database round trips, so **move both together or neither** ([region move](supabase-region-move.md)).
- Security headers live in `next.config.ts`, so they apply on any host.
- **Skipping unchanged builds:** `ignoreCommand` in `bento/vercel.json` skips a deployment when nothing under `bento/` changed since the branch's last deployed commit. If that commit is gone (the branch was rewritten) or git fails, it builds rather than failing the deployment. Tested in `src/lib/vercel-config.test.ts`. A redeploy after changing only a variable is skipped too (seen 26 December 2026): the new value goes live with the next change under `bento/`.

## Environment variables

| Variable | Where it comes from | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → Data API | Production and Preview each have their own copy |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → API keys (publishable) | Safe in the browser |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → API keys (secret) | **Server only**: it bypasses every RLS policy |
| `BENTO_BOOKING_REF_KEY` | `openssl rand -base64 32` | Encrypts booking references. **Don't lose it:** rotating it makes every stored reference unreadable |
| `BENTO_MAN_PROVIDER`, `BENTO_MAN_MODEL`, `BENTO_MAN_EFFORT`, a model API key | The model provider | See [Bento Man (software)](../30-software/bento-man.md) |
| `BENTO_MONTHLY_SPEND_CAP_USD` | Owner's choice | AI spend per user per month; defaults to 20 ([costs](../40-non-functional/costs.md)) |
| `BENTO_GLOBAL_MONTHLY_SPEND_CAP_USD` | Owner's choice | AI spend for everyone together per month; defaults to 50 |
| `BENTO_RESEND_API_KEY` | Resend → API keys, sending access only | Production only. Sends the welcome email; unset, none is sent ([email](email-smtp.md)) |
| `BENTO_GOOGLE_SIGN_IN` | `1` to show "Continue with Google" | Only after the Google provider is set up in Supabase |
| `NEXT_PUBLIC_SITE_URL` | The live address, `https://bentoman.app` | Production. Built in: a change needs a new build |
| `NEXT_PUBLIC_POSTHOG_KEY`, `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID` | PostHog (EU) | Analytics and its deletion ([privacy](../40-non-functional/privacy.md)) |
| `CRON_SECRET` | Random | Protects the daily analytics-deletion retry |

Production and Preview each hold their own copy of a variable; change both when switching projects.

## The domain

`bentoman.app` is registered with Cloudflare, which also holds its DNS. Two records point it at Vercel, both "DNS only" (Cloudflare's proxy gets in Vercel's way): an A record for the domain itself and a CNAME for `www`, with the values Vercel shows under Settings → Domains. `www.bentoman.app` forwards to `bentoman.app`. The other records there belong to [email](email-smtp.md): MX, TXT and the `send` CNAME. Don't delete them, or sign-up and reset emails stop.

To move to another address, a sign-in must start and finish on the same one, so do these together: `NEXT_PUBLIC_SITE_URL` with a new build, Supabase's Site URL and redirect URLs (below), then forward the old address in Vercel so shared links keep working. Travellers sign in once more on the new address.

## Supabase settings that go with a deploy

- **URL Configuration:** Site URL `https://bentoman.app`; redirect URLs `https://bentoman.app/**`, `https://bento-zeta-six.vercel.app/**` (the address before 26 December 2026) and `http://localhost:3000/**` (and `https://*-bento-box.vercel.app/**` only if testing sign-in on previews).
- **Email templates** need a token-hash link, so they work in any browser. Supabase's default PKCE links only work in the browser that asked. Bento's own are in `bento/supabase/templates/`, ready to paste; editing them needs custom SMTP ([email](email-smtp.md)). Their links are:
  - Reset password: `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery`
  - Confirm sign up: `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email`

  An email link then stops at "Is this your account?" before signing in, so no template change is needed for that.

  Send resets from Bento's own form, not from Supabase's dashboard (Users → Send password recovery): those carry no page to return to, so the link in Bento's template doesn't work.

## How to check it worked

- The deployment shows **Ready**, and `x-vercel-id` in the response headers includes `hnd1`.
- Sign in fresh (sign out first) with each method; an existing session doesn't test the sign-in code (`knowledge` lesson "test sign-in with a fresh session").

## How to undo it

Vercel → Deployments → promote the previous deployment, or revert the merge on `main`.

## Notes

- `/api/chat` has `maxDuration` 120 seconds; check it against the plan's limit.
- A fresh database gives a working sign-up and an empty product: every city is a stub until places are verified.
