/** The pictures a guide page names are really there,
 *  and light enough for a phone on the move. */
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LUGGAGE_SCENES } from "@/app/guides/luggage/scenes";
import { TIPS_SCENES } from "@/app/guides/tips-scenes";

const GUIDES = join(process.cwd(), "public/guides");
const MOST_BYTES = 300 * 1024;

it("gives every guide picture a folder of its own", () => {
  const names = [...Object.values(LUGGAGE_SCENES), ...Object.values(TIPS_SCENES)].map((s) => s.name);
  expect(new Set(names).size).toBe(names.length);
});

describe.each([...Object.values(LUGGAGE_SCENES), ...Object.values(TIPS_SCENES)])("$name", ({ name, layers }) => {
  const dir = join(GUIDES, name);
  const files = ["base.webp", ...layers.map((layer) => layer.file)];

  it("has every file", () => {
    for (const file of files) expect(existsSync(join(dir, file)), file).toBe(true);
  });

  it("totals at most 300 KB, with no stray files", () => {
    const found = existsSync(dir) ? readdirSync(dir) : [];
    expect(found.sort()).toEqual([...files].sort());
    expect(found.reduce((sum, file) => sum + statSync(join(dir, file)).size, 0)).toBeLessThanOrEqual(MOST_BYTES);
  });
});
