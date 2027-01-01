/** The emergency switches, read from the server's environment only (Vercel
 *  → Settings → Environment Variables), never from the database: the
 *  database may be what is down. Each is read on every request, so a change
 *  goes live with the redeploy Vercel needs for any changed variable
 *  (docs/bento/50-operations/emergencies.md).
 *
 *  - BENTO_MAINTENANCE: unset (off), `readonly` (plans can be opened,
 *    nothing is written) or `down` (only the pages that need neither the
 *    database nor the model are served; the rest answer 503). `off`,
 *    `false`, `0`, `no` and `none` are off too; any other value counts as
 *    `down`: a switch turned on in a hurry must not quietly do nothing.
 *  - BENTO_MAINTENANCE_NOTE, BENTO_MAINTENANCE_UNTIL: an optional line and
 *    "back by" time for the notice, plain text.
 *  - BENTO_BANNER, BENTO_BANNER_LEVEL (info | warn): a thin notice on every
 *    page, on its own or beside maintenance.
 *
 *  Pure: no framework, no network, so the proxy, pages and tests share it. */

export type MaintenanceLevel = "off" | "readonly" | "down";
export type BannerLevel = "info" | "warn";
export interface SiteBanner {
  text: string;
  level: BannerLevel;
  /** Changes with the words, so a new banner shows again after an old one
   *  was dismissed. */
  id: string;
}

type Env = Record<string, string | undefined>;

export const NOTE_MAX = 200;
export const UNTIL_MAX = 80;
export const BANNER_MAX = 160;

export function parseMaintenance(value: string | undefined): MaintenanceLevel {
  const v = value?.trim().toLowerCase().replace(/[\s_-]+/g, "");
  if (!v || ["off", "false", "0", "no", "none"].includes(v)) return "off";
  if (v === "readonly") return "readonly";
  return "down";
}

export function maintenanceLevel(env: Env = process.env): MaintenanceLevel {
  return parseMaintenance(env.BENTO_MAINTENANCE);
}

/** True while nothing may be written: read-only or down. */
export function writesPaused(env: Env = process.env): boolean {
  return maintenanceLevel(env) !== "off";
}

// Control characters, and the bidirectional overrides that could make the
// words read differently from how they are stored.
const UNSAFE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

/** One line of plain text, at most `max` characters (cut on a word, with an
 *  ellipsis), or null when empty. Markup stays as text: whatever draws it
 *  escapes it. */
export function plainText(value: string | undefined, max: number): string | null {
  if (!value) return null;
  const line = value.replace(UNSAFE, "").replace(/\s+/g, " ").trim();
  if (!line) return null;
  if (line.length <= max) return line;
  const room = line.slice(0, max - 1);
  const space = room.lastIndexOf(" ");
  const cut = space > max / 2 ? room.slice(0, space) : room;
  return `${cut.trimEnd()}…`;
}

export function maintenanceNote(env: Env = process.env): string | null {
  return plainText(env.BENTO_MAINTENANCE_NOTE, NOTE_MAX);
}

export function maintenanceUntil(env: Env = process.env): string | null {
  return plainText(env.BENTO_MAINTENANCE_UNTIL, UNTIL_MAX);
}

/** FNV-1a, base 36: short, stable, and the same on server and browser. */
function shortHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

export function siteBanner(env: Env = process.env): SiteBanner | null {
  const text = plainText(env.BENTO_BANNER, BANNER_MAX);
  if (!text) return null;
  const level: BannerLevel = env.BENTO_BANNER_LEVEL?.trim().toLowerCase() === "warn" ? "warn" : "info";
  return { text, level, id: shortHash(`${level}:${text}`) };
}

/** What the running site reads, for the admin page: the owner's check that
 *  a changed variable went live. */
export function switchesState(env: Env = process.env) {
  const maintenance = maintenanceLevel(env);
  const raw = env.BENTO_MAINTENANCE?.trim();
  return {
    maintenance,
    note: maintenanceNote(env),
    until: maintenanceUntil(env),
    banner: siteBanner(env),
    // Shown only when an unexpected value was read as down.
    raw: { maintenance: maintenance === "down" && raw && raw.toLowerCase() !== "down" ? raw : null },
  };
}
