/**
 * Starting and stopping the journey's processes so that nothing can wait
 * for ever or be left running (journey.ts, processes.test.ts).
 *
 * Why: `next start` answers SIGTERM by closing its HTTP server and exits
 * only once every connection has closed. Node never counts a connection
 * that has sent no complete request as idle, and closing the server turns
 * off the timer that would otherwise time such a connection out, so one
 * connection a browser opened and hasn't used keeps the old server running
 * for as long as the browser holds it (seen with the journey's own build:
 * still running 30 s after SIGTERM, gone within 10 ms of the client letting
 * go). A busy connection also keeps it until 5 s after its last answer.
 * Waiting for it without a limit hung the journey until CI's job limit.
 */
import { spawn, type ChildProcess, type SpawnOptions } from "node:child_process";
import { connect } from "node:net";

/** Every process group started here and not yet stopped. */
const running = new Set<ChildProcess>();

// -0 would be this process's own group: only ever signal a real pid.
function signalGroup(pid: number, signal: NodeJS.Signals, kill: Kill) {
  if (!(pid > 0)) return;
  try {
    kill(-pid, signal);
  } catch {
    // The group is already empty.
  }
}

type Kill = (pid: number, signal: NodeJS.Signals | 0) => void;
const realKill: Kill = (pid, signal) => process.kill(pid, signal);

// However the journey ends (a failure, the deadline, a signal), what it
// started goes with it. An "exit" listener may only do synchronous work,
// which process.kill is.
process.on("exit", () => {
  for (const child of running) if (child.pid !== undefined) signalGroup(child.pid, "SIGKILL", realKill);
});

/** Starts `command` as the leader of its own process group, so a stop
 *  reaches everything it starts as well. */
export function spawnGroup(command: string, args: string[], options: SpawnOptions): ChildProcess {
  const child = spawn(command, args, { ...options, detached: true });
  running.add(child);
  return child;
}

/** Waits for `child` to end and gives its exit code (null if a signal
 *  ended it). Throws, naming `name`, if it could not be started at all
 *  (then it emits "error" and never "exit"). */
export function runToEnd(child: ChildProcess, name: string): Promise<number | null> {
  return new Promise((resolve, reject) => {
    // Its start already failed (no pid, an exit code set): the "error" has
    // been and gone.
    if (child.pid === undefined && hasExited(child)) return reject(new Error(`${name} could not be started (exit code ${child.exitCode})`));
    child.once("error", (e) => reject(new Error(`${name} could not be started: ${e.message}`)));
    if (child.pid !== undefined && hasExited(child)) resolve(child.exitCode);
    else child.once("exit", (code) => resolve(code));
  });
}

/** Exited in any way: with a code, or ended by a signal (exitCode stays
 *  null then). */
export function hasExited(child: ChildProcess): boolean {
  return child.exitCode !== null || child.signalCode !== null;
}

function waitForExit(child: ChildProcess, ms: number): Promise<boolean> {
  if (hasExited(child)) return Promise.resolve(true);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      child.off("exit", done);
      resolve(false);
    }, ms);
    function done() {
      clearTimeout(timer);
      resolve(true);
    }
    child.once("exit", done);
  });
}

