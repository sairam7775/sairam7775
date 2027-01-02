/** The journey's stop helpers (processes.ts), against real child processes
 *  that won't stop when asked: each must be ended, or reported, within its
 *  bound, and leave nothing running. */
import type { ChildProcess } from "node:child_process";
import { createServer, type Server } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { hasExited, lastLines, runToEnd, spawnGroup, startDeadline, stopGroup, waitForPortClosed, withTimeout } from "./processes";

const started: ChildProcess[] = [];
// Grandchildren, killed by pid too: if spawnGroup ever stopped making a
// group, killing the group alone would leave them running.
const grandchildren: number[] = [];
const printed = new WeakMap<ChildProcess, () => string>();
afterEach(() => {
  const kill = (pid: number) => {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // Already gone.
    }
  };
  for (const child of started.splice(0)) {
    // Never child.kill() on one that never started: its handle may still
    // be there with pid 0, and that signals this whole process group.
    if (child.pid === undefined) continue;
    kill(-child.pid);
    child.kill("SIGKILL");
  }
  for (const pid of grandchildren.splice(0)) kill(pid);
});

/** A stub whose own child ignores SIGTERM, in the stub's group; `leader`
 *  is the stub's own reaction to SIGTERM. Returns the stub and the pid of
 *  its child once both are ready. */
async function parentOf(leader: string): Promise<{ child: ChildProcess; kid: number }> {
  const child = await stub(`
    const { spawn } = require("node:child_process");
    const kid = spawn(process.execPath, ["-e", "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000); console.log('up')"], { stdio: ["ignore", "pipe", "ignore"] });
    await new Promise((r) => kid.stdout.once("data", r));
    kid.stdout.destroy();
    ${leader}
    setInterval(() => {}, 1000);
    console.log("kid " + kid.pid);
  `);
  const kid = Number(printed.get(child)!().match(/kid (\d+)/)![1]);
  grandchildren.push(kid);
  return { child, kid };
}

/** A Node child running `code` (an async function body), as its own
 *  process group; resolves once the body has finished, so its SIGTERM
 *  handling (if any) is in place. */
