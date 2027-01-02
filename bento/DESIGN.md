---
version: 1
name: Bento
description: A Japan trip planner drawn as a bento box. Lacquer-dark frames hold compartment tiles in food colours on warm rice white. One accent, salmon, carries every primary action; umeboshi red is reserved for what blocks a trip and edamame green for what is fine. Type is Japanese-made — Zen Maru Gothic's rounded headlines and Zen Kaku Gothic New's plain body — so a place name in kanji sits in the same voice as the English around it. Shapes are soft (20px tiles, 30px boxes, pill buttons); motion is tiles settling into place, bars filling and a hopping umeboshi for loading.

colors:
  # Light (default). Source of truth: bento/src/app/globals.css
  paper: "#fbf8f3"          # rice — the page
  surface: "#ffffff"        # a tile
  sunk: "#f3eee8"           # a tile's well, empty states, skeletons
  lacquer: "#221c1e"        # the box frame, user chat bubbles, date badge
  rice: "#fbf8f3"           # text on lacquer
  ink: "#221c1e"
  ink-2: "#4a4145"
  ink-3: "#5f575c"
  rule: "#eae3dc"
  accent: "#ff7757"         # salmon — primary actions only (a fill)
  accent-deep: "#e85f3f"
  accent-soft: "#ffe9e2"
  accent-ink: "#b34128"     # salmon as text: links, labels, focus ring
  on-accent: "#221c1e"      # text on a salmon fill
  ume: "#bf2e34"            # blocking
  ume-soft: "#fbe2e3"
  on-ume: "#ffffff"         # text on an ume fill
  ume-bright: "#f26b6f"     # ume as text on lacquer (both themes)
  edamame: "#2a7645"        # fine / covered
  edamame-soft: "#e2f4e8"
  tamago: "#875d00"         # tight / worth knowing
  tamago-bright: "#ffc94a"
  tamago-soft: "#fff3d1"
  lavender-soft: "#e4e7fb"

colors-dark:
  paper: "#171213"
  surface: "#221c1e"
  sunk: "#2a2325"
  lacquer: "#0f0c0d"
  rice: "#fbf8f3"
  ink: "#fbf8f3"
  ink-2: "#d5cdc9"
  ink-3: "#b3a9ae"
  rule: "#3a3235"
  accent: "#ff8a6e"
  accent-deep: "#ff7757"
  accent-soft: "#3a231d"
  accent-ink: "#ff8a6e"
  on-accent: "#221c1e"
  ume: "#f26b6f"
  ume-soft: "#3a1f21"
  on-ume: "#221c1e"
  edamame: "#6fcb8e"
  edamame-soft: "#1e3327"
  tamago: "#ffd066"
  tamago-bright: "#ffc94a"
  tamago-soft: "#3a2f14"
  lavender-soft: "#262a3f"

typography:
  display-xl:   # trip title
    fontFamily: "'Zen Maru Gothic', 'Zen Kaku Gothic New', system-ui, sans-serif"
    fontSize: 48px
    fontWeight: 900
    lineHeight: 1
    letterSpacing: -0.01em
  display-lg:   # page titles ("Your trips", "What's still missing")
    fontFamily: "'Zen Maru Gothic', sans-serif"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 1.15
  display-md:   # day heading, section heads
    fontFamily: "'Zen Maru Gothic', sans-serif"
    fontSize: 24px
    fontWeight: 700
  title:        # card and panel titles
    fontFamily: "'Zen Maru Gothic', sans-serif"
    fontSize: 16px
    fontWeight: 700
  body-md:
    fontFamily: "'Zen Kaku Gothic New', system-ui, sans-serif"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: "'Zen Kaku Gothic New', sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  label:        # form labels
    fontFamily: "'Zen Kaku Gothic New', sans-serif"
    fontSize: 13px
    fontWeight: 500
  data:         # times, dates, fares, durations
    fontFamily: "'DM Mono', ui-monospace, monospace"
    fontSize: 12px
    fontWeight: 400
  eyebrow:      # small uppercase tags ("DAY 3 · SUN", "BLOCKING")
    fontFamily: "'DM Mono', monospace"
    fontSize: 11px
    fontWeight: 400
    letterSpacing: 0.1em
    textTransform: uppercase

rounded:
  sm: 12px      # inputs
  tile: 20px    # compartments, cards, chat panel
  box: 30px     # the lacquer box
  full: 9999px  # buttons, chips, badges

