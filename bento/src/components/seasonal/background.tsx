"use client";

/** The seasonal backdrop: hills cut from Japanese patterned paper behind
 *  every page, with something small drifting in front — petals in spring,
 *  fireflies in summer, maple leaves in autumn, snow in winter. Five more
 *  scenes (the rainy season, Fuji, a town at dusk, a festival, a shrine's
 *  gates) show only when chosen.
 *
 *  The season follows today's date, unless a page says otherwise: a trip
 *  page sets its trip's season with <UseSeason>, so a November trip looks
 *  like November whenever you plan it. A season or scene picked in
 *  Settings → Background (`chosen`, from a cookie) wins over both,
 *  everywhere. `?season=winter` (or `?season=fuji`) previews any of them.
 *
 *  It is decoration only: fixed behind the content, aria-hidden, never
 *  interactive, and still under prefers-reduced-motion (globals.css). */
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { MAPLE } from "./motifs";
import { cssVars, haloVars } from "./palettes";
import { Disc, Scene } from "./scenes";
import { noise, previewOf, seasonOf, type Background, type Season } from "./season";

const SetSeason = createContext<(s: Season | null) => void>(() => {});

// Browser-only. Today's season is worked out in the traveller's own time
// zone, and the particles' positions are floats the server and the browser
// print differently — rendering them on the server is a hydration mismatch.
// So on the server (and during hydration) there is no backdrop; it renders
// after hydration and fades in, even when the season is already `chosen`.
const noSubscribe = () => () => {};
function browserSeason(): Background {
  return previewOf(window.location.search) ?? seasonOf(new Date());
}
function hasPreview(): boolean {
  return previewOf(window.location.search) !== null;
}

export function SeasonalBackground({ chosen = null, children }: { chosen?: Background | null; children: ReactNode }) {
  const [override, setOverride] = useState<Season | null>(null);
  const today = useSyncExternalStore(noSubscribe, browserSeason, () => null);
  const preview = useSyncExternalStore(noSubscribe, hasPreview, () => false);

  const season = today && (preview ? today : (chosen ?? override ?? today));

  return (
    <SetSeason.Provider value={setOverride}>
      {season && <Backdrop key={season} season={season} />}
      {children}
    </SetSeason.Provider>
  );
}

/** Put on a page to show that page's season instead of today's. */
export function UseSeason({ season }: { season: Season }) {
  const set = useContext(SetSeason);
  useEffect(() => {
    set(season);
    return () => set(null);
  }, [season, set]);
  return null;
}

// While the tab is hidden, every animation in the backdrop is paused
// (`data-paused`, globals.css), so nothing loops for a page nobody sees.
function onVisibility(change: () => void) {
  document.addEventListener("visibilitychange", change);
  return () => document.removeEventListener("visibilitychange", change);
}
const tabHidden = () => document.visibilityState === "hidden";

function Backdrop({ season }: { season: Background }) {
  const hidden = useSyncExternalStore(onVisibility, tabHidden, () => false);
  // The text halo takes the scene's paper (globals.css, "Text halo"): its
  // colours go on <html>, where every page's text inherits them.
  useEffect(() => {
    const root = document.documentElement.style;
    const vars = Object.entries(haloVars(season));
    for (const [k, v] of vars) root.setProperty(k, v);
    return () => { for (const [k] of vars) root.removeProperty(k); };
  }, [season]);
  return (
    <div aria-hidden className="season-backdrop" style={cssVars(season) as CSSProperties} data-season={season} data-paused={hidden ? "" : undefined}>
      <div className="season-scene pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <Scene season={season} />
        <Particles season={season} />
      </div>
      <Disc season={season} />
    </div>
  );
}

const COUNT: Record<Background, number> = {
  autumn: 12, winter: 34, spring: 16, summer: 14,
  tsuyu: 34, fuji: 10, night: 10, matsuri: 10, shrine: 10,
};
/** Each drifting-light scene places its motes from its own seed, so they
 *  don't all land in the same spots. */
const MOTE_SEED: Partial<Record<Background, number>> = { fuji: 101, night: 211, matsuri: 307, shrine: 401 };
/** A mote's left edge, in %: never in 2.5–50%, the column the home page's
 *  headline and body text fill on a wide screen (with room for its drift). */
