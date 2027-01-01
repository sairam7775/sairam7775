/** The chat's scripted next steps are the page's words, never Bento Man's:
 *  nothing of them is stored as a chat message, and nothing the model reads
 *  (its prompt, tools, trip state or history) knows about them. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const filesIn = (dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (e.name === "__tests__" ? [] : filesIn(join(dir, e.name))) : /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []);

describe("what reaches the model", () => {
  it("no model-facing file reads the stored answer or the scripted words", () => {
    for (const file of [...filesIn("lib/bento-man"), "app/api/chat/route.ts"]) {
      const text = readFileSync(join(root, file), "utf8");
      expect(text, file).not.toMatch(/gap_dismissals|after-route|afterRoute|bookings:asked/);
    }
  });

  it("the flow writes no chat message: its one action keeps only the answer", () => {
    const action = readFileSync(join(root, "app/trips/[id]/after-route-actions.ts"), "utf8");
    expect(action).not.toMatch(/chat_messages|append\(/);
    expect(action.match(/\.from\("([a-z_]+)"\)/g)).toEqual(['.from("trips")', '.from("gap_dismissals")']);
  });
});
