/** The last-resort page, shown when the root layout itself fails. Next draws
 *  it only with scripts (without them a root-layout failure is an empty
 *  page), so "Try again" is a real button that reads again in place: the
 *  address, query and hash included, stays as it was. */
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { copy } from "@/copy";
import GlobalError from "../global-error";

// Called as a plain function below, outside a render.
vi.mock("react", async (real) => ({ ...(await real<typeof import("react")>()), useEffect: () => {} }));

type El = { type?: unknown; props: Record<string, unknown> };
const all = (node: unknown): El[] => {
  if (!node || typeof node !== "object") return [];
  const el = node as El;
  const kids = el.props?.children;
  return [el, ...(Array.isArray(kids) ? kids : [kids]).flatMap(all)];
};

describe("the whole-app error page", () => {
  it("offers one Try again, a button, with nothing that navigates", () => {
    const html = renderToStaticMarkup(createElement(GlobalError, { error: new Error("x"), retry: () => {} }));
    expect(html).toContain(`<button type="button"`);
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain(`>${copy.common.tryAgain}</button>`);
    expect(html).not.toMatch(/<a[\s>]|<form|href=/);
  });

  it("reads again in place when pressed", () => {
    let retried = 0;
    const els = all(GlobalError({ error: new Error("x"), retry: () => { retried++; } }));
    const button = els.find((e) => e.type === "button")!;
    expect(button.props.type).toBe("button");
    expect(button.props.children).toBe(copy.common.tryAgain);
    (button.props.onClick as () => void)();
    expect(retried).toBe(1);
  });
});