async function stub(code: string): Promise<ChildProcess> {
  const child = spawnGroup(process.execPath, ["-e", `(async () => { ${code}; process.stdout.write("ready\\n"); })()`], { stdio: ["ignore", "pipe", "inherit"] });
  started.push(child);
  let out = "";
  printed.set(child, () => out);
  await new Promise<void>((resolve, reject) => {
    child.stdout!.on("data", (b: Buffer) => {
      out += b.toString("utf8");
      if (out.includes("ready")) resolve();
    });
    child.once("exit", () => reject(new Error(`the stub exited early: ${out}`)));
  });
  return child;
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function freePort(): Promise<number> {
  const s = createServer();
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  const { port } = s.address() as { port: number };
  await new Promise<void>((r) => s.close(() => r()));
  return port;
}

describe("stopGroup", () => {
  it("stops a process that exits on SIGTERM, without forcing it", async () => {
    const child = await stub("process.on('SIGTERM', () => process.exit(143)); setInterval(() => {}, 1000)");
    const stopped = await stopGroup(child, "the polite stub", { graceMs: 5_000, killMs: 2_000 });
    expect(stopped.forced).toBe(false);
    expect(hasExited(child)).toBe(true);
  });

  it("kills a process that ignores SIGTERM once the grace period is over, and says so", async () => {
    const child = await stub("process.on('SIGTERM', () => {}); setInterval(() => {}, 1000)");
    const t = Date.now();
    const stopped = await stopGroup(child, "the stubborn stub", { graceMs: 300, killMs: 2_000 });
    expect(Date.now() - t).toBeLessThan(2_300);
    expect(stopped.forced).toBe(true);
    expect(child.signalCode).toBe("SIGKILL");
    expect(alive(child.pid!)).toBe(false);
  });

  it("ends a server held open by a connection that never sends a request (what held `next start`)", async () => {
    const port = await freePort();
    // Like `next start` on SIGTERM: close the HTTP server, then exit once
    // it has closed. A connected client that has sent nothing keeps
    // server.close() waiting for ever.
    const child = await stub(`
      const http = require("node:http"), net = require("node:net");
      const server = http.createServer((q, r) => r.end("ok"));
      process.on("SIGTERM", () => server.close(() => process.exit(143)));
      setInterval(() => {}, 1000);
      await new Promise((r) => server.listen(${port}, "127.0.0.1", r));
      const client = net.connect(${port}, "127.0.0.1");
      await new Promise((r) => client.on("connect", r));
      await new Promise((r) => setTimeout(r, 100));
    `);
    const stopped = await stopGroup(child, "the held server", { graceMs: 500, killMs: 2_000 });
    expect(stopped.forced).toBe(true);
    await waitForPortClosed(port, "the held server", 2_000);
  });

  it("kills what the process started too, even when the process itself exits", async () => {
    // The leader exits on SIGTERM; its own child, in the same group,
    // ignores it and would be left running.
    const { child, kid } = await parentOf(`process.on("SIGTERM", () => process.exit(143));`);
    expect(alive(kid)).toBe(true);
    const stopped = await stopGroup(child, "the parent stub", { graceMs: 2_000, killMs: 2_000 });
    expect(stopped.forced).toBe(true);
    expect(alive(kid)).toBe(false);
  });

  it("ends what is left of a group whose leader had already exited on its own", async () => {
    // As `next build` can: it exits, a worker of its group stays.
    const { child, kid } = await parentOf(`setTimeout(() => process.exit(0), 300);`);
    await new Promise((r) => child.once("exit", r));
    expect(alive(kid)).toBe(true);
    const stopped = await stopGroup(child, "the finished parent", { graceMs: 500, killMs: 2_000 });
    expect(stopped.forced).toBe(true);
    expect(alive(kid)).toBe(false);
  });

  it("fails with a message naming the process when it still won't die", async () => {
    const child = await stub("process.on('SIGTERM', () => {}); setInterval(() => {}, 1000)");
    // No signal reaches it: it stays running, as an unkillable process would.
    const t = Date.now();
    await expect(stopGroup(child, "the unkillable stub", { graceMs: 200, killMs: 300, kill: () => {} }))
      .rejects.toThrow(/the unkillable stub \(pid \d+\) was still running 0\.5 s after SIGTERM and then SIGKILL/);
    expect(Date.now() - t).toBeLessThan(1_500);
  });

  it("counts a process ended by a signal as exited (its exit code stays null)", async () => {
    const child = spawnGroup(process.execPath, ["-e", "process.kill(process.pid, 'SIGKILL')"], { stdio: "ignore" });
    started.push(child);
    await new Promise((r) => child.once("exit", r));
    expect(child.exitCode).toBeNull();
    expect(hasExited(child)).toBe(true);
    await expect(stopGroup(child, "the dead stub", { graceMs: 200, killMs: 200 })).resolves.toEqual({ ms: 0, forced: false });
  });

  it("returns at once for a process that has already exited", async () => {
    const child = spawnGroup(process.execPath, ["-e", ""], { stdio: "ignore" });
    started.push(child);
    await new Promise((r) => child.once("exit", r));
    const stopped = await stopGroup(child, "the finished stub");
    expect(stopped).toEqual({ ms: 0, forced: false });
  });
});

describe("runToEnd", () => {
  it("gives the exit code", async () => {
    const child = spawnGroup(process.execPath, ["-e", "process.exit(3)"], { stdio: "ignore" });
    started.push(child);
    await expect(runToEnd(child, "the stub")).resolves.toBe(3);
  });

  it("fails, naming what it ran, when the command can't be started", async () => {
    const child = spawnGroup("/nonexistent/next", ["build"], { stdio: "ignore" });
    started.push(child);
    await expect(runToEnd(child, "next build")).rejects.toThrow(/^next build could not be started: .*ENOENT/);
  });
});

describe("runToEnd, late", () => {
  it("fails at once for a command whose start already failed", async () => {
    const child = spawnGroup("/nonexistent/next", ["build"], { stdio: "ignore" });
    started.push(child);
    await new Promise((r) => child.once("error", r));
    const t = Date.now();
    await expect(runToEnd(child, "next build")).rejects.toThrow(/^next build could not be started/);
    expect(Date.now() - t).toBeLessThan(500);
  });
});

describe("startDeadline", () => {
  it("marks the run failed before its last words, and exits 1 once they are out", async () => {
    const exits: number[] = [];
    let marked = false;
    let finishWords!: () => void;
    const words = new Promise<void>((r) => (finishWords = r));
    const deadline = startDeadline(20, () => words, { exit: (code) => exits.push(code), markFailed: () => (marked = true) });
    await new Promise((r) => setTimeout(r, 60));
    // Still saying what it was doing (a screenshot can take seconds): a
    // run that passes now must see it fired, and the outcome is already 1.
    expect(deadline.fired).toBe(true);
    expect(marked).toBe(true);
    expect(exits).toEqual([]);
    finishWords();
    await new Promise((r) => setTimeout(r, 10));
    expect(exits).toEqual([1]);
  });

  it("never lets a run that finishes after it fired end in success", async () => {
    const exits: number[] = [];
    const said: string[] = [];
    let finishWords!: () => void;
    const words = new Promise<void>((r) => (finishWords = r));
    const deadline = startDeadline(10, () => words, { exit: (code) => exits.push(code), markFailed: () => {}, write: (line, done) => { said.push(line); done(); } });
    await new Promise((r) => setTimeout(r, 40));
    deadline.passed("journey passed");
    expect(said).toEqual([]);
    expect(exits).toEqual([]);
    finishWords();
    await new Promise((r) => setTimeout(r, 10));
    expect(exits).toEqual([1]);
  });

  it("ends a run that passes in time with its line and exit 0", () => {
    const exits: number[] = [];
    const said: string[] = [];
    const deadline = startDeadline(10_000, () => {}, { exit: (code) => exits.push(code), markFailed: () => {}, write: (line, done) => { said.push(line); done(); } });
    deadline.passed("journey passed");
    expect(said).toEqual(["journey passed\n"]);
    expect(exits).toEqual([0]);
  });

  it("exits 1 even when its last words fail", async () => {
    const exits: number[] = [];
    startDeadline(10, () => Promise.reject(new Error("no browser")), { exit: (code) => exits.push(code), markFailed: () => {} });
    await new Promise((r) => setTimeout(r, 50));
    expect(exits).toEqual([1]);
  });

  it("does nothing once cleared", async () => {
    const exits: number[] = [];
    const deadline = startDeadline(10, () => {}, { exit: (code) => exits.push(code), markFailed: () => {} });
    deadline.clear();
    await new Promise((r) => setTimeout(r, 50));
    expect(deadline.fired).toBe(false);
    expect(exits).toEqual([]);
  });
});

describe("waitForPortClosed", () => {
  let server: Server | null = null;
  afterEach(async () => {
    await new Promise<void>((r) => (server ? server.close(() => r()) : r()));
    server = null;
  });

  it("resolves once nothing listens", async () => {
    await waitForPortClosed(await freePort(), "nothing", 1_000);
  });

  it("fails within its bound, naming the port, while something still listens", async () => {
    server = createServer((s) => s.destroy());
    await new Promise<void>((r) => server!.listen(0, "127.0.0.1", r));
    const { port } = server.address() as { port: number };
    const t = Date.now();
    await expect(waitForPortClosed(port, "the old app", 400)).rejects.toThrow(`port ${port} still took connections 0.4 s after the old app stopped`);
    expect(Date.now() - t).toBeLessThan(1_500);
  });
});

describe("withTimeout", () => {
  it("passes a settled promise through", async () => {
    await expect(withTimeout(Promise.resolve(7), 100, "seven")).resolves.toBe(7);
  });

  it("rejects, naming what it waited for, when the promise never settles", async () => {
    await expect(withTimeout(new Promise(() => {}), 50, "closing the browser")).rejects.toThrow("closing the browser: no answer within 0.05 s");
  });
});

describe("lastLines", () => {
  it("keeps the last lines of a log written in chunks", () => {
    expect(lastLines(["a\nb", "\nc\n", "d\n"], 2)).toEqual(["c", "d"]);
  });
});
