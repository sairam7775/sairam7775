import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// Vercel runs vercel.json's ignoreCommand in bento/ before each build: exit 0
// skips the build, exit 1 builds, and anything else fails the deployment.
const { ignoreCommand } = JSON.parse(
  readFileSync(path.resolve(__dirname, "../../vercel.json"), "utf8"),
) as { ignoreCommand: string };

// A throwaway repository shaped like this one: the app in bento/, docs beside it.
const repo = mkdtempSync(path.join(tmpdir(), "vercel-skip-"));
const app = path.join(repo, "bento");
const git = (...args: string[]) =>
  execFileSync("git", ["-c", "user.email=t@example.invalid", "-c", "user.name=t", ...args], { cwd: repo }).toString().trim();
const commit = (file: string, text: string) => {
  mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
  writeFileSync(path.join(repo, file), text);
  git("add", "-A");
  git("commit", "-q", "-m", file);
  return git("rev-parse", "HEAD");
};
git("init", "-q");
const first = commit("bento/app.ts", "1");
const docsOnly = commit("docs/note.md", "1");
commit("bento/app.ts", "2");
afterAll(() => rmSync(repo, { recursive: true, force: true }));

const run = (previous: string) =>
  spawnSync("sh", ["-c", ignoreCommand], { cwd: app, env: { ...process.env, VERCEL_GIT_PREVIOUS_SHA: previous } }).status;

describe("vercel.json's skip check", () => {
  it("builds when there's no previous deployment", () => {
    expect(run("")).toBe(1);
  });

  it("builds when the app changed since the last deployed commit", () => {
    expect(run(first)).toBe(1);
    expect(run(docsOnly)).toBe(1);
  });

  it("skips when only files outside the app changed", () => {
    git("checkout", "-q", docsOnly);
    expect(run(first)).toBe(0);
    git("checkout", "-q", "-");
  });

  // Nobody redeploys the same commit by accident: a variable changed.
  it("builds a redeploy of the version that's already live", () => {
    expect(run(git("rev-parse", "HEAD"))).toBe(1);
  });

  it("builds, rather than failing, when the last deployed commit is gone (a rewritten branch)", () => {
    expect(run("0000000000000000000000000000000000000001")).toBe(1);
  });

  it("builds, rather than failing, when the comparison itself fails", () => {
    // A git that finds the commit but whose diff errors, as git does with exit 128.
    const bin = path.join(repo, "fake-bin");
    mkdirSync(bin);
    writeFileSync(path.join(bin, "git"), '#!/bin/sh\n[ "$1" = diff ] && exit 128\nexit 0\n', { mode: 0o755 });
    const status = spawnSync("sh", ["-c", ignoreCommand], {
      cwd: app,
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, VERCEL_GIT_PREVIOUS_SHA: first },
    }).status;
    expect(status).toBe(1);
  });
});