function moteLeft(u: number): number {
  return u < 0.06 ? (u / 0.06) * 2.5 : 50 + ((u - 0.06) / 0.94) * 50;
}
const LEAF = ["#d8452a", "#e8673a", "#f08c45", "#c7362a", "#f2a24e"];
const PETAL = ["#f6b6c8", "#f9cbd7", "#f4a9bf"];
/** Drifting light: dawn haze over Fuji, lantern glow in town, festival
 *  sparks, sun motes in the shrine's cedars. [core, glow]. */
const MOTE: Partial<Record<Background, [string, string]>> = {
  fuji: ["#fff4e6", "rgba(255, 214, 170, 0.7)"],
  night: ["#ffe2a8", "rgba(255, 170, 80, 0.75)"],
  matsuri: ["#fff0c0", "rgba(255, 150, 90, 0.8)"],
  shrine: ["#fff3c4", "rgba(255, 210, 120, 0.7)"],
};

function Particles({ season }: { season: Background }) {
  return (
    <div className="absolute inset-0">
      {Array.from({ length: COUNT[season] }, (_, i) => {
        const x = noise(i, 1) * 100;
        const delay = -noise(i, 2) * 20;
        const style = {
          left: `${x}%`,
          "--drift": `${(noise(i, 3) - 0.5) * 30}vw`,
          "--spin": `${(noise(i, 4) > 0.5 ? 1 : -1) * (360 + noise(i, 5) * 540)}deg`,
          animationDelay: `${delay}s`,
        } as CSSProperties;

        if (season === "winter") {
          const size = 2 + noise(i, 6) * 3;
          return (
            <span
              key={i}
              className="season-snow"
              style={{ ...style, width: size, height: size, animationDuration: `${9 + noise(i, 7) * 10}s`, opacity: 0.45 + noise(i, 8) * 0.4 }}
            />
          );
        }
        if (season === "tsuyu") {
          // Fine rain, slanting a little, quick and steady.
          return (
            <span
              key={i}
              className="season-rain"
              style={{ left: `${x}%`, height: `${40 + noise(i, 6) * 50}px`, animationDelay: `${-noise(i, 2) * 3}s`, animationDuration: `${1.1 + noise(i, 7) * 0.9}s`, opacity: 0.35 + noise(i, 8) * 0.4 }}
            />
          );
        }
        const mote = MOTE[season];
        if (mote) {
          const j = i + (MOTE_SEED[season] ?? 0);
          const size = 3 + noise(j, 6) * 3;
          const top = (season === "matsuri" ? 20 : 30) + noise(j, 9) * 60;
          return (
            <span
              key={i}
              className="season-mote"
              // Phones show only these: low enough that, drifting up 140px,
              // they stay under the text at the top of the page.
              data-low={top >= 70 ? "" : undefined}
              style={{
                left: `${moteLeft(noise(j, 1))}%`,
                top: `${top}%`,
                width: size,
                height: size,
                background: mote[0],
                boxShadow: `0 0 ${size * 2}px ${size * 0.6}px ${mote[1]}`,
                animationDelay: `${delay}s, ${-noise(i, 10) * 4}s`,
                animationDuration: `${14 + noise(i, 11) * 10}s, ${3 + noise(i, 12) * 3}s`,
              }}
            />
          );
        }
        if (season === "summer") {
          return (
            <span
              key={i}
              className="season-firefly"
              style={{ left: `${x}%`, top: `${35 + noise(i, 9) * 60}%`, animationDelay: `${delay}s, ${-noise(i, 10) * 3}s`, animationDuration: `${7 + noise(i, 11) * 6}s, ${2 + noise(i, 12) * 2}s` }}
            />
          );
        }
        const size = season === "autumn" ? 14 + noise(i, 6) * 10 : 9 + noise(i, 6) * 6;
        const color = season === "autumn" ? LEAF[i % LEAF.length] : PETAL[i % PETAL.length];
        return (
          <span key={i} className="season-fall" style={{ ...style, animationDuration: `${12 + noise(i, 7) * 12}s` }}>
            <span className="season-sway" style={{ animationDuration: `${3 + noise(i, 8) * 3}s` }}>
              <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
                {season === "autumn" ? (
                  <path d={MAPLE} />
                ) : (
                  <path d="M12 21C4 15 5 7 9 3L12 6L15 3C19 7 20 15 12 21Z" />
                )}
              </svg>
            </span>
          </span>
        );
      })}
    </div>
  );
}
