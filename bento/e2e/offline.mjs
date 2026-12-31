// Loaded with `node --import` into the browser journey's build and server
// (journey.ts): refuses every network connection that isn't to this
// computer, and says so on stderr, which fails the journey. Every way Node
// connects (fetch and undici, http, https, net, tls, and Next's rewrite
// proxy on top of http) goes through net.Socket's connect. offline.test.ts
// checks each of them.
import net from "node:net";

const LOCAL = new Set(["127.0.0.1", "::1", "localhost"]);
const connect = net.Socket.prototype.connect;

net.Socket.prototype.connect = function (...args) {
  // net.connect passes its arguments already gathered into one array.
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  const options = first !== null && typeof first === "object" ? first : { port: first, host: typeof args[1] === "string" ? args[1] : undefined };
  // A local socket names only a path. Node's http and https always pass a
  // `path` key (null, or the request's path) beside the host, so a `path`
  // alone isn't one: that let every http and https request through.
  const socketOnly = typeof options.path === "string" && options.path !== "" && options.host == null && options.port == null;
  if (!socketOnly) {
    const host = String(options.host ?? "localhost").replace(/^\[|\]$/g, "");
    if (!LOCAL.has(host)) {
      process.stderr.write(`journey: blocked a connection to ${host}:${options.port}\n`);
      const error = new Error(`journey: no network beyond this computer (${host})`);
      error.code = "ECONNREFUSED";
      process.nextTick(() => this.destroy(error));
      return this;
    }
  }
  return connect.apply(this, args);
};
