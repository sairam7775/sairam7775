import { copy } from "@/copy";
import { MascotStill } from "@/components/mascot/still";
import { BentoMark } from "@/components/logo";
import { svgMarkup } from "./svg-markup";

/** The maintenance page (BENTO_MAINTENANCE=down): one self-contained HTML
 *  document with its own styles and no script, made by the proxy without
 *  the database, the model or Next.js's page rendering, so it still shows
 *  when any of those is what broke. It follows DESIGN.md: rice paper, a
 *  white tile, salmon only on the one forward link, and Bento Man's still
 *  drawing from the same art data as every other page. The fonts fall back
 *  to the system's rounded faces: Bento's own font files have build-made
 *  names this page can't know. */

/** Theme tokens, equal to globals.css (page.test.ts compares them). */
export const TOKENS = {
  light: {
    paper: "#fbf8f3",
    surface: "#ffffff",
    sunk: "#f3eee8",
    ink: "#221c1e",
    "ink-2": "#4a4145",
    rule: "#eae3dc",
    "accent-ink": "#b34128",
    "mascot-line": "#221c1e",
    "mascot-rim": "#221c1e",
    "mascot-sheen": "#5a5256",
    "mascot-coat": "#2e4a7d",
    "mascot-belt": "#1c2e52",
    "mascot-pants": "#5a5256",
    "mascot-muted": "#6f666b",
  },
  dark: {
    paper: "#171213",
    surface: "#221c1e",
    sunk: "#2a2325",
    ink: "#fbf8f3",
    "ink-2": "#d5cdc9",
    rule: "#3a3235",
    "accent-ink": "#ff8a6e",
    "mascot-line": "#fbf8f3",
    "mascot-rim": "#4a4145",
    "mascot-sheen": "#7a7075",
    "mascot-coat": "#5876b5",
    "mascot-belt": "#2e4a7d",
    "mascot-pants": "#8a8085",
    "mascot-muted": "#9a9095",
  },
} as const;

const vars = (t: Record<string, string>) => Object.entries(t).map(([k, v]) => `--${k}:${v}`).join(";");

const MASCOT_RULES = [
  ["f", "line"], ["s", "line"], ["f", "rim"], ["s", "sheen"], ["f", "coat"], ["s", "coat"],
  ["f", "belt"], ["s", "belt"], ["f", "pants"], ["f", "muted"], ["s", "muted"],
].map(([k, role]) => `.mascot .bm-${k}-${role},.mascot .bm-${k}-${role} *{${k === "f" ? "fill" : "stroke"}:var(--mascot-${role})}`).join("");

const STYLE = [
  `:root{${vars(TOKENS.light)};color-scheme:light}`,
  `@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${vars(TOKENS.dark)};color-scheme:dark}}`,
  `:root[data-theme="dark"]{${vars(TOKENS.dark)};color-scheme:dark}`,
  "*{box-sizing:border-box}",
  `body{margin:0;min-height:100vh;background:var(--paper);color:var(--ink);font:15px/1.6 "Zen Kaku Gothic New","Hiragino Sans","Hiragino Kaku Gothic ProN",system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;padding:32px 20px}`,
  "header{width:100%;max-width:36rem;display:flex;align-items:center;gap:10px;font-weight:700;font-size:19px;letter-spacing:-.01em}",
  "header svg rect,header svg path{stroke:var(--ink)}",
  "main{width:100%;max-width:36rem;margin-top:32px;background:var(--surface);border-radius:20px;box-shadow:0 1px 2px rgba(34,28,30,.06),0 8px 24px rgba(34,28,30,.06);padding:28px 24px;text-align:center}",
  `h1{font-family:"Zen Maru Gothic","Hiragino Maru Gothic ProN","Arial Rounded MT Bold",system-ui,sans-serif;font-size:28px;line-height:1.25;margin:16px 0 8px;text-wrap:balance}`,
  "p{margin:8px 0;color:var(--ink-2)}",
  ".note{margin:16px 0 0;padding:12px 16px;border-radius:12px;background:var(--sunk);color:var(--ink);text-align:left}",
  ".note b{font-weight:700}",
  ".until{font-family:ui-monospace,\"DM Mono\",monospace;font-size:14px;color:var(--ink)}",
  "nav{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:20px}",
  "nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 20px;border-radius:999px;border:1px solid var(--rule);color:var(--ink);text-decoration:none;font-weight:500}",
  "nav a.go{border-color:var(--accent-ink);color:var(--accent-ink)}",
  "nav a:focus-visible{outline:3px solid var(--accent-ink);outline-offset:2px}",
  ".contact{margin-top:20px;font-size:14px}",
  ".mascot{display:block;margin:0 auto}",
  MASCOT_RULES,
].join("\n");

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export interface PageInput {
  note: string | null;
  until: string | null;
  /** The traveller's chosen theme (the `bento_theme` cookie), or system. */
  theme: "light" | "dark" | "system";
  /** The address asked for, so "Try again" asks for it again. */
  path: string;
}

/** The whole document. Every value from outside is escaped. */
export function maintenancePage({ note, until, theme, path }: PageInput): string {
  const t = copy.maintenance;
  const retry = path.startsWith("/") && !path.startsWith("//") ? path : "/";
  return [
    "<!DOCTYPE html>",
    `<html lang="en"${theme === "system" ? "" : ` data-theme="${theme}"`}>`,
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    '<meta name="robots" content="noindex, nofollow">',
    `<title>${escapeHtml(t.pageTitle)}</title>`,
    `<style>${STYLE}</style>`,
    "</head>",
    "<body>",
    `<header>${svgMarkup(BentoMark({ size: 26 }))}<span>Bento</span></header>`,
    "<main>",
    svgMarkup(MascotStill({ figure: "full-hello", size: 120 })),
    `<h1>${escapeHtml(t.downTitle)}</h1>`,
    `<p>${escapeHtml(t.downBody)}</p>`,
    until ? `<p class="until">${escapeHtml(t.backBy(until))}</p>` : "",
    note ? `<p class="note"><b>${escapeHtml(t.noteLabel)}</b> ${escapeHtml(note)}</p>` : "",
    `<p>${escapeHtml(t.downStill)}</p>`,
    "<nav>",
    `<a class="go" href="${escapeHtml(retry)}">${escapeHtml(t.retry)}</a>`,
    `<a href="/guides">${escapeHtml(t.guides)}</a>`,
    `<a href="/">${escapeHtml(t.home)}</a>`,
    "</nav>",
    `<p class="contact">${escapeHtml(t.contact)}</p>`,
    "</main>",
    "</body>",
    "</html>",
  ].join("\n");
}
