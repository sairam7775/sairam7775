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

// Safari on iPhone draws a date or time field as a button. When the field's
// width isn't a fixed length (ours are w-full), it gives the field a minimum
// width of the longest date it could show and switches it to content-box, so
// `w-full` plus the padding and border sticks out past the card's edge (and
// it forces its own padding). It does this only while the field keeps the
// browser's own look: `appearance: none` leaves our box as styled. The rule
// sits in Tailwind's base layer so a field's own width class (the booking
// form's min-w-[10rem], the time's w-[7.5rem]) still wins over min-width: 0.
const DATE_TYPES = ["date", "time", "datetime-local", "month", "week"];

/** Every top-level rule inside `@layer base { ... }` blocks, comments gone. */
function baseLayerRules(text: string): string[] {
  const rules: string[] = [];
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of clean.matchAll(/@layer base\s*\{/g)) rules.push(...(blockAt(clean, m.index).match(/[^{}]+\{[^{}]*\}/g) ?? []));
  return rules;
}

const dateRule = baseLayerRules(css).find((r) => /input:is\(/.test(r) && /\[type="date"\]/.test(r)) ?? "";
const dateValueRule = baseLayerRules(css).find((r) => /::-webkit-date-and-time-value/.test(r)) ?? "";
const decl = (rule: string, prop: string) => rule.match(new RegExp(`(?:^|[;{\\s])${prop}:\\s*([^;}]+)`))?.[1]?.trim();

describe("date and time fields stay inside their box on an iPhone", () => {
  it("one base-layer rule covers every date and time type", () => {
    expect(dateRule).not.toBe("");
    const selector = dateRule.slice(0, dateRule.indexOf("{"));
    for (const type of DATE_TYPES) expect(selector).toContain(`[type="${type}"]`);
  });

  it("drops the browser's own look, so Safari doesn't resize it", () => {
    expect(decl(dateRule, "appearance")).toBe("none");
    expect(decl(dateRule, "-webkit-appearance")).toBe("none");
  });

  it("is border-box and may shrink to its container", () => {
    expect(decl(dateRule, "box-sizing")).toBe("border-box");
    expect(decl(dateRule, "min-width")).toBe("0");
  });

  it("keeps the value left-aligned and the field as tall as a text field when empty", () => {
    // Safari centres the value; an empty one would have no height at all.
    expect(decl(dateValueRule, "text-align")).toBe("start");
    expect(decl(dateValueRule, "min-height")).toBeTruthy();
  });

  it("isn't given the browser's look back on any field", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(path.join(here, ".."))) {
      for (const tag of fieldTags(readFileSync(file, "utf8"))) {
        if (/\bappearance-auto\b|appearance:/.test(tag)) offenders.push(`${path.relative(here, file)}: ${tag.slice(0, 80)}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

// With its own look gone, Safari on iPhone draws an empty date or time field
// as a blank box, where Chrome on a computer draws "yyyy/mm/dd" and "--:--"
// and Safari on a Mac today's date in grey. DateInput and TimeInput (components/form-controls.tsx) put a
// hint over an empty one; this rule shows it only where the browser draws
// nothing itself (-webkit-touch-callout is known only to WebKit on iPhone
// and iPad), so nobody sees two hints.
const topRules = (text: string) => {
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < clean.length; i++) {
    if (clean[i] === "{") depth++;
    else if (clean[i] === "}" && --depth === 0) { rules.push(clean.slice(start, i + 1).trim()); start = i + 1; }
  }
  return rules;
};
const supportsAt = css.search(/@supports \(-webkit-touch-callout: none\)\s*\{/);
const iosBlock = supportsAt < 0 ? "" : blockAt(css, supportsAt);
const iosHint = iosBlock.match(/\.field-hint\s*\{[^}]*\}/)?.[0] ?? "";
const plainHint = topRules(css).find((r) => /^\.field-hint\s*\{/.test(r)) ?? "";
const atBlock = (query: RegExp) => topRules(css).filter((r) => query.test(r.slice(0, r.indexOf("{")))).join("\n");

describe("an empty date or time field on an iPhone says what it is", () => {
  it("the field's box holds the hint over the field, in the base layer so layout classes win", () => {
    const box = baseLayerRules(css).find((r) => /^\s*\.field-box\s*\{/.test(r)) ?? "";
    expect(decl(box, "position")).toBe("relative");
    // A grid, so the field has no line gap under it and the hint covers it exactly.
    expect(decl(box, "display")).toBe("grid");
  });

  it("the hint is hidden everywhere else, where the browser draws its own", () => {
    expect(decl(plainHint, "display")).toBe("none");
  });

  it("shows only where the browser is WebKit on iPhone or iPad", () => {
    expect(iosHint).not.toBe("");
    expect(decl(iosHint, "display")).not.toBe("none");
    expect(decl(iosHint, "position")).toBe("absolute");
  });

  it("lets a tap through to the field and reads like a placeholder, with no halo", () => {
    expect(decl(iosHint, "pointer-events")).toBe("none");
    expect(decl(iosHint, "color")).toBe("var(--color-ink-3)");
    expect(decl(iosHint, "text-shadow")).toBe("none");
  });

  it("sits where the field's text starts and is its size on a touch screen", () => {
    // fieldInput: px-3 and a 1px border.
    expect(decl(iosHint, "padding-inline")).toBe("calc(0.75rem + 1px)");
    const touchHint = blockAt(iosBlock, iosBlock.search(/@media \(pointer: coarse\)/)).match(/\.field-hint\s*\{[^}]*\}/)?.[0] ?? "";
    expect(smallestPx(decl(touchHint, "font-size") ?? "")).toBeGreaterThanOrEqual(16);
  });

  it("dims with a disabled field, never prints, and (defensively) turns system grey in forced colours", () => {
    expect(css).toMatch(/input:disabled\s*\+\s*\.field-hint\s*\{[^}]*opacity:\s*0\.5/);
    expect(atBlock(/@media \(forced-colors: active\)/)).toMatch(/\.field-hint\s*\{[^}]*color:\s*GrayText/);
    expect(atBlock(/@media print/)).toMatch(/\.field-hint\s*\{[^}]*display:\s*none/);
  });

  it("every date and time field goes through DateInput or TimeInput, which carry the hint", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(path.join(here, ".."))) {
      if (file.endsWith(path.join("components", "form-controls.tsx"))) continue;
      for (const tag of fieldTags(readFileSync(file, "utf8"))) {
        if (new RegExp(`type=["{]?["'\`]?(${DATE_TYPES.join("|")})\\b`).test(tag)) offenders.push(`${path.relative(here, file)}: ${tag.slice(0, 80)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("every DateInput and TimeInput has a name of its own: a label pointing at it, or aria-label", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(path.join(here, ".."))) {
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(/<(DateInput|TimeInput)\b[\s\S]*?\/>/g)) {
        const tag = m[0];
        if (/\baria-label=/.test(tag)) continue;
        const id = tag.match(/\bid=(\{`[^`]*`\}|\{[^}]*\}|"[^"]*")/)?.[1];
        if (!id || !text.includes(`htmlFor=${id}`)) offenders.push(`${path.relative(here, file)}: ${tag.slice(0, 80)}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
