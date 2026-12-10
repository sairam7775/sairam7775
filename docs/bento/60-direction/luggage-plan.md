---
type: overview
status: draft
last_reviewed: 2026-12-10
---

# Luggage (Q8) implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tell travellers about big cases and sending bags ahead on each change of city, with an illustrated page showing how.

**Architecture:** A public, static `/guides/luggage` page built from a reusable CSS-only `Scene`. A pure `luggageNotes` function turns the trip's existing travel legs (`tripTravelDays`) into cards, which the Bookings page lists after the gaps and dismisses through `gap_dismissals`.

**Tech Stack:** Next.js 16, React, Tailwind v4, Vitest (node environment, `renderToStaticMarkup` for components). Read `bento/AGENTS.md` first: this Next.js differs from older ones.

**Spec:** [luggage design](luggage.md)

## Global Constraints

- No migration, no new runtime dependency, no change to Bento Man's prompt or tools.
- Every word shown lives in `bento/src/copy/en.ts`; every fact comes from the design's official-pages table, with "Checked 10 December 2026".
- Animations are CSS, play once, and end on the resting picture; reduced motion shows only the resting picture.
- A scene's files total at most 300 KB; alt text on each; no text inside a picture.
- Luggage notes never enter `GapReport.gaps`, `dismissed` or `blocking`.
- Failing test first. Each PR updates the docs and fills in Docs impact. Codex reviews before merge. Ask the owner before push, merge or deploy.
- Run from `bento/`: `npx vitest run <file>`, `npm run lint`, `npm run typecheck`, `npm run build`; from the root: `node tools/docs-check/check-docs.mjs`.

## Review Focus

1. Trains Bento can't work out: the card says to check, never that there's no Shinkansen (Task 3).
2. A move or send-by date already past: no card, or no send-ahead part (Task 3).
3. The same two cities moved between twice: both cards show, with distinct React keys (Task 4).
4. A fully booked trip with luggage cards, shown or dismissed: still says nothing is missing (Task 4).
5. JavaScript off, or an image that fails: every step still reads (Task 1).

---

## PR 1: the page (branch `claude/luggage-guide`)

### Task 1: The page and its scene component

