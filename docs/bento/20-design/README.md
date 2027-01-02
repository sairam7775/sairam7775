---
type: design
status: accepted
code:
  - bento/DESIGN.md
  - bento/src/app/globals.css
  - design/
last_reviewed: 2027-01-02
---

# Design

## Current

**Bento is drawn as a bento box.** Lacquer-dark frames hold compartment tiles in food colours on warm rice white. One accent, salmon, carries every primary action; umeboshi red is kept for what blocks a trip, and edamame green for what's fine. Shapes are soft (20px tiles, 30px boxes, pill buttons); motion is tiles settling into place, bars filling, and a hopping umeboshi while loading.

- **The design system** is [bento/DESIGN.md](../../../bento/DESIGN.md), kept next to the code: tokens, colours, typography, layout, elevation, components and motion. Read it before any interface work.
- **The source of truth for tokens** is `bento/src/app/globals.css`. If it and DESIGN.md disagree, `globals.css` wins; then fix DESIGN.md.
- **Type:** Zen Maru Gothic for headlines, Zen Kaku Gothic New for body text, DM Mono for data, all self-hosted (no fetch at build time) from one generated stylesheet (`bento/src/app/fonts.css`, `npm run fonts`), so a page waits on one font stylesheet, not seven (five of them large). Japanese-made fonts, so a place name in kanji sits in the same voice as the English around it. The logo's wordmark is outlined Bricolage Grotesque (it's artwork).
- **Themes:** System, Light and Dark (Settings → Appearance). The dark values live twice in `globals.css`, under the media query and under `[data-theme="dark"]`: change one, change both.
- A Figma file mirrors the tokens (Foundations and Screens); `globals.css` wins if they disagree.

Related pages:
- [Bento Man's figure](bento-man-figure.md)
- [voice](voice.md)
- [the seasonal backdrop](seasonal-backdrop.md)
- [logo](logo.md)
- [inspiration](inspiration/README.md)

## Screens

The mock-ups are in `design/`, at the repo root.

| Mock-up | Shows | Status |
|---|---|---|
| `Main.dc.html` | Day view, compartment height proportional to time | **Current** in layout; fonts and some details superseded by DESIGN.md |
| `Route.dc.html` | City route with the out-loud refusal and its arithmetic | Current in idea |
| `Gaps.dc.html` | Coverage ribbon and the three severities | Current in idea |
| `Vault.dc.html` | Bookings, with the gap in line | Current in idea |
| `Onboarding.dc.html` | The seven questions | Exploratory |
| `DayPhone.dc.html` | The ticket-gate view on a phone, offline | **Exploratory:** there's no offline view yet ([open questions](../00-start/open-questions.md)) |
| `Loader.dc.html` | The loading animation | Current (built as the hopping umeboshi) |

"Current in idea" means that what's built follows the mock-up's structure, but the built screen, not the mock-up, is the reference.

## Rules that keep the design honest

- Use tokens (`text-ink-2`, `bg-surface`, `border-rule`), not raw colours. The exceptions are illustrations with their own palette: the logo, the seasonal scenes and Bento Man's figure.
- No `backdrop-filter` or `filter` on anything that animates, or sits over animation; it re-rasterises every frame. Blur only static layers.
- Never nest `@theme` inside `@media`: Tailwind v4 hoists it, and the dark values would apply in light mode too.
- The first screen's text never fades in: it settles by movement only (`.settle`), so the browser paints it at once ([performance](../40-non-functional/performance.md), F7). Later tiles may rise and fade (`.up`).
- All motion stops under reduced motion ([accessibility](../40-non-functional/accessibility.md)).
- Every press shows, from the shared "Press" rules in `globals.css` (DESIGN.md → Components → Pressing): a tint of the control's own text colour, and a 3% sink for buttons, pills, chips and tabs. Don't add a ripple or a press effect of a component's own; use `press-flat` (tone only) or `press-none` (nothing). A button that waits on the server uses `SubmitButton`, which says it is working until the answer comes. When checking presses by hand in Chrome's phone emulation, don't mix mouse clicks and touch taps: after one mouse click on the page, later touch taps stop showing `:active` until the page is reloaded.
- Form fields are styled once for phones in `globals.css` (DESIGN.md → Inputs): on a touch screen every text field, text area and select is 16px, so Safari on iPhone doesn't zoom in, and date and time fields drop the browser's own look so Safari can't widen them past their card. Don't give a field a smaller size that beats those rules (`!text-…`, an inline size) or give a date field its look back (`appearance-auto`); `field-size.test.ts` fails on either. Never stop zooming with the viewport meta tag. Without its look an empty date or time field is a blank box on an iPhone, so every date and time field is a `DateInput` or `TimeInput`, which shows "Date" or "Time" in an empty one on iPhone and iPad only (Chrome on a computer, Safari on a Mac and Chrome on Android fill an empty field themselves; on Android only the date field was seen on a phone, 2 Jan 2027), and has a label or `aria-label` of its own; `field-size.test.ts` fails on a bare `<input type="date">` or `"time"`, or one without a name.

## Open questions

- From DESIGN.md's "Known Gaps"; see that section for the current list.
- The seasonal backdrop's endless motion and WCAG 2.2.2 ([seasonal backdrop](seasonal-backdrop.md)).

Agent rules: [bento/CLAUDE.md](../../../bento/CLAUDE.md), "Day view (P7)".