spacing:
  base: 4px
  gap-tight: 8px
  gap: 16px
  gap-loose: 24px
  page-x: 16px / 24px / 40px   # phone / tablet / desktop
  max-width: 1680px            # trip page; lists and forms narrower (768–1152px)

elevation:
  tile: "0 1px 2px rgba(34,28,30,.04), 0 16px 36px -20px rgba(34,28,30,.25)"
  tile-dark: "0 1px 2px rgba(0,0,0,.3), 0 16px 36px -20px rgba(0,0,0,.6)"

components:
  button-primary:
    backgroundColor: "{colors.accent}"
    hoverBackground: "{colors.accent-deep}"
    textColor: "{colors.on-accent}"   # dark: white on salmon is 2.6:1
    rounded: "{rounded.full}"
    minHeight: 40px
    padding: 10px 20px
  button-secondary:
    backgroundColor: "{colors.surface}"
    border: "1px solid {colors.rule}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    minHeight: 40px
  button-quiet:   # sign out, delete, remove
    backgroundColor: transparent
    hoverBackground: "{colors.sunk}"   # ume-soft for destructive
    textColor: "{colors.ink-2}"
    rounded: "{rounded.full}"
    minHeight: 36px
  back-link:
    backgroundColor: "{colors.surface}"
    elevation: "{elevation.tile}"
    rounded: "{rounded.full}"
    minHeight: 40px
    label: "← <where it goes>"
  text-input:
    backgroundColor: "{colors.paper}"
    border: "1px solid {colors.rule}"
    rounded: "{rounded.sm}"
    minHeight: 44px
    typography: "{typography.body-md}"
  tile:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.tile}"
    elevation: "{elevation.tile}"
  box:
    backgroundColor: "{colors.lacquer}"
    rounded: "{rounded.box}"
    padding: 12px
  day-chip:
    width: 115px
    rounded: "{rounded.tile}"
    active: "lacquer background, rice text"
  chat-bubble-user:
    backgroundColor: "{colors.lacquer}"
    textColor: "{colors.rice}"
    rounded: "20px 20px 6px 20px"
  chat-panel:
    rounded: "{rounded.tile}"
    height: "viewport − 136px on desktop (sticky); min(80dvh, 720px) on phone"
  proposal-card:
    backgroundColor: "{colors.paper}"
    border: "1px solid {colors.rule}"
    header: "{colors.sunk}"
  gap-ribbon:
    blocking: "{colors.ume-soft} background, one ume bar per uncovered night"
    fine: "{colors.surface}, edamame bars"
---

## Overview

Bento plans a first trip to Japan and tells the truth about it. The interface is a **bento box**: a lacquer-dark frame (`{colors.lacquer}`) holding compartments (`{components.tile}`) whose height is the time a stop takes. Over-packed days visibly spill past the line where the day's budget ends — the layout makes the problem legible before a word is read.

The page is warm rice white (`{colors.paper}`), never pure white; tiles are white (`{colors.surface}`) and float on a soft, low shadow. Food colours carry meaning and nothing else:

- **Salmon** (`{colors.accent}`) — the single accent. Primary buttons, links that move you forward, focus rings. If two things on screen are salmon, one of them is wrong. As a fill it carries dark text (`text-on-accent`); as text, a link or the focus ring it is `{colors.accent-ink}`, the shade that reads on rice white.
- **Umeboshi** (`{colors.ume}`) — something blocks the trip: a night with no bed, an over-packed day.
- **Edamame** (`{colors.edamame}`) — covered, fine, accepted.
- **Tamago** (`{colors.tamago}`) — tight, or worth knowing.

**Key characteristics**
- Japanese-made type for an English interface: Zen Maru Gothic headlines (rounded, like station and shop signage), Zen Kaku Gothic New body, DM Mono for every number a traveller might act on — times, fares, dates.
- Soft geometry throughout: 20px tiles, 30px boxes, pill buttons and chips. No hard corners on anything you can touch.
- One elevation tier (`{elevation.tile}`). Depth comes from the lacquer frame, not stacked shadows.
- Proposals, never silent edits: anything Bento Man suggests arrives as a card with Accept / Reject.
- Light and dark follow the system unless the traveller picks one in Settings → Appearance → Theme. Dark mode is a palette swap on the same variables, not a separate design.

