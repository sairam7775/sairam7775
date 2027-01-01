/** Every way in that writes goes through the emergency guard, first.
 *
 *  Lists every server action (each export of a "use server" file) and every
 *  route handler under src/app, and checks that each meets the guard
 *  before anything is awaited (lib/maintenance/guard.ts): `pausedMessage(` or
 *  `refuseWhilePaused(` in an action, `pausedRoute(` in a route. A new
 *  action or route fails here until it has one, or is added below with the
 *  reason it needs none. The weaker guard (refused only while down) is for
 *  the names in DOWN_ONLY alone, so a write can't use it by mistake. */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COOKIE_ONLY, DOWN_ONLY, ROUTES_DOWN_ONLY, ROUTES_WITHOUT_GUARD } from "./guard-lists";

const SRC = path.resolve(__dirname, "../..");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === "node_modules" ? [] : walk(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

const rel = (f: string) => path.relative(SRC, f);

interface Fn { file: string; name: string; first: string; strength: "paused" | "down" | null }

/** Each exported function of a file, with its first statement. */
function exportedFunctions(file: string): Fn[] {
  const text = readFileSync(file, "utf8");
  const out: Fn[] = [];
  const re = /^export async function (\w+)\s*\(/gm;
  for (let m; (m = re.exec(text)); ) {
    // The body starts at the first "{" after the parameters' closing ")".
    let depth = 0;
    let i = m.index + m[0].length - 1;
    for (; i < text.length; i++) {
      if (text[i] === "(") depth++;
      else if (text[i] === ")" && --depth === 0) break;
    }
    const open = text.indexOf("{\n", i);
    // The body, to its matching brace.
    let end = open + 1;
    for (let d = 1; end < text.length && d > 0; end++) {
      if (text[end] === "{") d++;
      else if (text[end] === "}") d--;
    }
    const lines = text.slice(open + 2, end).split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//") && !l.startsWith("/*") && !l.startsWith("*"));
    // The guard must come before anything is awaited (a session, a read, a
    // write) or a client is made: only plain work on the form may precede it.
    const at = lines.findIndex((l) => /\bawait\b|create(Admin)?Client\(|pausedMessage\(|pausedRoute\(|refuseWhilePaused\(/.test(l));
    const first = at < 0 ? "(nothing awaited)" : lines[at];
    const guarded = /paused(Message|Route)\(|refuseWhilePaused\(/.test(first);
    const strength = !guarded ? null : /"down"/.test(first) ? "down" : "paused";
    out.push({ file: rel(file), name: m[1], first, strength });
  }
  return out;
}

const files = walk(SRC);
const actionFiles = files.filter((f) => /^\s*["']use server["'];?/.test(readFileSync(f, "utf8")));
const routeFiles = files.filter((f) => /\/app\/.*\/route\.ts$/.test(f));

describe("server actions", () => {
  const actions = actionFiles.flatMap(exportedFunctions);

  it("are found (the listing works)", () => {
    expect(actionFiles.length).toBeGreaterThan(10);
    expect(actions.length).toBeGreaterThan(50);
    expect(actions.map((a) => a.name)).toContain("saveBooking");
  });

  it("are all exported as async function declarations, so none is missed", () => {
    for (const f of actionFiles) {
      const text = readFileSync(f, "utf8");
      expect(text, rel(f)).not.toMatch(/^export (const|let|default)\b/m);
    }
  });

  for (const a of actions) {
    it(`${a.file} ${a.name} meets the guard first`, () => {
      if (COOKIE_ONLY.has(a.name)) return expect(a.strength, "a cookie-only action with a guard: take it off COOKIE_ONLY").toBeNull();
      expect(a.strength, `first statement: ${a.first}`).not.toBeNull();
      expect(a.strength, "the guard refused only while down is for DOWN_ONLY names").toBe(DOWN_ONLY.has(a.name) ? "down" : "paused");
    });
  }

  it("lists no name that no longer exists", () => {
    const names = new Set(actions.map((a) => a.name));
    for (const n of [...COOKIE_ONLY, ...DOWN_ONLY]) expect(names, n).toContain(n);
  });
});

describe("route handlers", () => {
  const handlers = routeFiles.flatMap(exportedFunctions).filter((h) => /^(GET|POST|PUT|PATCH|DELETE)$/.test(h.name));

  it("are found", () => {
    expect(handlers.length).toBeGreaterThan(6);
  });

  it("are all exported as async function declarations (or Next.js's own settings), so none is missed", () => {
    const allowed = /^export (async function (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s*\(|const (maxDuration|dynamic|runtime|revalidate|fetchCache|preferredRegion) = )/;
    for (const f of routeFiles) {
      for (const line of readFileSync(f, "utf8").split("\n").filter((l) => l.startsWith("export "))) {
        expect(line, rel(f)).toMatch(allowed);
      }
    }
  });

  for (const h of handlers) {
    const key = `${h.file} ${h.name}`;
    it(`${key} meets the guard first, or says why not`, () => {
      if (ROUTES_WITHOUT_GUARD[key]) return expect(h.strength).toBeNull();
      expect(h.strength, `first statement: ${h.first}`).toBe(ROUTES_DOWN_ONLY.has(key) ? "down" : "paused");
    });
  }

  it("lists no route that no longer exists", () => {
    const keys = new Set(handlers.map((h) => `${h.file} ${h.name}`));
    for (const k of [...Object.keys(ROUTES_WITHOUT_GUARD), ...ROUTES_DOWN_ONLY]) expect(keys, k).toContain(k);
  });
});
