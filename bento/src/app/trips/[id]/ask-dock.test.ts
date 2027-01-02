/** On a phone "Ask Bento Man" rests in a dock along the foot of the screen:
 *  opaque and edge to edge, so nothing on the page shows beside it, half
 *  under it, and taps there reach the button only; the pages leave room
 *  under their last lines, and a focused field is scrolled clear of it. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/above-keyboard", () => ({ useSheetAboveKeyboard: () => null }));
const { TripChat } = await import("./trip-chat");
const { ROOM_FOR_ASK_DOCK } = await import("./ask-dock");
const { copy } = await import("@/copy");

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

  it("holds the button across a phone's width, no longer floating by itself over the page; on a tablet the pill stops at a phone's width, centred", () => {
    expect(out.indexOf(dock)).toBeLessThan(out.indexOf(button));
    expect(classes(button)).toContain("w-full");
    expect(classes(button)).toContain("max-w-md");
    expect(classes(button)).toContain("mx-auto");
    expect(classes(button)).toContain("flex");
    expect(classes(button)).not.toContain("fixed");
    expect(button).toContain('aria-controls="bento-man"');
    expect(button).toContain('data-tour="chat"');
    expect(button).toContain(`>${copy.trip.askBentoMan}<`);
  });

  it("is slimmer on a short screen (a phone held sideways), where the day strip already takes the top", () => {
    expect(classes(dock)).toContain("[@media(max-height:500px)]:pt-1");
    expect(classes(dock)).toContain("[@media(max-height:500px)]:pb-[calc(env(safe-area-inset-bottom)+0.25rem)]");
    expect(classes(button)).toContain("[@media(max-height:500px)]:min-h-10");
  });

  it("steps below the foot of the page while the keyboard is up (dock-aside.ts), still there to take the focus back", () => {
    expect(classes(dock)).toContain("data-aside:translate-y-full");
    expect(classes(dock)).toContain("data-aside:pointer-events-none");
    expect(dock).not.toContain("data-aside=");
  });

  it("comes before the chat, as the button did, so keyboard and screen reader order is unchanged", () => {
    expect(out.indexOf(button)).toBeLessThan(out.indexOf('id="bento-man"'));
  });
});

describe("room for the dock", () => {
  // The pages' own tests check that their <main> keeps this room; the
  // journey checks in a browser that the last lines end above the dock and
  // that a focused field scrolls clear of it (scroll-padding-bottom).
  it("is the dock, the safe area and a gap under the page's last lines, on phones only", () => {
    expect(ROOM_FOR_ASK_DOCK).toBe("pb-[calc(env(safe-area-inset-bottom)+6rem)] lg:pb-6");
  });
});
