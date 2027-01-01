/** A tap or a click shows at once. On a phone, Tailwind's `hover:` colours
 *  never apply (they wait for a pointer that can hover), so before this a
 *  pressed button looked exactly like one at rest. One set of rules in
 *  globals.css answers every press, as soon as the browser counts it as
 *  one (a quick tap when the finger lifts, a held touch after the browser's
 *  short press delay): the control takes a tint of its own text colour, and
 *  a button, pill, chip or tab sinks a little. Salmon lightens instead, so
 *  its dark text keeps its contrast; text links thicken their underline,
 *  since they sit on any background; quiet delete buttons turn the pink of
 *  their hover; big tiles and rows only change tone. Reduced motion keeps the tint and drops the
 *  movement; a disabled control shows nothing. And a button that waits on
 *  the server says so until the answer comes (SubmitButton). */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import { PALETTES } from "@/components/seasonal/palettes";

const form = vi.hoisted(() => ({ pending: false }));
vi.mock("react-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-dom")>()),
  useFormStatus: () => (form.pending ? { pending: true, data: new FormData(), method: "post", action: null } : { pending: false, data: null, method: null, action: null }),
}));
vi.mock("@/app/(auth)/actions", () => ({ signOut: vi.fn() }));
vi.mock("./trips/[id]/actions", () => ({ acceptProposal: vi.fn(), rejectProposal: vi.fn() }));
vi.mock("./trips/[id]/day-actions", () => ({ moveItem: vi.fn(), removeItem: vi.fn(), reorderDay: vi.fn(), replanDayAction: vi.fn(), togglePin: vi.fn() }));
vi.mock("./trips/[id]/booking-actions", () => ({ planBooking: vi.fn(), unplanBooking: vi.fn() }));
vi.mock("./trips/[id]/vault/actions", () => ({ dismissGap: vi.fn(), restoreGap: vi.fn(), tickArrival: vi.fn() }));

const { AppHeader } = await import("@/components/app-header");
const { GoogleButton } = await import("./(auth)/ui");
const { DayBox } = await import("./trips/[id]/day-box");
const { DismissForm, DismissedGaps } = await import("./trips/[id]/vault/gap-cards");
const { ArrivalCard } = await import("./trips/[id]/arrival-card");
const { arrivalList } = await import("@/lib/trips/arrival");

const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), "utf8");
const css = read("./globals.css");

/** Top-level rules and at-rule blocks, in order, braces balanced; a rule
 *  inside `@layer` or `@media` is returned with that wrapper. */
function rules(text: string): { wrapper: string; selector: string; body: string }[] {
  const out: { wrapper: string; selector: string; body: string }[] = [];
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
  const walk = (chunk: string, wrapper: string) => {
    let i = 0;
    while (i < chunk.length) {
      const open = chunk.indexOf("{", i);
      if (open < 0) break;
      let depth = 0;
      let close = open;
      for (; close < chunk.length; close++) {
        if (chunk[close] === "{") depth++;
        else if (chunk[close] === "}" && --depth === 0) break;
      }
      const head = chunk.slice(i, open).replace(/^[\s;]*(@import[^;]*;)?/, "").trim();
      const inner = chunk.slice(open + 1, close);
      if (head.startsWith("@media") || head.startsWith("@layer") || head.startsWith("@supports")) walk(inner, `${wrapper} ${head}`.trim());
      else out.push({ wrapper, selector: head, body: inner });
      i = close + 1;
    }
  };
  walk(clean, "");
  return out;
}

