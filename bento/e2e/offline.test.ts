/** The journey loads offline.mjs into the build and the server so nothing
 *  they do can reach beyond this computer. Every check here runs in a child
 *  Node with the guard loaded and never contacts anything outside: an
 *  "outside" host name is answered by a custom lookup with this computer's
 *  own address, so a request the guard misses reaches a local listener
 *  (and the test fails) instead of the internet. */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const guard = pathToFileURL(path.join(__dirname, "offline.mjs")).href;
const dir = mkdtempSync(path.join(tmpdir(), "journey-offline-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** Runs `body` (an async function body with node: modules in scope and a
 *  local HTTP listener on `port`, `sock` for its Unix socket) under the
 *  guard; returns what it printed and what the guard reported. */
function underGuard(body: string) {
  const file = path.join(dir, `case-${Math.random().toString(36).slice(2)}.mjs`);
  writeFileSync(file, `
    import http from "node:http"; import https from "node:https"; import net from "node:net"; import tls from "node:tls";
    import path from "node:path";
    // Any host name resolves here, to this computer: nothing can leave.
    const lookup = (host, opts, cb) => (typeof opts === "function" ? opts : cb)(null, ...(opts && opts.all ? [[{ address: "127.0.0.1", family: 4 }]] : ["127.0.0.1", 4]));
    const outcome = (start) => new Promise((resolve) => {
      const t = setTimeout(() => resolve("hung"), 3000);
      start((v) => { clearTimeout(t); resolve(v); });
    });
    const server = http.createServer((q, r) => r.end("reached"));
    const sock = path.join(${JSON.stringify(dir)}, "s-" + process.pid + ".sock");
    const pipe = http.createServer((q, r) => r.end("reached"));
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    await new Promise((r) => pipe.listen(sock, r));
    const port = server.address().port;
    try {
      const result = await (async () => { ${body} })();
      process.stdout.write(JSON.stringify(result));
    } finally {
      server.close(); pipe.close();
    }
  `);
  const run = spawnSync(process.execPath, ["--import", guard, file], { encoding: "utf8", timeout: 15_000 });
  return { result: run.stdout ? JSON.parse(run.stdout) : null, reported: run.stderr.split("\n").filter((l) => l.startsWith("journey: blocked")), stderr: run.stderr };
}

const viaHttp = (mod: "http" | "https", call: "get" | "request") => `
  return outcome((done) => {
    const req = ${mod}.${call}({ host: "outside.example", port, path: "/collect", method: "GET", lookup, rejectUnauthorized: false }, (res) => { res.resume(); done("reached " + res.statusCode); });
    req.on("error", (e) => done(e.code ?? e.message));
    ${call === "request" ? "req.end();" : ""}
  });`;

describe("the journey's offline guard", () => {
  it.each([
    ["http.get", viaHttp("http", "get")],
    ["http.request", viaHttp("http", "request")],
    ["https.get", viaHttp("https", "get")],
    ["https.request", viaHttp("https", "request")],
    ["net.connect", `return outcome((done) => { const s = net.connect({ host: "outside.example", port, lookup }); s.on("connect", () => { s.destroy(); done("reached"); }); s.on("error", (e) => done(e.code)); });`],
    ["tls.connect", `return outcome((done) => { const s = tls.connect({ host: "outside.example", port, lookup, rejectUnauthorized: false }); s.on("secureConnect", () => { s.destroy(); done("reached"); }); s.on("error", (e) => done(e.code)); });`],
  ])("refuses and reports %s to a host beyond this computer", (_name, body) => {
    const { result, reported } = underGuard(body);
    expect(result).toBe("ECONNREFUSED");
    expect(reported).toEqual([expect.stringContaining("outside.example")]);
  });

  it("refuses and reports fetch to an outside address (no name to look up)", () => {
    // 192.0.2.1 is reserved for documentation: nothing answers there, and the
    // guard refuses it before a packet is sent.
    const { result, reported } = underGuard(`return fetch("http://192.0.2.1:8080/collect").then(() => "reached", (e) => e.cause?.code ?? e.message);`);
    expect(result).toBe("ECONNREFUSED");
    expect(reported).toEqual([expect.stringContaining("192.0.2.1")]);
  });

  it("still lets the journey reach this computer: 127.0.0.1, localhost, ::1-free names and a Unix socket", () => {
    const { result, reported } = underGuard(`
      const get = (opts) => outcome((done) => http.get(opts, (res) => { res.resume(); done(res.statusCode); }).on("error", (e) => done(e.code)));
      return {
        ip: await get({ host: "127.0.0.1", port, path: "/x" }),
        name: await get({ host: "localhost", port, path: "/x", family: 4 }),
        socket: await get({ socketPath: sock, path: "/x" }),
        fetch: await fetch("http://127.0.0.1:" + port + "/x").then((r) => r.status, (e) => e.cause?.code),
        net: await outcome((done) => { const s = net.connect({ path: sock }); s.on("connect", () => { s.destroy(); done("ok"); }); s.on("error", (e) => done(e.code)); }),
      };`);
    expect(result).toEqual({ ip: 200, name: 200, socket: 200, fetch: 200, net: "ok" });
    expect(reported).toEqual([]);
  });
});
