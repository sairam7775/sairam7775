/** The last-resort page is prerendered, so with the stricter script policy
 *  enforced its scripts carry no nonce and are blocked: "Try again" must
 *  still work as a plain form that loads the page again. */
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { copy } from "@/copy";
import GlobalError from "../global-error";

// Called as a plain function below, outside a render.
vi.mock("react", async (real) => ({ ...(await real<typeof import("react")>()), useEffect: () => {} }));

describe("the whole-app error page without scripts", () => {
  it("loads the page again from a plain form", () => {
    const html = renderToStaticMarkup(createElement(GlobalError, { error: new Error("x"), retry: () => {} }));
    expect(html).toMatch(/<form method="get"><button type="submit"[^>]*>/);
    expect(html).toContain(`>${copy.common.tryAgain}</button></form>`);
  });

  it("with scripts, reads again in place instead of loading the page", () => {
    let retried = 0;
    let prevented = 0;
    const tree = GlobalError({ error: new Error("x"), retry: () => { retried++; } });
    const find = (node: unknown): { props: Record<string, unknown> } | null => {
      if (!node || typeof node !== "object") return null;
      const el = node as { type?: unknown; props?: Record<string, unknown> };
      if (el.type === "button") return el as { props: Record<string, unknown> };
      const kids = el.props?.children;
      for (const kid of Array.isArray(kids) ? kids : [kids]) {
        const hit = find(kid);
        if (hit) return hit;
      }
      return null;
    };
    (find(tree)!.props.onClick as (e: { preventDefault(): void }) => void)({ preventDefault: () => { prevented++; } });
    expect([retried, prevented]).toEqual([1, 1]);
  });
});
