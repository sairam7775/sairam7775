/** The last-resort page is prerendered, so with the stricter script policy
 *  enforced its scripts carry no nonce and are blocked: "Try again" must
 *  still work, as a plain link that loads the same address again. */
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { copy } from "@/copy";
import GlobalError from "../global-error";

// Called as a plain function below, outside a render.
vi.mock("react", async (real) => ({ ...(await real<typeof import("react")>()), useEffect: () => {} }));

describe("the whole-app error page without scripts", () => {
  it("loads the same address again, query included, from a plain link", () => {
    const html = renderToStaticMarkup(createElement(GlobalError, { error: new Error("x"), retry: () => {} }));
    // A GET form would replace the query with its own (empty) fields.
    expect(html).not.toContain("<form");
    const link = html.match(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/);
    expect(link?.[2]).toBe(copy.common.tryAgain);
    const here = "https://bento.example/trips/abc?day=2027-04-12&tab=plan";
    expect(new URL(link![1], here).href).toBe(here);
  });

  it("with scripts, reads again in place instead of loading the page", () => {
    let retried = 0;
    let prevented = 0;
    const tree = GlobalError({ error: new Error("x"), retry: () => { retried++; } });
    const find = (node: unknown): { props: Record<string, unknown> } | null => {
      if (!node || typeof node !== "object") return null;
      const el = node as { type?: unknown; props?: Record<string, unknown> };
      if (el.type === "a") return el as { props: Record<string, unknown> };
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
