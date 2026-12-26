---
type: design
status: accepted
code:
  - bento/src/components/seasonal/
last_reviewed: 2026-12-26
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
- **No blur and no veil.** The colours keep text readable themselves: every ink, small grey text and links included, is at least 4.5:1 on every sky and paper, and headings and body text (`ink`, `ink-2`) are on the lanterns, torii, windows and snow (`palettes.test.ts`). Captions (`ink-3`) and links aren't held to that on those subjects, so text that comes to rest at the foot of a page uses `ink-2`. The pattern lines, gold edges, falling particles and fireworks are thin and aren't measured, and neither are the status colours: put those on a tile.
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
