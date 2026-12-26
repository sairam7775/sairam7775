import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { NOTICES_FILE, SHIPPED_TOOLS, buildNotices, licenceProblems, withoutText, type Lock } from "./notices";

const ROOT = path.resolve(__dirname, "../../..");
const lock = JSON.parse(readFileSync(path.join(ROOT, "package-lock.json"), "utf8")) as Lock;
const one = (license: string | undefined, dev = false, name = "x"): Lock => ({ packages: { "": {}, [`node_modules/${name}`]: { version: "1.0.0", license, dev } } });

describe("open source licences", () => {
  it("every package Bento installs has a licence it can keep to", () => {
    expect(Object.keys(lock.packages).length).toBeGreaterThan(300);
    expect(licenceProblems(lock)).toEqual([]);
  });

  it("refuses a licence that isn't on the list, and a missing one", () => {
    expect(licenceProblems(one("MIT"))).toEqual([]);
    expect(licenceProblems(one("AGPL-3.0-only"))).toEqual(["x@1.0.0: AGPL-3.0-only"]);
    expect(licenceProblems(one("GPL-3.0-only", true))).toEqual(["x@1.0.0: GPL-3.0-only"]);
    expect(licenceProblems(one(undefined))).toEqual(["x@1.0.0: no licence named"]);
    expect(licenceProblems(one("MIT AND GPL-2.0-only"))).toHaveLength(1);
    expect(licenceProblems(one("(GPL-2.0-only OR MIT)"))).toEqual([]);
  });

  it("isn't fooled by a licence that mixes AND with OR", () => {
    expect(licenceProblems(one("(MIT OR Apache-2.0) AND GPL-3.0-only"))).toHaveLength(1);
    expect(licenceProblems(one("GPL-3.0-only AND (MIT OR Apache-2.0)"))).toHaveLength(1);
    expect(licenceProblems(one("(MIT OR GPL-2.0-only) AND AGPL-3.0-only"))).toHaveLength(1);
    expect(licenceProblems(one("(MIT OR Apache-2.0) AND ISC"))).toEqual([]);
  });

  it("allows MPL only in tools, and LGPL only in the image library", () => {
    expect(licenceProblems(one("MPL-2.0", true))).toEqual([]);
    expect(licenceProblems(one("MPL-2.0"))).toHaveLength(1);
    expect(licenceProblems(one("LGPL-3.0-or-later"))).toHaveLength(1);
    expect(licenceProblems(one("LGPL-3.0-or-later", false, "@img/sharp-libvips-linux-x64"))).toEqual([]);
    expect(licenceProblems(one("LGPL-3.0-or-later", false, "@img/sharp-something-new"))).toHaveLength(1);
  });

  it("the notices visitors can read are up to date (npm run notices)", () => {
    const file = readFileSync(path.join(ROOT, NOTICES_FILE), "utf8");
    expect(file).toBe(buildNotices(ROOT, lock));
    for (const name of ["react", "next", "posthog-js", "lottie-web", "tailwindcss", "@fontsource/dm-mono", "@fontsource/zen-maru-gothic"]) expect(file).toMatch(new RegExp(`^${name} \\d`, "m"));
    expect(file).toContain("Permission is hereby granted, free of charge");
    expect(file).toContain("SIL OPEN FONT LICENSE");
  });

  // Next.js carries these inside itself; whatwg-fetch goes to old browsers.
  it("lists packages inside Next.js even without a licence file, and its code for old browsers", () => {
    const file = readFileSync(path.join(ROOT, NOTICES_FILE), "utf8");
    for (const name of ["http-proxy-agent", "css.escape", "string-hash", "constants-browserify", "whatwg-fetch"]) expect(file).toMatch(new RegExp(`^${name.replace(".", "\\.")} \\(inside Next\\.js`, "m"));
    expect(file).toMatch(/^whatwg-fetch \(inside Next\.js[^\n]*\n\nCopyright \(c\) 2014-2023 GitHub, Inc\./m);
  });

  it("a package that loses its licence text is noticed", () => {
    expect(withoutText(ROOT, lock)).toEqual(["@next/env", "@posthog/browser-common", "client-only", "standardwebhooks"]);
  });

  it("no page uses a package installed only as a tool, whose notice would be missing", () => {
    const { devDependencies } = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as { devDependencies: Record<string, string> };
    const tools = Object.keys(devDependencies).filter((d) => !SHIPPED_TOOLS.includes(d));
    const src = path.join(ROOT, "src");
    const uses = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .flatMap((f) => [...readFileSync(path.join(src, f), "utf8").matchAll(/^import (?!type\b)[^;]*?["']([^"'.][^"']*)["']/gm)].map((m) => ({ f, from: m[1] })))
      .filter(({ from }) => tools.some((t) => from === t || from.startsWith(`${t}/`)));
    expect(uses).toEqual([]);
  });

  it("the About page links them", () => {
    expect(`public${copy.about.code.link.href}`).toBe(NOTICES_FILE);
  });
});
