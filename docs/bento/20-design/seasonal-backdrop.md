---
type: design
status: accepted
code:
  - bento/src/components/seasonal/
last_reviewed: 2027-01-02
---

# The seasonal backdrop

## Current

Behind every page sit hills cut from Japanese patterned paper under a plain sky, in the season's colours, with something small drifting in front. Each has a day version for the light theme and a night version for the dark one. The owner chose this look over a detailed village print on 26 December 2026, because the old scenes looked gloomy in the dark theme and generic in both.

| Season (months) | Scene | Motion |
|---|---|---|
| Spring (March–May) | Cherry-blossom and hemp-leaf paper, a pale sun or full moon | Petals fall |
| Summer (June–August) | Hemp-leaf, steam and wave papers, a low coastline | Fireflies drift and blink |
| Autumn (September–November) | Tortoiseshell, maple-leaf and arrow-feather papers, a valley | Maple leaves fall and spin |
| Winter (December–February) | Hemp-leaf, snow-ring, wave and linked-circle papers | Snow falls |

Five more scenes show only when chosen, never by date:

| Scene | Drawing | Motion |
|---|---|---|
| Rainy season | Steam, fawn-spot and net papers in hydrangea colours | Soft rain |
| Mount Fuji | Fuji in hemp-leaf paper, over a lake of waves | Haze drifts |
| Night city | Two rows of tiled roofs, some windows lit | Warm glow drifts |
| Summer festival | A string of paper lanterns, fireworks at the edges | Fireworks open and fade, every other lantern swings |
| Grand shrine | Three vermilion torii, one behind another | Sun motes drift |

**Which scene shows**, in order of priority:
1. A `?season=` preview in the address (a season or a scene, such as `?season=fuji`).
2. The traveller's choice in Settings → Appearance → Background (the `bento_season` cookie): a season or a scene.
3. On a trip page, the season of the trip's start date.
4. Today's season.

Automatic (no choice) only ever shows one of the four seasons.

## Rules

- **The papers.** Four sheets back to front, each with one traditional pattern (`motifs.tsx`), a hairline shadow on the sheet behind, and a gold edge on some. The patterns are centuries old and belong to nobody; the drawings of them are Bento's own.
- **Two sets of colours.** `palettes.ts` holds each scene's day and night colours. The backdrop carries both as CSS variables and `globals.css` picks one, so a theme change needs no script. A dark theme gets a real night sky, never a dark layer over the day's drawing: that turned the old scenes grey-brown.
- **No blur and no veil.** The colours and a halo on the text keep it readable: every ink, small grey text and links included, is at least 4.5:1 on every sky and paper, and headings and body text (`ink`, `ink-2`) are on the lanterns, torii, windows and snow (`palettes.test.ts`). Captions (`ink-3`) and links aren't held to that on those subjects, so text that comes to rest at the foot of a page uses `ink-2`. The paper stays still while the page scrolls, so any of it can pass under a heading or paragraph with no card behind it. The gold trim, the shadows and the subjects print at full strength (the trim stays at least 2:1 against its paper); only the patterns are gently softened (`PATTERN` in `palettes.ts`: 75% opacity in the light theme, 60% in the dark one, so a pattern line stays between 1.08:1 and 1.3:1 against its paper). Instead, text that sits straight on the backdrop carries a **halo**: six soft text-shadows, the widest 6px, in the page colour by day and in the scene's deepest sky or paper at night (a pale scene colour tinted grey text where it met a paper of another hue), set once on `body` in `globals.css` and inherited, so new pages get it without marking anything. Anything with a surface of its own turns it off: tiles, the box, fields, dialogs, and every Tailwind fill the app uses, named as whole class tokens in `globals.css` (so `hover:bg-sunk` or `lg:bg-transparent` don't count at rest, translucent fills like `bg-sunk/40` do, `bg-transparent` doesn't; `palettes.test.ts` fails on a `bg-` token nobody sorted). A fill that comes and goes turns it off while it shows (on hover, a ticked pill); a button with no fill keeps it (Chrome's own stylesheet removes it, so `globals.css` gives it back). It is off in forced colours and in print. The night colour goes on `<html>` from `background.tsx` (`haloVars`); before the scene draws, the page colour stands in. How it's measured (`palettes.test.ts`): on the halo colour itself every ink is 4.5:1 or better; at a letter's edge the halo hides about 90% of what is behind (measured in Chrome at 2x and 3x), and there every ink, links included, is 4.5:1 or better over every line, edge, shadow, the sun or moon colour (Fuji's snow rim) and the subjects. A CSS pixel further out the halo hides about 70%: body text stays above 4.5:1 there in both themes, small grey text and links dip to 3.2–4.3:1 in the dark theme, and links to 3.7–4.2:1 in the light one. Past about 4px the paper shows as drawn, but no longer touches a letter. The falling particles and the festival's fireworks (at the far edges) aren't measured. Neither are the status colours: put those on a tile.
- **The sun or moon** hangs near the top, between the logo and the links, and scrolls away with the page, so nothing bright passes under the text below. A long back link may cover part of it. Anything else added to the header needs a fill of its own. It is hidden where the header has no room (under 360 px, and 641–1023 px). The rainy season has none; the festival has a firework there.
- The paper covers the bottom 54% of the screen (40% on a phone). Fireworks keep to the edges.
- The scenes use their own illustration palette (hex), the one exception to tokens-only colour.
- Every drawing is original: no shop names, signs, writing, logos or copies of a photo.
- Motion is kept cheap: moving drawings repaint every frame, so heavy shapes stay still, and a hidden tab pauses all of it.
- Drawn in SVG and CSS, with no image downloads. Particle positions are deterministic, and phones get fewer particles.
- Decoration only: `aria-hidden`, can't be clicked, out of anything a traveller reads. Under reduced motion the scene is still and nothing falls.

## Open questions

- **Endless motion:** the particles keep moving for anyone who hasn't turned on reduced motion. WCAG 2.2.2 asks for a way to pause motion that lasts more than five seconds and starts by itself. Bento Man's figure was changed to stop after its intro; the backdrop hasn't been yet ([accessibility](../40-non-functional/accessibility.md)).

Rules in full: [bento/DESIGN.md](../../../bento/DESIGN.md), "Seasonal backdrop".