## Colors

Use the Tailwind tokens (`bg-paper`, `text-ink-2`, `border-rule`, `bg-accent`) — never raw hex in components. Each token has a dark value (`colors-dark`) applied under `prefers-color-scheme: dark` by overriding the CSS variables on `:root`.

> Implementation note: the dark palette must override variables on `:root` inside the media query. A nested `@theme` block inside `@media` is hoisted by Tailwind v4 and applies unconditionally — that bug once made the app permanently dark.

Text: `{colors.ink}` for headings and body, `{colors.ink-2}` for secondary copy, `{colors.ink-3}` for captions and metadata only (it passes 4.5:1, but it is quiet — never use it for anything the traveller must read to act).

**Contrast.** Every text colour passes WCAG 2.2 AA (4.5:1) on paper, surface, sunk and the soft fills, in both themes; the focus ring passes 3:1. Salmon text is `text-accent-ink`, never `text-accent` (2.5:1), except on lacquer, where salmon itself reads. Text on a salmon fill is `text-on-accent`, on an ume fill `text-on-ume`, and ume as text on lacquer is `text-ume-bright`. A new colour pair gets checked before it ships (Lighthouse or axe on the page).

## Typography

| Role | Face | Size / weight |
|---|---|---|
| Trip title | Zen Maru Gothic | 40–48px / 900 |
| Page title | Zen Maru Gothic | 30px / 700 |
| Section / day | Zen Maru Gothic | 24px / 700 |
| Card title | Zen Maru Gothic | 16px / 700 |
| Body | Zen Kaku Gothic New | 15px / 400, line-height 1.6 |
| Secondary | Zen Kaku Gothic New | 14px / 400 |
| Label | Zen Kaku Gothic New | 13px / 500 |
| Data | DM Mono | 12px |
| Eyebrow tag | DM Mono | 11px uppercase, +0.1em |

**Principles**
- Headlines use the `.disp` class or `h1–h4`; they get `text-wrap: balance`.
- Minimum readable size is 12px. Anything a traveller taps or must read to decide is at least 13px.
- Uppercase mono is for short tags only (`DAY 3 · SUN`, `BLOCKING`). Never for sentences — a proposal summary is a sentence.
- Fonts are self-hosted with fontsource. Both Zen faces are split by unicode-range, so Japanese place names (伏見稲荷大社, 姫路城) render in the same family and only the glyph ranges used are downloaded. Only these weights are loaded: Maru 700/900, Kaku 400/500/700, Mono 400/500. Any other weight shows as the nearest loaded one (font-semibold as 700; font-extrabold as 900 in a headline, 700 in body text). All come from one generated stylesheet, `src/app/fonts.css` (`npm run fonts`). Arrows and check marks (← → ↗ ✓) are drawn by the system font: the Zen fonts keep them only in their Japanese files, and one back arrow cost a page a file of kanji. The home page preloads the three Latin files its first screen draws (Kaku 400 and 500, Maru 900; `src/lib/fonts/hero-preload.ts`), so the hero is drawn in its own fonts rather than swapping in later.
- The **logo wordmark** is outlined from Bricolage Grotesque 800 (`public/logo/`, `scripts/build-wordmark.mjs`) and stays as drawn; it is artwork, not live text.

## Layout

- **Trip page:** two columns on desktop — the plan (fluid) and Bento Man (`minmax(380px, 34%)`). The chat is sticky and sized to the viewport so its input is always visible. On a phone, the day selector sticks below the safe area with a paper background; the "Ask Bento Man" dock at the foot of the screen opens the chat as a bottom sheet over the day. A bottom sheet with a text field (the chat, Add a place) rests on top of the on-screen keyboard while it is open (`useSheetAboveKeyboard`, `components/above-keyboard.ts`, from `window.visualViewport`): phones shrink only the visible part of the page, so a sheet fixed to the bottom would sit under the keyboard. Chrome on Android also stops reporting the gesture bar's bottom inset when the keyboard opens and shrinks the visible part by that much less than the keyboard covers, so the sheet rises by the inset it dropped too; Safari keeps its inset and gets nothing extra. A gap under 100px is not a keyboard (a desktop window's scrollbar), so nothing moves there. One way for Chrome on Android and Safari on iPhone; the viewport meta tag is left as it is.
- **Header:** one row — logo (→ your trips), back link, page badges, sign out.
- **Lists and forms:** a single readable column, 768–1152px.
- Spacing is a 4px grid; 16px between related blocks, 24px between sections.