**Files:**
- Create: `bento/src/components/guide/scene.tsx`, `bento/src/components/guide/scene.test.ts`
- Create: `bento/src/app/guides/luggage/page.tsx`, `bento/src/app/guides/luggage/page.test.ts`
- Modify: `bento/src/copy/en.ts` (`guides.luggage`), `bento/src/app/globals.css`
- Docs: `docs/bento/10-product/luggage.md` (new, linked from that folder's README), `docs/bento/30-software/layout.md`

**Interfaces:**
- Produces: `Scene({ name, alt, width, height, layers }: { name: string; alt: string; width: number; height: number; layers: { file: string; motion: "rise" | "roll" | "slide" | "lean" | "wave" }[] })`. It renders `/guides/<name>/base.webp`, then each layer as a full-frame image over it with class `scene-<motion>`. The frame is `role="img"` with `aria-label={alt}`; images inside have empty alt.
- Produces: anchor ids `size`, `seat`, `send` on `/guides/luggage`.

- [ ] **Step 1: Write the failing tests**
  - `scene.test.ts`: "renders the base and each layer at the same size" (one `base.webp`, one `<img>` per layer, all with the given width and height); "names the picture once" (`aria-label` is the alt; every inner `alt=""`).
  - `page.test.ts`, on the rendered page: contains `160 cm`, `250 cm`, `¥1,000`, `特大荷物スペースつき座席` inside `lang="ja"`, `¥3,160`, `10 December 2026`, the ids `size`, `seat`, `send`, and links to the four source pages in the design. With every `<img>` removed it still contains all of these.
- [ ] **Step 2: Run both; expect FAIL** (modules not found).
- [ ] **Step 3: Implement.** The page is a server component in the frame style of `LegalPage` (not added to `LEGAL_LINKS`), with a Back link to `/`. Steps are an `<ol>` per section. Motions are CSS scroll-triggered by `animation-timeline: view()` inside `@supports`, else they play on load; `animation-iteration-count: 1`, `fill-mode: both`; the reduced-motion block in `globals.css` sets `.scene-*` to `animation: none`. If a view timeline can't play once and rest, use an IntersectionObserver client wrapper whose resting state needs no JavaScript.
- [ ] **Step 4: Run tests, lint, typecheck; expect PASS.**
- [ ] **Step 5: Commit** "Add the luggage guide page".

### Task 2: The pictures

**Files:**
- Create: `bento/public/guides/luggage-size/`, `luggage-seat/`, `luggage-send/`, each with `base.webp` and its layers
- Test: `bento/src/components/guide/scene-assets.test.ts`

**Interfaces:**
- Consumes: `Scene` from Task 1.

The controller makes the art with Codex's image tool, with the approved figure attached. Cut-outs are drawn on flat green and keyed out; all files in a scene share one frame size, 1280×720.

- [ ] **Step 1: Write the failing test** "each scene's files exist and total at most 300 KB": every file the page's scenes name exists, and each folder's total is ≤ 307,200 bytes. Run; expect FAIL.
- [ ] **Step 2: Make scene 1** (`luggage-size`: `rise` tape, `lean` Bento Man), with centred eyes; screenshot it beside the approved figure, light and dark.
- [ ] **Step 3: OWNER GATE: send the owner scene 1 moving (a screen recording). Wait for a yes.**
- [ ] **Step 4: Make scenes 2 and 3** (`luggage-seat`: `roll` case; `luggage-send`: `slide` case, `wave` Bento Man). Run the test; expect PASS.
- [ ] **Step 5: Check in Chrome** signed out: 390 and 1280 px, light and dark, reduced motion, no console or CSP errors, text contrast ≥ 4.5:1.
- [ ] **Step 6: Commit** "Add Bento Man's luggage pictures". Codex review, then ask the owner to push.

## PR 2: the cards (branch `claude/luggage-cards`, after PR 1 merges)

### Task 3: Work out the notes

**Files:**
- Create: `bento/src/lib/vault/luggage.ts`, `bento/src/lib/vault/__tests__/luggage.test.ts`
- Modify: `bento/src/copy/en.ts` (`plan.luggage`)

**Interfaces:**
- Consumes: `tripTravelDays(store, state): Promise<Map<string, RouteLegAssessment[]>>`; `GapCity`. A leg with no `rides` is one Bento couldn't work out.
- Produces:
```ts
export interface LuggageNote { key: string; date: string; title: string; detail: string }
export function luggageNotes(input: {
  cities: GapCity[]; travelDays: Map<string, RouteLegAssessment[]>; today: string; dismissed: Set<string>;
}): { live: LuggageNote[]; dismissed: LuggageNote[] };
```

Rules: pairs are neighbouring stays (`nights > 0`, by `sortOrder`) in different cities, with an arrival date ≥ `today`. Big case: any ride's `line` matches `/\b(Tokaido|Sanyo|Kyushu)\b[^·]*Shinkansen/`. Check: no such ride, and a leg is missing or has no `rides`. Send ahead: the stay being left has `nights >= 2` and arrival − 2 days ≥ `today`. Key `luggage:<from>:<to>`; sorted by date.

Copy (`<line>` is the part of the ride's line before " · "):
- Title with big case or check: `<From> → <To>, <24 Nov>: got a big case?`; send-ahead only: `<From> → <To>, <24 Nov>: travel light?`
- Big case: `This trip uses the <line>. A case over 160 cm (length + width + height) needs a seat with luggage space, booked ahead at no extra cost.`
- Check: `If your train is a Shinkansen, a case over 160 cm (length + width + height) may need a seat with luggage space. Check when you book.`
- Send ahead after either: `Or send it ahead from your hotel, by <22 Nov>.`; alone: `You can send your bags ahead from your hotel, by <22 Nov>.`

- [ ] **Step 1: Write the failing tests**
  - "names the Shinkansen and the date to send by": Kyoto (5 nights) → Hiroshima 27 Nov on "Tokaido–Sanyo Shinkansen · Nozomi": title `Kyoto → Hiroshima, 27 Nov: got a big case?`; detail contains `Tokaido–Sanyo Shinkansen` and `by 25 Nov`.
  - "leaves sending ahead out after one night": no `send`.
  - "offers only sending ahead on an ordinary train": title ends `travel light?`, no `160 cm`.
  - "has no card for an ordinary train after one night".
  - "says to check when the trains aren't known" (leg without `rides`; and no entry for the date): contains `Check when you book`, never `uses the`.
  - "finds the Shinkansen on either leg through a stop" (Kyoto → Himeji → Hiroshima).
  - "ignores other Shinkansen" (`Tohoku Shinkansen · Hayabusa`).
  - "drops past moves and past send-by dates": arrival yesterday → none; arrival tomorrow → no `send`.
  - "returns nothing without dates".
  - "puts dismissed notes aside".
- [ ] **Step 2: Run; expect FAIL. Step 3: Implement. Step 4: Run; expect PASS.**
- [ ] **Step 5: Commit** "Work out luggage notes for each move".

### Task 4: Show the cards on Bookings

**Files:**
- Create: `bento/src/app/trips/[id]/vault/luggage-cards.tsx`, `luggage-cards.test.ts` beside it
- Modify: `bento/src/app/trips/[id]/vault/page.tsx`
- Docs: `docs/bento/10-product/luggage.md`, `booking-vault.md`, `docs/bento/30-software/japan-rules.md` (two rows), `00-start/open-questions.md` (Q8 answered)

**Interfaces:**
- Consumes: `luggageNotes`, `LuggageNote` (Task 3); `/guides/luggage` (Task 1); `dismissGap`.
- Produces: `LuggageCards({ tripId, notes }: { tripId: string; notes: LuggageNote[] })`, null for none.

- [ ] **Step 1: Write the failing tests** on `LuggageCards`: "links to the guide" (`href="/guides/luggage"`, label `Show me how`); "dismisses by the note's key" (hidden `gapKey`); "shows both cards when two moves share a key" (two notes, same key, two dates: both render, no duplicate-key warning); "renders nothing for no notes". In `luggage.test.ts`: "leaves the gap report alone" (`detectGaps` and `bentoManTip` on a fully booked trip give the same result with a `luggage:` key in `dismissed`).
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement.** The page loads the trip state through `SupabaseStore` in its first read group and passes `tripTravelDays` to `luggageNotes`; any failure gives no notes. Cards go after the gaps section (and after "nothing missing"), in the gap card's look; React key is `key + date`. Dismissed notes join the `DismissedGaps` list. The guide opens in the same tab.
- [ ] **Step 4: Run the full suite, lint, typecheck, build, docs check; expect PASS.**
- [ ] **Step 5: Check in Chrome** on the test account's trips: cards, dismiss, restore, 390 and 1280 px, light and dark.
- [ ] **Step 6: Commit** "Show luggage cards on Bookings". Codex review, then ask the owner to push.
