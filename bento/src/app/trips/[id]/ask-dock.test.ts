/** On a phone "Ask Bento Man" rests in a dock along the foot of the screen:
 *  opaque and edge to edge, so nothing on the page shows beside it, half
 *  under it, and taps there reach the button only; the pages leave room
 *  under their last lines, and a focused field is scrolled clear of it. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/above-keyboard", () => ({ useSheetAboveKeyboard: () => null }));
const { TripChat } = await import("./trip-chat");
const { ROOM_FOR_ASK_DOCK } = await import("./ask-dock");
const { copy } = await import("@/copy");

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const html = () => renderToStaticMarkup(createElement(TripChat, null, createElement("p", null, "chat")));
const classes = (tag: string) => tag.match(/class="([^"]*)"/)?.[1].split(/\s+/) ?? [];

describe("the Ask Bento Man dock", () => {
  const out = html();
  const dock = out.match(/<div[^>]*data-ask-dock[^>]*>/)?.[0] ?? "";
  const button = out.match(/<button[^>]*>Ask Bento Man<\/button>/)?.[0] ?? "";

  it("is fixed to the foot of the screen, edge to edge, opaque, above the safe area, on phones only", () => {
    expect(dock).not.toBe("");
    for (const c of ["fixed", "inset-x-0", "bottom-0", "bg-paper", "border-t", "border-rule", "lg:hidden", "print:hidden"]) expect(classes(dock)).toContain(c);
    expect(dock).toContain("env(safe-area-inset-bottom)");
  });

  it("holds the button across its width, no longer floating by itself over the page", () => {
    expect(out.indexOf(dock)).toBeLessThan(out.indexOf(button));
    expect(classes(button)).toContain("w-full");
    expect(classes(button)).not.toContain("fixed");
    expect(button).toContain('aria-controls="bento-man"');
    expect(button).toContain('data-tour="chat"');
    expect(button).toContain(`>${copy.trip.askBentoMan}<`);
  });

  it("comes before the chat, as the button did, so keyboard and screen reader order is unchanged", () => {
    expect(out.indexOf(button)).toBeLessThan(out.indexOf('id="bento-man"'));
  });
});

describe("room for the dock", () => {
  it("leaves the plan and Bookings room under their last lines on a phone, the safe area included", () => {
    expect(ROOM_FOR_ASK_DOCK).toBe("pb-[calc(env(safe-area-inset-bottom)+6rem)] lg:pb-6");
    for (const page of ["page.tsx", "vault/page.tsx"]) {
      expect(read(page)).toMatch(/<main className=\{`[^`]*\$\{ROOM_FOR_ASK_DOCK\}`\}>/);
      expect(read(page)).not.toMatch(/<main[^>]*\bpb-24\b/);
    }
  });

  it("scrolls a focused field or a link's target clear of it", () => {
    const css = read("../../globals.css");
    expect(css).toMatch(/@media not all and \(min-width: 64rem\) \{\s*html:has\(\[data-ask-dock\]\) \{\s*scroll-padding-bottom: calc\(env\(safe-area-inset-bottom\) \+ 5rem\);/);
  });

  it("needs no room kept by hand beside it: the Bookings bar runs full width", () => {
    expect(read("bookings-bar.tsx")).not.toMatch(/pr-\[10\.5rem\]/);
  });
});
