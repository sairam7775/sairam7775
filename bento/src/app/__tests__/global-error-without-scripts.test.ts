/** The last-resort page is prerendered, so with the stricter script policy
 *  enforced its scripts carry no nonce and are blocked: "Try again" must
 *  still work, as a plain link that loads the same address again. Once its
 *  scripts run, it is a real button that reads again in place. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { copy } from "@/copy";
import GlobalError from "../global-error";

// Called as a plain function below, outside a render. Whether scripts run is
// the store's browser snapshot against its server one, as React hydrates it.
const scripts = vi.hoisted(() => ({ on: false }));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  useEffect: () => {},
  useSyncExternalStore: (_subscribe: unknown, browser: () => unknown, server: () => unknown) => (scripts.on ? browser() : server()),
}));

type El = { type?: unknown; props: Record<string, unknown> };
const all = (node: unknown): El[] => {
  if (!node || typeof node !== "object") return [];
  const el = node as El;
  const kids = el.props?.children;
  return [el, ...(Array.isArray(kids) ? kids : [kids]).flatMap(all)];
};
const tree = (retry: () => void = () => {}) => all(GlobalError({ error: new Error("x"), retry }));

beforeEach(() => { scripts.on = false; });

describe("the whole-app error page without scripts", () => {
  it("loads the same address again, query included, from a plain link", () => {
    const html = renderToStaticMarkup(createElement(GlobalError, { error: new Error("x"), retry: () => {} }));
    // A GET form would replace the query with its own (empty) fields.
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<button");
    const link = html.match(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/);
    expect(link?.[2]).toBe(copy.common.tryAgain);
    const here = "https://bento.example/trips/abc?day=2027-04-12&tab=plan";
    expect(new URL(link![1], here).href).toBe(here);
  });
});

describe("the whole-app error page with scripts", () => {
  it("is a real button that reads again in place, and no link", () => {
    scripts.on = true;
    let retried = 0;
    const els = tree(() => { retried++; });
    expect(els.some((e) => e.type === "a")).toBe(false);
    const button = els.find((e) => e.type === "button")!;
    expect(button.props.type).toBe("button");
    expect(button.props.children).toBe(copy.common.tryAgain);
    (button.props.onClick as () => void)();
    expect(retried).toBe(1);
  });
});