const all = rules(css);
const pressed = all.filter((r) => r.selector.includes(":active"));
const tintRule = pressed.find((r) => /background-image:[^;]*--press-tint/.test(r.body));
const sinkRule = pressed.find((r) => /(^|[\s;])scale:/.test(r.body));
const tint = css.match(/--press-tint:\s*color-mix\(in srgb, currentColor (\d+(?:\.\d+)?)%, transparent\)/);
const salmon = css.match(/\.bg-accent\s*\{\s*--press-tint:\s*rgb\(255 255 255 \/ (0?\.\d+)\)/);

describe("a press shows at once", () => {
  it("every kind of pressable takes a tint of its own text colour, unlayered so a tile's own background can't hide it", () => {
    expect(tintRule).toBeDefined();
    for (const kind of ["a[href]", "button", "summary", '[role="button"]', '[role="tab"]', 'input:is([type="submit"]', 'label:has(> input:is([type="checkbox"], [type="radio"])'])
      expect(tintRule!.selector, kind).toContain(kind);
    // A chip draws its look on the span after a hidden radio or tick.
    expect(tintRule!.selector).toMatch(/label:active > input\.peer:is\([^)]*\):not\(:disabled\) \+ \*/);
    expect(tintRule!.wrapper).toBe("");
    expect(tint).not.toBeNull();
    expect(Number(tint![1])).toBeGreaterThanOrEqual(6);
  });

  // The build turns a bare color-mix() with currentColor into a fallback of
  // currentColor itself, so a browser without color-mix (Safari before
  // 16.2, Chrome before 111) would fill a pressed button with its own text
  // colour and hide the label. The tint is written with its own safe
  // fallback instead: nothing, where color-mix isn't known.
  it("falls back to no tint, never a solid fill, where color-mix isn't supported", () => {
    const plain = all.find((r) => r.wrapper === "" && r.selector === ":root" && /--press-tint/.test(r.body));
    expect(plain?.body).toMatch(/--press-tint:\s*transparent/);
    const mixed = all.find((r) => /--press-tint:\s*color-mix/.test(r.body));
    expect(mixed?.wrapper).toBe("@supports (color: color-mix(in srgb, red, red))");
    expect(mixed?.selector).toBe(":root");
  });

  it("a disabled control, or one marked press-none, shows nothing", () => {
    for (const r of [tintRule!, sinkRule!]) {
      expect(r.selector).toMatch(/\):active:not\(:disabled, \[aria-disabled="true"\], \.press-none/);
      // A chip's hidden input is what gets disabled.
      expect(r.selector).toMatch(/input\.peer:is\([^)]*\):not\(:disabled\) \+/);
    }
  });

  it("buttons, pills, chips and tabs sink a little, quick in and a little slower out", () => {
    expect(sinkRule).toBeDefined();
    const scale = Number(sinkRule!.body.match(/scale:\s*([\d.]+)/)?.[1]);
    expect(scale).toBeGreaterThanOrEqual(0.96);
    expect(scale).toBeLessThanOrEqual(0.98);
    for (const kind of ["a[href]", "button", '[role="button"]', '[role="tab"]', 'input:is([type="submit"]']) expect(sinkRule!.selector).toContain(kind);
    const into = Number(tintRule!.body.match(/transition-duration:\s*([\d.]+)s/)?.[1]);
    const rest = all.find((r) => /transition:\s*scale\s+[\d.]+s/.test(r.body));
    const out = Number(rest?.body.match(/transition:\s*scale\s+([\d.]+)s/)?.[1]);
    expect(into).toBeGreaterThanOrEqual(0.06);
    expect(into).toBeLessThanOrEqual(0.12);
    expect(out).toBeGreaterThan(into);
    expect(out).toBeLessThanOrEqual(0.25);
    // In Tailwind's base layer, so a component's own transition still wins.
    expect(rest?.wrapper).toContain("@layer base");
  });

  it("big tiles, lifted cards and rows change tone only", () => {
    for (const flat of [".tile", ".lift", ".box", ".press-flat"]) expect(sinkRule!.selector, flat).toContain(flat);
    expect(sinkRule!.selector).not.toMatch(/(^|[\s,(])summary/);
    // A lifted card comes back down while it is held.
    expect(pressed.find((r) => r.selector.includes(".lift:active"))?.body).toMatch(/transform:\s*none/);
  });

  // A touch screen keeps :hover on the last element tapped, so an unguarded
  // hover look stays on after the tap (a day tile stayed raised on a Pixel).
  // Every hover look of our own waits for a pointer that can hover, as
  // Tailwind's `hover:` does; only reduced motion may switch one off anywhere.
  it("a hover look of its own never sticks after a tap", () => {
    const hovers = all.filter((r) => r.selector.includes(":hover"));
    expect(hovers.map((r) => r.selector)).toContain(".lift:hover");
    for (const r of hovers) {
      if (r.wrapper.includes("prefers-reduced-motion: reduce")) continue;
      expect(r.wrapper, r.selector).toContain("@media (hover: hover)");
    }
  });

  it("reduced motion keeps the tint and drops the movement", () => {
    expect(sinkRule!.wrapper).toContain("@media (prefers-reduced-motion: no-preference)");
    expect(tintRule!.wrapper).not.toContain("prefers-reduced-motion");
    expect(pressed.find((r) => r.selector.includes(".lift:active"))?.wrapper).toContain("@media (prefers-reduced-motion: no-preference)");
  });

  it("never uses a filter", () => {
    for (const r of pressed) expect(r.body).not.toMatch(/(^|[\s;-])filter:/);
  });

  // A text link is one styled underlined, or underlined on hover; not one
  // that only sets where an underline would sit (underline-offset-2).
  const textLink = 'a[href]:is([class~="underline"], [class~="hover:underline"])';
  it("text links thicken their underline instead of tinting or sinking", () => {
    expect(pressed.find((r) => r.selector.startsWith(`${textLink}:active`))?.body).toMatch(/text-decoration-thickness:\s*2px/);
    expect(all.find((r) => r.selector === textLink)?.body).toMatch(/--press-tint:\s*transparent/);
    expect(sinkRule!.selector).toContain(`:not(:disabled, [aria-disabled="true"], .press-none, .press-flat, .tile, .lift, .box, [class~="underline"], [class~="hover:underline"])`);
    expect(css).not.toMatch(/class\*="underline"/);
  });

  // Phones never show the hover pink, so a press there shows it instead;
  // with a mouse the pink is already on, and the press changes nothing more.
  it("quiet delete buttons turn their hover pink when pressed", () => {
    expect(all.find((r) => r.selector === ".hover\\:bg-ume-soft")?.body).toMatch(/--press-tint:\s*var\(--color-ume-soft\)/);
  });
});

