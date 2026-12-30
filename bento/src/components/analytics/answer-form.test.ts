/** The answer is saved, then every tab hears a "no", whatever this page
 *  thought the answer was. */
import { beforeEach, expect, it, vi } from "vitest";

const did: string[] = [];
vi.mock("@/app/settings/actions", () => ({
  setAnalytics: async (form: FormData) => { await Promise.resolve(); did.push(`saved ${form.get("analytics")}`); },
}));
vi.mock("@/lib/analytics/client", () => ({ stop: (answered: boolean) => did.push(`stop ${answered}`) }));

import { answer } from "./answer-form";

const form = (value: string) => { const f = new FormData(); f.set("analytics", value); return f; };
beforeEach(() => { did.length = 0; });

it("tells every tab about a no, once it is saved", async () => {
  await answer(form("no"));
  expect(did).toEqual(["saved no", "stop true"]);
});
it("stops nothing for a yes", async () => {
  await answer(form("yes"));
  expect(did).toEqual(["saved yes"]);
});
