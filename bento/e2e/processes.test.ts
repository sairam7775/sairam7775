/** The journey's stop helpers (processes.ts), against real child processes
 *  that won't stop when asked: each must be ended, or reported, within its
 *  bound, and leave nothing running. */
import type { ChildProcess } from "node:child_process";
import { createServer, type Server } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { hasExited, lastLines, spawnGroup, stopGroup, waitForPortClosed, withTimeout } from "./processes";

const started: ChildProcess[] = [];
const printed = new WeakMap<ChildProcess, () => string>();
afterEach(() => {
  for (const child of started.splice(0)) {
    try {
      process.kill(-child.pid!, "SIGKILL");
    } catch {
      // Already gone.
    }
  }
});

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
    const child = await stub(`
      const { spawn } = require("node:child_process");
      const kid = spawn(process.execPath, ["-e", "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000); console.log('up')"], { stdio: ["ignore", "pipe", "ignore"] });
      await new Promise((r) => kid.stdout.once("data", r));
      kid.stdout.destroy();
      process.on("SIGTERM", () => process.exit(143));
      setInterval(() => {}, 1000);
      console.log("kid " + kid.pid);
    `);
    const kid = Number(printed.get(child)!().match(/kid (\d+)/)![1]);
    expect(alive(kid)).toBe(true);
    const stopped = await stopGroup(child, "the parent stub", { graceMs: 2_000, killMs: 2_000 });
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