// Contrast while pressed, in both themes: every pair stays at 4.5:1.
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c: number[]) => {
  const [r, g, b] = c.map((x) => {
    const v = x / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: number[], b: number[]) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const over = (bg: number[], c: number[], alpha: number) => bg.map((v, i) => v * (1 - alpha) + c[i] * alpha);
const token = (name: string, theme: "light" | "dark") => {
  const found = [...css.slice(0, css.indexOf("@media print")).matchAll(new RegExp(`--color-${name}: (#[0-9a-f]{6})`, "g"))].map((m) => m[1]);
  return hex(theme === "light" ? found[0] : found[found.length - 1]);
};

describe("pressed colours keep their contrast", () => {
  const themes = ["light", "dark"] as const;
  it.each(themes)("salmon buttons, at rest and hovered, in the %s theme", (theme) => {
    expect(salmon).not.toBeNull();
    const alpha = Number(salmon![1]);
    expect(alpha).toBeGreaterThanOrEqual(0.12);
    for (const fill of ["accent", "accent-deep"]) expect(contrast(token("on-accent", theme), over(token(fill, theme), [255, 255, 255], alpha)), fill).toBeGreaterThanOrEqual(4.5);
  });

  it.each(themes)("white, quiet and lacquer buttons, in the %s theme", (theme) => {
    const p = Number(tint![1]) / 100;
    const pairs: [string, string][] = [
      ["ink", "surface"], ["ink", "sunk"], ["ink", "paper"],
      ["ink-2", "surface"], ["ink-2", "sunk"], ["ink-2", "paper"],
      ["ink-3", "surface"], ["ink-3", "sunk"], ["ink-3", "paper"],
      ["accent-ink", "surface"], ["accent-ink", "paper"],
      ["rice", "lacquer"],
    ];
    for (const [text, fill] of pairs) expect(contrast(token(text, theme), over(token(fill, theme), token(text, theme), p)), `${text} on ${fill}`).toBeGreaterThanOrEqual(4.5);
  });

  it.each(themes)("a quiet delete button pressed on a phone (its grey on pink), in the %s theme", (theme) => {
    for (const text of ["ink-2", "ink-3"]) expect(contrast(token(text, theme), token("ume-soft", theme)), text).toBeGreaterThanOrEqual(4.5);
  });

  it("header and page links on every seasonal sky and paper, in both themes", () => {
    const p = Number(tint![1]) / 100;
    for (const [scene, palette] of Object.entries(PALETTES))
      for (const theme of themes)
        for (const behind of [...palette[theme].sky, ...palette[theme].paper])
          for (const text of ["ink", "ink-2"])
            expect(contrast(token(text, theme), over(hex(behind), token(text, theme), p)), `${scene} ${theme} ${text} on ${behind}`).toBeGreaterThanOrEqual(4.5);
  });
});

describe("a button that waits on the server says so", () => {
  beforeEach(() => { form.pending = false; });
  const button = (html: string, label: string) => html.match(new RegExp(`<button[^>]*>(?:(?!</button>)[\\s\\S])*${label}`))?.[0] ?? "";

  it("Sign out, on every page", () => {
    expect(button(renderToStaticMarkup(createElement(AppHeader, {})), copy.common.signOut)).toMatch(/aria-busy="false"/);
    form.pending = true;
    const waiting = button(renderToStaticMarkup(createElement(AppHeader, {})), copy.common.signingOut);
    expect(waiting).toMatch(/disabled=""/);
    expect(waiting).toMatch(/aria-busy="true"/);
  });

  it("Continue with Google, while Google's page loads", () => {
    form.pending = true;
    const waiting = button(renderToStaticMarkup(createElement(GoogleButton, { label: copy.auth.google })), copy.auth.googlePending);
    expect(waiting).toMatch(/disabled=""/);
    expect(waiting).toMatch(/aria-busy="true"/);
  });

  it("Re-plan this day, while the planner works", () => {
    const props = {
      tripId: "t1", date: "2026-11-28", cityId: "kyoto-city", cityName: "Kyoto", tier: copy.coverage.deep,
      items: [{ placeId: "kyo-fushimi", name: "Fushimi Inari Taisha", startMin: 540, durationMin: 90, locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null }],
      seen: "s", budgetMin: 480, fillPct: 20, activeMin: 90, overBy: 0, overFromIndex: null, lunch: null, editable: true, mainSights: false, bookings: [], tripDays: ["2026-11-28"],
    };
    expect(button(renderToStaticMarkup(createElement(DayBox, props)), copy.day.replan)).toMatch(/type="submit"/);
    form.pending = true;
    expect(button(renderToStaticMarkup(createElement(DayBox, props)), copy.day.replanning)).toMatch(/aria-busy="true"/);
  });

  it("Not a problem, Show again and Hide, while they save", () => {
    form.pending = true;
    const dismiss = renderToStaticMarkup(createElement(DismissForm, { tripId: "t1", gapKey: "bed:x" }));
    expect(button(dismiss, copy.common.saving)).toMatch(/aria-busy="true"/);
    const restore = renderToStaticMarkup(createElement(DismissedGaps, { tripId: "t1", gaps: [{ key: "bed:x", title: "No bed" }] }));
    expect(button(restore, copy.common.saving)).toMatch(/aria-busy="true"/);
    const list = arrivalList({ start: "2027-04-10", end: "2027-04-20", today: "2027-03-20", firstCity: "Kyoto", dismissed: new Set() })!;
    const arrival = renderToStaticMarkup(createElement(ArrivalCard, { tripId: "t1", day: null, list }));
    expect(button(arrival, copy.common.saving)).toMatch(/aria-busy="true"/);
  });
});

describe("where a press would look wrong", () => {
  it("the dim layer behind the chat sheet doesn't shrink or tint", () => {
    expect(read("./trips/[id]/trip-chat.tsx")).toMatch(/aria-label=\{copy\.trip\.closeBentoMan\}[\s\S]{0,80}className="press-none /);
  });
  it("full-width rows change tone only", () => {
    expect(read("./settings/ui.tsx")).toMatch(/const row = "press-flat /);
    expect(read("./trips/[id]/add-place.tsx").match(/press-flat flex min-h-11 w-full/g)).toHaveLength(2);
    expect(read("./trips/plan/ready-made-picker.tsx")).toMatch(/<span className="press-flat flex h-full/);
  });
});