## Elevation

One shadow (`{elevation.tile}`) for tiles and floating pills. The lacquer box has no shadow — it is the ground the tiles sit in. Hover lifts a tile 2px (`.lift`), only where the pointer can hover: a touch screen keeps hover on the last thing tapped, so a tapped tile would stay up.

## Components

- **Buttons** — primary salmon pill; secondary white pill with a rule border; quiet text buttons for sign out / delete / remove (destructive ones turn ume on hover and **always confirm**). Buttons look at least 36px tall (quiet in-row ones) or 40px (the rest). Where a finger needs it most the hit area is at least 44×44px: the header (logo, back link, Guides, Settings and Sign out), the analytics banner's Allow and No thanks, Show password (it fills its field's height), the trips list's Delete and "How did it go?", Bento Man's example prompts, and a trip's ticks and radios (their whole label, at least 44px tall). A control that should keep its smaller look takes the `tap` class (`globals.css`), which grows the hit area around it without changing the look, as long as the gap to its neighbours leaves room; `tap.test.ts` lists them. Other controls, such as the day box's in-row buttons and the tour card's, are still 36–40px.
- **Submit buttons** show a pending label ("Creating…", "Saving…", "Applying…", "Signing out…", "Re-planning…", "Opening Google…") and disable while pending: use `SubmitButton` (`components/form-controls.tsx`) for any button that waits on a server action or a redirect, so a tap is answered until the result arrives.
- **Pressing** — everything pressable shows a press, from one set of rules in `globals.css` ("Press"), so a new control gets it without doing anything. It shows as soon as the browser counts a press: a quick tap when the finger lifts (Chrome then holds the pressed look about 150 ms), a held touch after the browser's short press delay, a mouse button at once. On a phone Tailwind's `hover:` colours never show (they wait for a pointer that can hover), so this is the only sign there that a tap landed. The control takes a tint of its own text colour (8%): darker on a light fill, lighter on a dark one. Salmon lightens instead, so its dark text keeps its contrast; a text link (styled `underline` or `hover:underline`) thickens its underline and doesn't move, because it can sit on any sky; a quiet delete button (`hover:bg-ume-soft`) turns the pink of its hover, which a phone never shows. Where `color-mix()` is unknown (Safari before 16.2, Chrome before 111) there is no tint, only the sink. Buttons, pills, chips and tabs also sink to 97%, in 90 ms, back out in 160 ms. Tiles, lifted cards (`.lift`, which also comes back down), rows and tick rows change tone only; give a wide row or card `press-flat` for the same. `press-none` turns it off, for the dim layer behind a sheet. A disabled control shows nothing; under reduced motion only the tint changes; focus rings are unchanged. `press-feedback.test.ts` checks the rules and the pressed contrast in both themes and on every seasonal sky; the journey holds a button down and reads the built stylesheet.
- **Inputs** — paper background, rule border, 12px radius, 44px tall. On a touch screen every text field, text area and select is 16px (one unlayered rule in `globals.css`, checked by `field-size.test.ts`), because Safari on iPhone zooms the page into a smaller one when it gets focus; desktop keeps the smaller size; pinch zoom stays on (the viewport meta tag is never used to stop it). Date and time fields drop the browser's own look (`appearance: none`, border-box, `min-width: 0`, one base-layer rule in `globals.css`, checked by `field-size.test.ts` and the journey at 382px): Safari on iPhone otherwise gives a full-width one a minimum width of the longest date and switches it to content-box, so it sticks out past its card. They match a text field's width and height, the value left-aligned, and a field's own width class still wins. With that look gone, Safari on iPhone draws an empty date or time field as a blank box, so every date and time field is a `DateInput` or `TimeInput` (`components/form-controls.tsx`), which puts a hint over an empty one: "Date", "Time" ("Date and time" for both). It shows only on iPhone and iPad (`@supports (-webkit-touch-callout: none)`, which only WebKit there knows). Elsewhere the browser fills an empty field itself, so there is no second hint: Chrome on a computer draws "yyyy/mm/dd" and "--:--", Safari on a Mac today's date in grey, and Chrome on Android "mm/dd/yyyy" in a date field (seen on one phone, 2 Jan 2027; its time field is expected to do the same but wasn't checked). The hint reads as a placeholder (caption grey, where the field's text starts, the field's size, no halo), lets a tap through, dims with a disabled field and never prints; a filled field shows its value alone. Screen readers skip it: each field keeps its own label, or an `aria-label` where a time sits beside its date. Layout classes for such a field (a width, `flex-1`) go in `boxClassName`, on the box that holds the hint. Date fields open the calendar on a click anywhere in the field; an end date can't precede its start.
- **Day chips** — horizontal strip, one per date; the active day is lacquer with rice text; a thin bar fills with the day's active time, ume when over budget.
- **The day box** — lacquer frame; compartments sized by duration; pin / ↑ / ↓ / remove on each stop. The city tile's label ("Miyajima · Main sights only") is the day's own city and how well Bento knows it, also for a day trip off the route. In a city Bento knows by its main sights only, a planned day has one ink-2 line under that label: "Planned from the main sights here. There may be more worth adding."
- **Bento Man panel** — header (Bento Man's head + name + "Nothing changes until you accept it"), scrolling conversation, input pinned to the bottom. User messages are lacquer bubbles on the right; Bento Man's are sunk speech bubbles beside his head, their tail pointing at him (see "Bento Man, the figure"). Empty state offers example prompts as chips. Under a proposal just rejected, while it is the last message, one scripted line in his bubble says what to say instead (other cities, nights or order; what to add, drop or swap; which dates), with "Suggest a different route" as a chip after a rejected first route, filling the box only. An alert from a failed send goes once something later works (a proposal answered, the scripted chat moving on to its next step, a message sent), never when the step merely ends. The line is said in the chat's live region, emptied first so the same words are heard again; a page loaded with it already there says nothing. On a touch screen, sending lets the box go, so the on-screen keyboard goes down while the reply and any proposal arrive, and the reply doesn't raise it again; with a real keyboard the box keeps the focus for the next question. Starters and example chips still fill and focus the box.
- **Proposal card** — paper card with a sunk header ("**Proposal** · summary"), the route or days as they would be, change tags (new / moved / out), warnings in tamago, and Accept / Reject. A day in a city known by its main sights only has the day box's main-sights line under its date, and so does that day on the downloaded sheet. The companions' shared sheet has it only for days in a city on the route, not yet for a day trip off the route. A route says in words what Bento can plan at each stop (once for the whole route when every stop is the same), lists its trains (a day trip's way back folded into "there and back", each opening to its lines and stations), and, when some places you sleep can't be planned yet, a tamago note above Accept that leads with what accepting does give you. Never the engine's verdict word or tier names.
- **Travel day** — a moving day has a tile above its box with that day's trains from Bento's own train data (summary, then each line, stops, time, fare and note), and a link to keep the tickets in Bookings. Its day chip shows "→" before the city.
- **Maps** — quiet Map links on planned and proposed places, and Directions links on train journeys, open Bento's own places and station endpoints in Google Maps.
- **Trip actions** — one row of secondary pills under the trip's route: Edit trip, Download plan and Share plan (a green dot while a link is out). The open one's panel sits below the whole row, one at a time, never between the pills. Changing or ending a share link is a quiet button that confirms. On a phone, "Ask Bento Man" rests in a dock along the foot of the screen (`ask-dock.ts`): a paper strip edge to edge with a rule on top, the salmon pill across its width (at most 28rem, centred, so a tablet's is a phone's size), above the bottom safe area; on a short screen (a phone held sideways, 500px tall or less), where the day strip takes the top, the dock is slimmer (a 40px pill). It is opaque and full width on purpose: a button floating over the page covered the right end of whatever came under it (a Don't ask button, the Bookings bar, a field's label), so a tap there opened the chat. The page ends above the dock like the screen's own edge: the plan and Bookings keep room under their last lines (`ROOM_FOR_ASK_DOCK`), a focused field is scrolled clear of it (`scroll-padding-bottom`), and nothing on the page keeps room for it by hand. While the on-screen keyboard is up (the visible part of the page a keyboard's height shorter than the window, wherever it has slid, or a text field just focused on a touch screen while its keyboard rises: `dock-aside.ts`) the dock steps below the foot of the page, so it never shows half cut off above the keyboard. It comes back when the keyboard closes, even when the field keeps the focus (Android's Back), steps aside again when typing reopens it, and stays in sight whenever the focus is in it, so a focused control is never off screen. A browser that never reports the keyboard keeps it aside while a text field has the focus; it moves without a transition and nothing on the page shifts. It opens the single chat panel as an 85dvh sheet over the day, with a dim backdrop and a close button. The journey checks at phone sizes, upright and sideways, by touch point, that no link, button or field rests under it.
- **Plan a Japan trip** — the one way to start a trip on the trips list, a card under the trips. Its page has three tabs under the title, a sunk pill with the open tab in lacquer and a salmon border, like a checked pill: "Plan your own" (the default), "Ready-made trips" (`?tab=ready-made`) and "Blank trip" (`?tab=blank`). Below 640px they read "Your own", "Ready-made" and "Blank" (their names stay the full labels), so three fit a 360px phone on one line. The address is the only record of the open tab, so the server renders it and Back restores it; switching replaces the address, no reload. Every panel stays mounted, the others `hidden`, so each keeps what was typed. With no ready-made trip to offer, the form and the blank trip are the two tabs. "Blank trip" is a name, the dates and the party, all optional; a refusal stays on that tab with the answers kept. "Plan your own" asks roughly when (exact dates, a month and about how many nights, or not sure yet), how many, the pace, interests as chips and free-text places to see or avoid; all optional. It creates the trip, named after when it is (a rough one after its month, "November 2026, about 10 nights"; one with exact dates after the month it starts in, "March 2027", and no nights, which would go stale with the first change of dates; never a place; "not sure yet" keeps no name. Nothing renames a trip when its dates move, so a month can go stale too, as a rough one's can), saves pace and interests as preferences, and opens the chat with a first message in the box for the traveller to send — never sent for them.
- **Settings list** — Settings is a short list of rows in tiles, not a page of forms. A row is a title, what's set now in ink-2 under it, and a › chevron; it opens that group's page (Personal information, Appearance, Privacy & data, Admin), whose back link returns to the list. A row that acts at once (Show the tour again) has no chevron. Delete account is an ume row on Privacy & data that opens its own page: a destructive form is never left open on a list.
- **Gap ribbon** — one bar per night, solid edamame where covered, ume where not; the worst gap as a sentence; links to Bookings.

## Motion

- Tiles **rise** into place on load (`.up`, 620ms, staggered with `animation-delay`); bars **grow**; badges **pop**; rings fill.
- The first screen's text (the header, a page's heading and its first tile) **settles** instead (`.settle`): the same movement with no fade, so it is painted at once. Starting at opacity 0 held back the home page's Largest Contentful Paint; `.up` is for what comes after.
- **Loading** is the Bento mark with the umeboshi hopping clockwise between compartments (`<BentoLoader>`), with a skeleton of the page's real shape on the trip page so nothing jumps when data arrives. The loader stays the plain mark. In chat, Bento Man's thinking head sits beside what he is doing ("Checking the route…").
- A press sinks a button by 3% and tints it (see Components → Pressing): quick, small and never bouncy.
- Everything stops under `prefers-reduced-motion`; the loader falls back to a gentle pulse, and a press keeps its tint without moving.

## Bento Man, the figure

The guide who makes Bento Man someone to meet, not only a voice. His look was chosen by the owner on 2026-10-19 (`docs/superpowers/specs/2026-10-19-bento-man-character-design.md`); the art lives in `src/components/mascot/` as data.

- **Anatomy** — the head is the Bento box as lacquer: dark rim with a thin highlight, four white compartments, the umeboshi top-left, two eyes in the lower compartments. No mouth, no food. The body is an indigo happi coat with wide sleeves, a white collar band and a tied belt; peach mitten hands; grey trousers, white socks, sandals; and the folded map he always carries.
- **Two forms** — the *full* guide for big moments; the *head* alone where space is tight (20–40px). His eyes stay readable at 20px.
- **Colours** — illustration, like the logo and the seasonal scenes, so the art keeps its own palette. The parts that must follow the theme are CSS variables (`--color-mascot-line`, `rim`, `sheen`, `coat`, `belt`, `pants`, `muted`) with dark values in both dark blocks. The head looks the same in both themes: white compartments, ink eyes.
- **Moods** — *resting* (blinks, sways), *thinking* (the umeboshi hops to the empty compartment, eyes up), *happy* (the box bounces, eyes ^ ^, twinkles), *hello* (waves or winks), *lost* (scratches his head over the map, eyes searching, a "?"). Each plays once and then he rests still: nothing that starts on its own moves for more than five seconds (WCAG 2.2.2). Only the thinking head keeps moving, and only while he works.
- **Where** — chat header and replies (head, 24–28px), a proposal you just accepted (his happy head where its buttons were, beside "It's in your plan."), the "Working…" line (his reply's head turns to the thinking head, 24px), the empty chat (full, 88px), the trips greeting (full, 72px), the home page's sample note (full, 64px), the tour's first card (head, 36px), the 404 and error pages (lost, 120px).
- **When he speaks** — his words sit in a speech bubble beside him (`<BentoManSays>`): a tile (sunk inside the chat panel) with a tight 6px corner and a small tail on his side, pointing at him. The row is full width, so he lines up with the left edge of what is above and the bubble with its right edge. One look everywhere he talks to the traveller: the home page's sample note, the Bookings tip, the trips greeting (the page title sits under it), his chat replies and the empty chat's hello. A proposal sits under his reply, lined up with the bubble. While he works, the "Working…" line sits inside his reply's bubble and the head beside it is his thinking head: one head, never two. Not a bubble: the chat header, an accepted proposal's happy head, the tour card and the 404/error pages, where he is a sign, not speech.
- **Still first** — every figure renders its still pose on the server in a fixed box; the animation's first frame is that pose, so nothing jumps when it starts. The player loads only when he is on screen and motion is allowed; under `prefers-reduced-motion` he stays still and no player is downloaded. He is decoration: `aria-hidden`, never the only carrier of a message.
- **Not changed by him** — the logo, favicons and the page loader stay the plain mark. His voice is unchanged (see Voice).

## Seasonal backdrop

Behind every page sit hills cut from Japanese patterned paper under a plain sky (`src/components/seasonal/`), with something small drifting in front. Each scene has a day version (light theme) and a night version (dark theme).

| Season (months) | Scene | Motion |
|---|---|---|
| Spring (Mar–May) | Cherry-blossom and hemp-leaf paper, a pale sun or full moon | Petals fall |
| Summer (Jun–Aug) | Hemp-leaf, steam and wave papers, a low coastline | Fireflies drift and blink |
| Autumn (Sep–Nov) | Tortoiseshell, maple-leaf and arrow-feather papers, a valley | Maple leaves fall and spin |
| Winter (Dec–Feb) | Hemp-leaf, snow-ring, wave and linked-circle papers | Snow falls |

Five more scenes are never picked by date, only chosen (`SCENE_THEMES` in `season.ts`; the cookie and `?season=` value in brackets):

| Scene | Drawing | Motion |
|---|---|---|
| Rainy season (`tsuyu`) | Steam, fawn-spot and net papers in hydrangea colours | Fine slanted rain |
| Mount Fuji (`fuji`) | Fuji in hemp-leaf paper over a lake of waves; at night its snow is a deep blue with a pale edge | Pale haze drifts |
| Night city (`night`) | Two rows of tiled roofs, some windows lit | Warm glow drifts |
| Summer festival (`matsuri`) | A string of paper lanterns, fireworks at the edges and in the header's gap | Fireworks open and fade, every other lantern swings, sparks drift |
| Grand shrine (`shrine`) | Three vermilion torii, one behind another | Sun motes drift |

- Settings → Appearance → Background chooses: **Automatic** (the default), one season, or one scene everywhere (the `bento_season` cookie). Automatic is today's season, except on a trip page, which shows the season of the trip's start date (`<UseSeason>`); it never shows a scene. A chosen season or scene wins over both, trip pages included. `?season=winter` (or `?season=fuji`) previews any of them on any page and wins over everything; an unknown value is ignored.
- Every drawing is original: no shop names, signs, writing on lanterns, logos or copies of a photo.
- **The papers.** Four sheets back to front, each with one traditional pattern (`motifs.tsx`), a hairline shadow on the sheet behind, and a gold edge on some. The patterns are centuries old and belong to nobody; the drawings of them are Bento's own.
- **Two sets of colours.** `palettes.ts` holds each scene's day and night colours. The backdrop carries both as CSS variables and `globals.css` picks one, so a theme change needs no script. A dark theme gets a real night sky, never a dark layer over the day's drawing: that turned the old scenes grey-brown.
- **No blur and no veil.** The colours and a halo on the text keep it readable: every ink, small grey text and links included, is at least 4.5:1 on every sky and paper, and headings and body text (`ink`, `ink-2`) are on the lanterns, torii, windows and snow (`palettes.test.ts`). Captions (`ink-3`) and links aren't held to that on those subjects, so text that comes to rest at the foot of a page uses `ink-2`. The paper stays still while the page scrolls, so any of it can pass under a heading or paragraph with no card behind it. The gold trim, the shadows and the subjects print at full strength (the trim stays at least 2:1 against its paper); only the patterns are gently softened (`PATTERN` in `palettes.ts`: 75% opacity in the light theme, 60% in the dark one, so a pattern line stays between 1.08:1 and 1.3:1 against its paper). Instead, text that sits straight on the backdrop carries a **halo**: six soft text-shadows, the widest 6px, in the page colour by day and in the scene's deepest sky or paper at night (a pale scene colour tinted grey text where it met a paper of another hue), set once on `body` in `globals.css` and inherited, so new pages get it without marking anything. Anything with a surface of its own turns it off: tiles, the box, fields, dialogs, and every Tailwind fill the app uses, named as whole class tokens in `globals.css` (so `hover:bg-sunk` or `lg:bg-transparent` don't count at rest, translucent fills like `bg-sunk/40` do, `bg-transparent` doesn't; `palettes.test.ts` fails on a `bg-` token nobody sorted). A fill that comes and goes turns it off while it shows (on hover, a ticked pill); a button with no fill keeps it (Chrome's own stylesheet removes it, so `globals.css` gives it back). It is off in forced colours and in print. The night colour goes on `<html>` from `background.tsx` (`haloVars`); before the scene draws, the page colour stands in. How it's measured (`palettes.test.ts`): on the halo colour itself every ink is 4.5:1 or better; at a letter's edge the halo hides about 90% of what is behind (measured in Chrome at 2x and 3x), and there every ink, links included, is 4.5:1 or better over every line, edge, shadow, the sun or moon colour (Fuji's snow rim) and the subjects. A CSS pixel further out the halo hides about 70%: body text stays above 4.5:1 there in both themes, small grey text and links dip to 3.2–4.3:1 in the dark theme, and links to 3.7–4.2:1 in the light one. Past about 4px the paper shows as drawn, but no longer touches a letter. The falling particles and the festival's fireworks (at the far edges) aren't measured. Neither are the status colours: put those on a tile.
- **The sun or moon** hangs near the top, between the logo and the links, and scrolls away with the page, so nothing bright passes under the text below. A long back link may cover part of it. Anything else added to the header needs a fill of its own. It is hidden where the header has no room (under 360 px, and 641–1023 px). The rainy season has none; the festival has a firework there.
- The paper covers the bottom 54% of the screen (40% on a phone). Fireworks keep to the edges.
- Drifting motes keep out of the text column (2.5–50% across; on a phone only those starting in the lowest 30% show).
- Moving SVG repaints its whole layer every frame, so a scene moves only a few light things: the paper never moves and has a layer of its own, and only every other lantern swings.
- A hidden tab pauses every animation in the backdrop (`data-paused` from `document.visibilityState`).
- The scenes use their own illustration palette (hex), the one exception to tokens-only colour.
- Drawn in SVG and CSS — no image downloads. Particle positions are deterministic (`noise()`), so renders are stable; fewer particles on phones.
- Decoration only: `aria-hidden`, `pointer-events: none`, rendered after hydration with a fade-in. Under `prefers-reduced-motion` the scene is still and nothing falls (fireworks show still, fully open).

## Voice

Bento Man is a local friend who knows the place and tells the truth. No enthusiasm as filler, no emoji in plan content, no confident prose where a fact is missing. Interface copy is plain sentences: "You have nowhere to sleep on the night of 26 November."

## Known Gaps

- Figma: [Bento — design system & screens](https://www.figma.com/design/GUjEmK5OqT6PAcRA9ucEll) — *Foundations* (colour variables, text styles, tile shadow, core components) and *Screens* (trip page desktop, phone, loading). The file is on a Starter plan, which allows one variable mode, so light and dark are `light/*` and `dark/*` variable groups rather than modes. It mirrors these tokens; `globals.css` remains the source of truth if they disagree.
- The admin (curation) pages still use the older header.
