import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

/** Open source housekeeping, from package-lock.json: which licences Bento
 *  accepts, and the notices file visitors can read. Used by the tests and
 *  scripts/export-notices.ts only, never by the app. */

export type Lock = { packages: Record<string, { version?: string; license?: string; dev?: boolean; optional?: boolean }> };

/** Where the notices are kept; the site serves it as a plain file. */
export const NOTICES_FILE = "public/third-party-notices.txt";

/** Ask only for credit, so fine anywhere. */
const ANYWHERE = new Set(["MIT", "MIT-0", "ISC", "BSD-2-Clause", "BSD-3-Clause", "0BSD", "Apache-2.0", "BlueOak-1.0.0", "Unlicense", "CC0-1.0", "CC-BY-4.0", "OFL-1.1", "Python-2.0"]);
/** Asks for changed files to be shared: fine for tools we run unchanged and don't pass on. */
const TOOLS_ONLY = new Set(["MPL-2.0"]);
/** libvips, which Next's image resizer loads on the server. Unchanged, and never sent to a visitor. */
const LGPL_IMAGES = /^@img\/sharp-(libvips-|win32-|wasm32$)/;

const nameOf = (key: string) => key.slice(key.lastIndexOf("node_modules/") + "node_modules/".length);

/** Packages whose licence isn't on the list, as "name@version: licence".
 *  "A OR B" needs one of them to be fine; "A AND B" needs both. One that
 *  mixes the two needs every licence it names, so brackets can't hide one. */
export function licenceProblems(lock: Lock): string[] {
  return Object.entries(lock.packages).filter(([key]) => key).flatMap(([key, p]) => {
    const name = nameOf(key);
    const label = `${name}@${p.version}`;
    if (!p.license) return [`${label}: no licence named`];
    const fine = (id: string) => ANYWHERE.has(id) || (Boolean(p.dev) && TOOLS_ONLY.has(id)) || (id === "LGPL-3.0-or-later" && LGPL_IMAGES.test(name));
    const ids = p.license.replace(/[()]/g, "").split(/ (?:OR|AND) /).map((id) => id.trim());
    const choice = p.license.includes(" OR ") && !p.license.includes(" AND ");
    const ok = choice ? ids.some(fine) : ids.every(fine);
    return ok ? [] : [`${label}: ${p.license}`];
  });
}

/** Installed as tools, but part of what visitors receive: two fonts and the
 *  base styles Tailwind writes into the stylesheet. */
export const SHIPPED_TOOLS = ["@fontsource/bricolage-grotesque", "@fontsource/dm-mono", "tailwindcss"];

const LICENCE_FILE = /^(licen[cs]e|copying|notice)([.-].*)?$/i;
const tidy = (text: string) => text.replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "").trim();
const textsIn = (dir: string) =>
  readdirSync(dir, { withFileTypes: true }).filter((f) => f.isFile() && LICENCE_FILE.test(f.name)).map((f) => f.name).sort()
    .map((f) => tidy(readFileSync(path.join(dir, f), "utf8"))).filter(Boolean);

