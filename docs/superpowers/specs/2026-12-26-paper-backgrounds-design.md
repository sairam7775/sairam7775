# Paper backgrounds

**Why.** In dark mode the backgrounds looked gloomy, and in both themes generic (owner, 26 December 2026). The cause: a near-black veil over blurred daytime drawings turns them grey-brown, with a dark smudge in the middle.

**Goal.** All nine backgrounds redrawn as hills cut from Japanese patterned paper under a quiet sky, each with its own night colours for the dark theme. Text over them stays easy to read.

**Not goals.** New backgrounds, a landmark added to each season, changing which background shows when, or stopping the drifting motion for everyone.

**Approaches.** (A) A village print: detailed scenes, but busier behind text and close to stock art. (B) Patterned paper: calm and distinctly Japanese. (C) Brightening today's drawings, which keeps the look the owner dislikes. The owner compared pictures of A and B and chose B.

**Design.**
- A scene is data: a sky, a sun or moon, four paper shapes with a traditional pattern each, and one palette per theme. No blur and no veil.
- The colours are CSS variables, so a theme change needs no script.
- The art fills the bottom of the screen only (less of it on a phone), so the sky stays plain behind headings.
- Contrast is a rule with a test: small grey text and link text reach 4.5:1 on every sky and paper colour, in both themes. The small grey text colour gets a little stronger for this.
- The five named scenes keep their subject, as cut paper: Fuji, town roofs, fireworks and lanterns, torii.
- Smaller and fewer drifting petals, leaves and flakes.
- The logo's lines follow the text colour, so it shows on a dark sky.