function groupAlive(pid: number, kill: Kill): boolean {
  if (!(pid > 0)) return false;
  try {
    kill(-pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
}

export type Stopped = {
  /** How long the stop took. */
  ms: number;
  /** SIGKILL was needed: the process ignored SIGTERM for the grace period,
   *  or left something of its own running. */
  forced: boolean;
};

/** Stops a group started by spawnGroup: SIGTERM to the whole group, up to
 *  `graceMs` for the leader to exit, then SIGKILL to the group and up to
 *  `killMs` more. Whatever of the group outlives its leader is killed too.
 *  Throws, naming the process, if the leader still hasn't exited. */
export async function stopGroup(
  child: ChildProcess,
  name: string,
  { graceMs = 10_000, killMs = 5_000, kill = realKill }: { graceMs?: number; killMs?: number; kill?: Kill } = {},
): Promise<Stopped> {
  const pid = child.pid;
  if (pid === undefined || (hasExited(child) && !groupAlive(pid, kill))) {
    running.delete(child);
    return { ms: 0, forced: false };
  }
  const started = Date.now();
  let forced = false;
  signalGroup(pid, "SIGTERM", kill);
  if (!(await waitForExit(child, graceMs))) {
    forced = true;
    signalGroup(pid, "SIGKILL", kill);
    if (!(await waitForExit(child, killMs))) {
      throw new Error(`${name} (pid ${pid}) was still running ${(graceMs + killMs) / 1000} s after SIGTERM and then SIGKILL`);
    }
  }
  // The leader is gone; anything it started that is still in its group
  // would be left running.
  if (groupAlive(pid, kill)) {
    forced = true;
    signalGroup(pid, "SIGKILL", kill);
    const until = Date.now() + killMs;
    while (groupAlive(pid, kill)) {
      if (Date.now() > until) throw new Error(`what ${name} (pid ${pid}) started was still running ${killMs / 1000} s after SIGKILL`);
      await new Promise((r) => setTimeout(r, 20));
    }
  }
  running.delete(child);
  return { ms: Date.now() - started, forced };
}

/** SIGKILL to every group still running, at once (the deadline's way out). */
export function killAllNow() {
  for (const child of running) if (child.pid !== undefined) signalGroup(child.pid, "SIGKILL", realKill);
}

/** Resolves once nothing takes connections on `port`; throws after `ms`,
 *  naming the port and what was stopped. */
export async function waitForPortClosed(port: number, stopped: string, ms = 10_000, host = "127.0.0.1"): Promise<void> {
  const until = Date.now() + ms;
  for (;;) {
    const open = await new Promise<boolean>((resolve) => {
      const socket = connect(port, host);
      // Each try bounded too: a connect that gets no answer at all counts
      // as closed (nothing there to answer it).
      socket.setTimeout(1_000, () => {
        socket.destroy();
        resolve(false);
      });
      socket.once("connect", () => {
        socket.destroy();
        resolve(true);
      });
      socket.once("error", () => resolve(false));
    });
    if (!open) return;
    if (Date.now() >= until) throw new Error(`port ${port} still took connections ${ms / 1000} s after ${stopped} stopped`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

/** The run's overall limit. Once it fires the outcome is failure from the
 *  first moment (`markFailed`, the process's exit code by default), before
 *  its last words (`giveUp`, which may take seconds for a screenshot), so a
 *  run that finishes meanwhile can't end in success: `passed` then does
 *  nothing. Then it exits 1, whether or not `giveUp` worked. */
export function startDeadline(
  ms: number,
  giveUp: () => Promise<void> | void,
  {
    exit = (code: number) => process.exit(code),
    markFailed = () => { process.exitCode = 1; },
    write = (line: string, done: () => void) => { process.stdout.write(line, done); },
  }: { exit?: (code: number) => void; markFailed?: () => void; write?: (line: string, done: () => void) => void } = {},
) {
  let fired = false;
  const timer = setTimeout(async () => {
    fired = true;
    markFailed();
    try {
      await giveUp();
    } catch {
      // Its last words are best effort; the failure stands.
    }
    exit(1);
  }, ms);
  return {
    get fired() {
      return fired;
    },
    clear: () => clearTimeout(timer),
    /** The run passed: says `line` and exits 0, unless the deadline has
     *  already fired, which ends it with 1. Exits now rather than when
     *  every handle lets go: a Chrome that didn't close would keep the
     *  process alive, and the exit is what kills it. */
    passed(line: string) {
      if (fired) return;
      clearTimeout(timer);
      write(`${line}\n`, () => exit(0));
    },
  };
}

/** `promise`, or a rejection naming `what` after `ms`. */
export function withTimeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${what}: no answer within ${ms / 1000} s`)), ms);
  });
  return Promise.race([promise, expired]).finally(() => clearTimeout(timer));
}

/** The last `n` lines of a log kept as the chunks a process wrote. */
export function lastLines(log: string[], n: number): string[] {
  return log.join("").split("\n").filter((l) => l.trim()).slice(-n);
}