const LOADS = /(?:^import (?!type\b)[^;]*?|^export (?!type\b)[^;"']*? from |\bimport\(\s*|^@import (?:url\()?)["']([^"'.][^"']*)["']/gm;
/** A stylesheet's way to a package's file, as fonts.css loads every font. */
const FILES = /\burl\(\s*["']?(?:\.\.?\/)+node_modules\/([^"')]+)/g;

/** What a code or style file loads by name, its own files and types left out. */
export const packagesLoaded = (code: string): string[] => [...code.matchAll(LOADS), ...code.matchAll(FILES)].map((m) => m[1]);

/** Packages of our own list that carry no licence text. Next.js's copies aren't here. */
export function withoutText(root: string, lock: Lock): string[] {
  return listed(lock).filter(([key]) => textsIn(path.join(root, key)).length === 0).map(([key]) => nameOf(key)).sort();
}

const listed = (lock: Lock) =>
  Object.entries(lock.packages).filter(([key, p]) => key && !p.optional && (!p.dev || SHIPPED_TOOLS.includes(nameOf(key))));

/** The packages Next.js carries copies of: each folder, "@scope/name" included. */
const packagesIn = (dir: string) =>
  readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())
    .flatMap((d) => (d.name.startsWith("@") ? readdirSync(path.join(dir, d.name), { withFileTypes: true }).filter((s) => s.isDirectory()).map((s) => `${d.name}/${s.name}`) : [d.name]));

/** Code Next.js sends to old browsers (its polyfill-nomodule.js), which has
 *  no folder or licence file of its own there. The text is whatwg-fetch
 *  3.6.20's. core-js, in the same file, is already listed under its own name. */
const OLD_BROWSERS = { name: "whatwg-fetch (inside Next.js, for old browsers)", file: "src/lib/oss/whatwg-fetch.LICENSE.txt" };

/** Two icons in the page header (components/app-header.tsx), drawn from
 *  Feather's book-open and settings and adapted, not installed. The text is
 *  the licence in Feather's repository (github.com/feathericons/feather). */
const DRAWN_FROM = { name: "feather-icons: the book-open and settings icons, adapted in the page header", licence: "MIT", file: "src/lib/oss/feather.LICENSE.txt" };

/** The notices file: every package in what Bento serves, with its licence
 *  text, or a line saying it includes none; packages with word-for-word the
 *  same text share it. Optional
 *  packages are left out, because which ones are installed depends on the
 *  computer; they run on the server only. */
export function buildNotices(root: string, lock: Lock): string {
  const items: { name: string; licence: string; text: string }[] = [];
  for (const [key, p] of listed(lock)) {
    items.push({ name: `${nameOf(key)} ${p.version}`, licence: p.license ?? "", text: textsIn(path.join(root, key)).join("\n\n") });
  }
  // Next.js carries copies of other packages inside itself.
  const inside = path.join(root, "node_modules/next/dist/compiled");
  if (!existsSync(inside)) throw new Error("Next.js no longer keeps its bundled packages in dist/compiled: find where their licences went.");
  const walk = (dir: string) => {
    const text = textsIn(dir).join("\n\n");
    if (text) items.push({ name: `${path.relative(inside, dir).split(path.sep).join("/")} (inside Next.js)`, licence: "", text });
    for (const d of readdirSync(dir, { withFileTypes: true })) if (d.isDirectory()) walk(path.join(dir, d.name));
  };
  for (const name of packagesIn(inside)) {
    const before = items.length;
    walk(path.join(inside, name));
    if (items.length > before) continue;
    const about = path.join(inside, name, "package.json");
    const licence = existsSync(about) ? (JSON.parse(readFileSync(about, "utf8")) as { license?: string }).license : undefined;
    items.push(licence
      ? { name: `${name} (inside Next.js, ${licence})`, licence: "", text: "" }
      : { name: `${name} (inside Next.js)`, licence: "", text: "Next.js includes this without naming a licence for it. Next.js itself is under the MIT licence." });
  }
  items.push({ name: OLD_BROWSERS.name, licence: "", text: tidy(readFileSync(path.join(root, OLD_BROWSERS.file), "utf8")) });
  items.push({ name: DRAWN_FROM.name, licence: DRAWN_FROM.licence, text: tidy(readFileSync(path.join(root, DRAWN_FROM.file), "utf8")) });

  const groups = new Map<string, string[]>();
  const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  for (const i of items.sort((a, b) => order(a.name, b.name))) {
    const line = i.licence ? `${i.name} (${i.licence})` : i.name;
    const text = i.text || "The package names this licence but includes no text of its own.";
    groups.set(text, [...(groups.get(text) ?? []), line]);
  }
  const rule = "=".repeat(72);
  return [
    "Open source software in Bento",
    "",
    "Bento is built with the packages below. Thank you to the people who make them.",
    "Each is used under its own licence, given under its name.",
    "This file is made by \"npm run notices\"; don't edit it by hand.",
    "",
    ...[...groups].flatMap(([text, names]) => [rule, ...new Set(names), "", text, ""]),
  ].join("\n");
}
