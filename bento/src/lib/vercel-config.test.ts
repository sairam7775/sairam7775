import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Vercel runs vercel.json's ignoreCommand before each build: exit 0 skips the
// build, exit 1 builds, and anything else fails the deployment.
const root = path.resolve(__dirname, "../..");
const { ignoreCommand } = JSON.parse(readFileSync(path.join(root, "vercel.json"), "utf8")) as { ignoreCommand: string };
const run = (previous?: string) =>
  spawnSync("sh", ["-c", ignoreCommand], {
    cwd: root,
    env: { ...process.env, VERCEL_GIT_PREVIOUS_SHA: previous ?? "" },
  }).status;

describe("vercel.json's skip check", () => {
  it("builds when there's no previous deployment", () => {
    expect(run()).toBe(1);
  });

  it("builds, rather than failing, when the last deployed commit is gone (a rewritten branch)", () => {
    expect(run("0000000000000000000000000000000000000001")).toBe(1);
  });

  it("skips when nothing changed since the last deployed commit", () => {
    expect(run("HEAD")).toBe(0);
  });
});
