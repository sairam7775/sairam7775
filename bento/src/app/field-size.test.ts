import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Safari on iPhone zooms the whole page when a field under 16px gets focus,
// and the traveller has to pinch back out. Fields are styled in many places
// (fieldInput, the chat box, the booking form, the print page), so one rule
// in globals.css sets every text field, text area and select to 16px on a
// touch screen, outside Tailwind's layers so no utility class can undercut
// it. Desktop keeps the smaller size the design uses.
const here = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(path.join(here, "globals.css"), "utf8");

/** The body of an at-rule block that starts at `from`, braces balanced. */
function blockAt(text: string, from: number): string {
  const open = text.indexOf("{", from);
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return text.slice(open + 1, i);
  }
  return "";
}

const touch = css.search(/@media \(pointer: coarse\)\s*\{/);
const touchBlock = touch < 0 ? "" : blockAt(css, touch);
const fieldRule = touchBlock.match(/([^{}]*)\{([^}]*)\}/g)?.find((r) => /\btextarea\b/.test(r) && /\bselect\b/.test(r)) ?? "";

/** The smallest a font-size value can be, in px (16px root). */
function smallestPx(value: string): number {
  const inner = value.match(/^max\((.*)\)$/)?.[1];
  if (inner) return Math.max(...inner.split(",").map((v) => smallestPx(v.trim())));
  const n = parseFloat(value);
  if (value.endsWith("rem")) return n * 16;
  if (value.endsWith("px")) return n;
  return 0;
}

/** Every <input>, <textarea> and <select> opening tag, whole: braces and
 *  quotes are followed, so an `=>` or `>` inside a prop doesn't end it. */
function fieldTags(text: string): string[] {
  const tags: string[] = [];
  for (const m of text.matchAll(/<(input|textarea|select)\b/g)) {
    let depth = 0;
    let quote: string | null = null;
    for (let i = m.index + m[0].length; i < text.length; i++) {
      const c = text[i];
      if (quote) {
        if (c === "\\") i++;
        else if (c === quote) quote = null;
      } else if (c === '"' || c === "'" || c === "`") quote = c;
      else if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0) {
        tags.push(text.slice(m.index, i + 1));
        break;
      }
    }
  }
  return tags;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? sourceFiles(full) : full.endsWith(".tsx") ? [full] : [];
  });
}

describe("form fields don't make an iPhone zoom", () => {
  it("one touch-screen rule covers text fields, text areas and selects", () => {
    expect(fieldRule).not.toBe("");
    const selector = fieldRule.slice(0, fieldRule.indexOf("{"));
    expect(selector).toMatch(/(^|[\s,])input\b/);
    // Ticks, radios and the like have no text to zoom into; text inputs do.
    expect(selector).not.toMatch(/input:not\([^)]*\b(text|email|password|search|number|tel|url|date)\b/);
  });

  it("sets them to at least 16px", () => {
    const size = fieldRule.match(/font-size:\s*([^;}]+)/)?.[1]?.trim() ?? "";
    expect(smallestPx(size)).toBeGreaterThanOrEqual(16);
  });

  it("sits outside Tailwind's layers, so a utility class can't undercut it", () => {
    // At the top level: every block opened before it (a layer included) is closed.
    const before = css.slice(0, touch).replace(/\/\*[\s\S]*?\*\//g, "");
    const depth = (before.match(/\{/g) ?? []).length - (before.match(/\}/g) ?? []).length;
    expect(touch).toBeGreaterThan(-1);
    expect(depth).toBe(0);
  });

  it("reads a field's tag whole, past arrows and braces in its props", () => {
    const tags = fieldTags(`<input onChange={(e) => set(e.target.value > 2)} style={{ fontSize: 12 }} className="a" />`);
    expect(tags).toHaveLength(1);
    expect(tags[0]).toContain("fontSize");
    expect(fieldTags(`<select value={x} className={\`\${field} text-sm!\`}>`)[0]).toContain("text-sm!");
  });

  it("isn't beaten by an important size class or an inline size on a field", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(path.join(here, ".."))) {
      const text = readFileSync(file, "utf8");
      for (const tag of fieldTags(text)) {
        if (/(^|[\s"`{])!text-|\btext-[\w[\].-]+!|fontSize/.test(tag)) offenders.push(`${path.relative(here, file)}: ${tag.slice(0, 80)}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
