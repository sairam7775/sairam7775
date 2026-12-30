import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { NOTICES_FILE, SHIPPED_TOOLS, buildNotices, licenceProblems, packagesLoaded, withoutText, type Lock } from "./notices";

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

  // Two icons in the page header are adapted from Feather, not installed.
  it("credits the Feather icons drawn in the page header, with their licence", () => {
    const file = readFileSync(path.join(ROOT, NOTICES_FILE), "utf8");
    expect(file).toMatch(/^feather-icons: the book-open and settings icons, adapted in the page header \(MIT\)\n\nThe MIT License \(MIT\)\n\nCopyright \(c\) 2013-2023 Cole Bemis\n/m);
    const header = readFileSync(path.join(ROOT, "src/components/app-header.tsx"), "utf8");
    expect(header.match(/Feather/g)).toHaveLength(2);
  });

  it("a package that loses its licence text is noticed", () => {
    expect(withoutText(ROOT, lock)).toEqual(["@next/env", "@posthog/browser-common", "client-only", "standardwebhooks"]);
  });

  it("sees every way a file can load a package", () => {
    const load = (code: string) => packagesLoaded(code);
    expect(load('import x from "a";')).toEqual(["a"]);
    expect(load('import {\n  x,\n} from "@s/a/file";')).toEqual(["@s/a/file"]);
    expect(load('import "a/style";')).toEqual(["a/style"]);
    expect(load('const x = () => import("a");')).toEqual(["a"]);
    expect(load('export * from "a";\nexport { b } from "b";')).toEqual(["a", "b"]);
    expect(load('@import "a";\n@import url("b/c.css");')).toEqual(["a", "b/c.css"]);
    expect(load('src: url(../../node_modules/@s/a/files/x.woff2) format("woff2"), url("../../node_modules/b/y.woff");')).toEqual(["@s/a/files/x.woff2", "b/y.woff"]);
    expect(load('import type { X } from "a";\nexport type { Y } from "b";\nimport z from "./z";')).toEqual([]);
  });

  it("no page uses a package installed only as a tool, whose notice would be missing", () => {
    const { devDependencies } = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as { devDependencies: Record<string, string> };
    const tools = Object.keys(devDependencies).filter((d) => !SHIPPED_TOOLS.includes(d));
    const src = path.join(ROOT, "src");
    const loads = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.(tsx?|css)$/.test(f) && !/\.test\.tsx?$/.test(f))
      .flatMap((f) => packagesLoaded(readFileSync(path.join(src, f), "utf8")).map((from) => ({ f, from })));
    for (const known of ["lottie-web/build/player/lottie_light", "posthog-js", "tailwindcss", "@fontsource/dm-mono/files/dm-mono-latin-400-normal.woff2"]) expect(loads.map((l) => l.from)).toContain(known);
    expect(loads.filter(({ from }) => tools.some((t) => from === t || from.startsWith(`${t}/`)))).toEqual([]);
  });

  it("the About page links them", () => {
    expect(`public${copy.about.code.link.href}`).toBe(NOTICES_FILE);
  });
});
