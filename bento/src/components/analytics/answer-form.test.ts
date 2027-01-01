/** The answer is saved, then every tab hears a "no", whatever this page
 *  thought the answer was. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, expect, it, vi } from "vitest";

const did: string[] = [];
vi.mock("@/app/settings/actions", () => ({
  setAnalytics: async (form: FormData) => { await Promise.resolve(); did.push(`saved ${form.get("analytics")}`); },
}));
vi.mock("@/lib/analytics/client", () => ({ start: (answered: boolean) => did.push(`start ${answered}`), stop: (answered: boolean) => did.push(`stop ${answered}`) }));

import { answer } from "./answer-form";

const form = (value: string) => { const f = new FormData(); f.set("analytics", value); return f; };
beforeEach(() => { did.length = 0; });

it("tells every tab about a no, once it is saved", async () => {
  await answer(form("no"));
  expect(did).toEqual(["saved no", "stop true"]);
});
it("starts on a yes, once it is saved, even where the page showed yes already", async () => {
  await answer(form("yes"));
  expect(did).toEqual(["saved yes", "start true"]);
});
it("is the only way an answer is saved", () => {
  const src = join(process.cwd(), "src");
  const uses = readdirSync(src, { recursive: true, encoding: "utf8" })
    // guard-lists.ts names every server action for the emergency guard's
    // tests; it calls none.
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith("maintenance/guard-lists.ts") && readFileSync(join(src, f), "utf8").includes("setAnalytics"))
    .map((f) => f.replaceAll("\\", "/")).sort();
  expect(uses).toEqual(["app/settings/actions.ts", "components/analytics/answer-form.tsx"]);
});
