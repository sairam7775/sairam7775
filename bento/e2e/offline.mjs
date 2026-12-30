// Loaded with `node --import` into the browser journey's build and server
// (journey.ts): refuses every network connection that isn't to this
// computer, and says so on stderr, which fails the journey. Every way Node
// connects (fetch, http, https, tls) goes through net.Socket's connect.
import net from "node:net";

const LOCAL = new Set(["127.0.0.1", "::1", "localhost"]);
const connect = net.Socket.prototype.connect;

net.Socket.prototype.connect = function (...args) {
  // net.connect passes its arguments already gathered into one array.
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  const options = first !== null && typeof first === "object" ? first : { port: first, host: typeof args[1] === "string" ? args[1] : undefined };
  if (options.path === undefined) {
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
