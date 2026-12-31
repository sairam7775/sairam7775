/** What /api/csp-report keeps of a violation: which policy saw it (today's
 *  or the stricter one behind BENTO_CSP_STRICT), the directive, the blocked
 *  origin or a fixed word for what was blocked, and how often this server
 *  has seen that. Never an address with its path or query, never a sample
 *  of the blocked script, never anything from the page.
 *
 *  Counts live in this server's memory only (each instance keeps its own,
 *  and they restart with it): enough to see a pattern in the log without a
 *  database write per report. */
export type ReportPolicy = "current" | "strict";

export type BlockedKind = "url" | "inline" | "eval" | "wasm-eval" | "self" | "data" | "blob" | "other";

export type Violation = {
  policy: ReportPolicy;
  directive: string;
  blockedOrigin: string | null;
  blockedKind: BlockedKind;
};

// At most this many lines a minute from one server: an open endpoint must
// not let anyone fill the log. Reports past it are still counted, and the
// next line logged says how many were left out.
const LINES_PER_WINDOW = 30;
const WINDOW_MS = 60_000;
// Counters kept at most; past this, they start again from empty.
const MAX_KEYS = 200;

let counts = new Map<string, number>();
let windowStart = 0;
let linesInWindow = 0;
let dropped = 0;

/** "strict" only for the stricter policy's own report address. */
export function policyOf(url: string): ReportPolicy {
  return new URL(url).searchParams.get("policy") === "strict" ? "strict" : "current";
}

// What browsers send for a blocked thing that has no address of its own:
// the keyword, or a scheme's word alone ("data", never the data itself).
const WORDS = new Set<BlockedKind>(["inline", "eval", "wasm-eval", "self", "data", "blob"]);
// A logged origin is cut to this length: a report can name any host.
const MAX_ORIGIN = 200;

export function blockedOf(value: unknown): { blockedOrigin: string | null; blockedKind: BlockedKind } {
  if (typeof value !== "string") return { blockedOrigin: null, blockedKind: "other" };
  if (WORDS.has(value as BlockedKind)) return { blockedOrigin: null, blockedKind: value as BlockedKind };
  try {
    const url = new URL(value);
    if (["http:", "https:", "ws:", "wss:"].includes(url.protocol)) return { blockedOrigin: url.origin.slice(0, MAX_ORIGIN), blockedKind: "url" };
    if (url.protocol === "data:") return { blockedOrigin: null, blockedKind: "data" };
    if (url.protocol === "blob:") return { blockedOrigin: null, blockedKind: "blob" };
  } catch {
    // Not an address: a word this list doesn't know, or anything at all.
  }
  return { blockedOrigin: null, blockedKind: "other" };
}

export function logCspViolation(violation: Violation, now = Date.now()): void {
  const key = [violation.policy, violation.directive, violation.blockedOrigin ?? violation.blockedKind].join(" ");
  if (!counts.has(key) && counts.size >= MAX_KEYS) counts = new Map();
  const count = (counts.get(key) ?? 0) + 1;
  counts.set(key, count);

  if (now - windowStart >= WINDOW_MS) {
    windowStart = now;
    linesInWindow = 0;
  }
  if (linesInWindow >= LINES_PER_WINDOW) {
    dropped++;
    return;
  }
  if (dropped > 0) {
    console.warn("CSP reports not logged", { dropped });
    dropped = 0;
    linesInWindow++;
    if (linesInWindow >= LINES_PER_WINDOW) {
      dropped++;
      return;
    }
  }
  linesInWindow++;
  console.warn("CSP violation", { ...violation, count });
}

/** For tests: how many counters are held. */
export function cspReportKeyCount(): number {
  return counts.size;
}

/** For tests: forget every count and the rate window. */
export function resetCspReportLog(): void {
  counts = new Map();
  windowStart = 0;
  linesInWindow = 0;
  dropped = 0;
}
