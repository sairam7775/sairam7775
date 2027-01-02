/**
 * One traveller's journey through the production build, in a real browser.
 *
 *   npm run journey
 *
 * Builds the app for production, starts the fake Supabase (fake-supabase.ts,
 * with fixture.ts), then `next start`, then the installed Google Chrome
 * through playwright-core (CHROME_PATH picks another). It checks that the
 * home page draws signed out, that a trip's address sends a signed-out
 * visitor to the sign-in page, that sign-up asks "I'm 18 or older" (empty,
 * required) and no date of birth, that signing in there meets the one-time
 * age question (a deep link too), answered by keyboard, then lands on the
 * trip's plan, that the tour there waits until the analytics question is
 * answered (on a phone, where the two met), that Bento Man is labelled as
 * AI before the first message, that
 * its Bookings page lists the booking, that "Read it" says what it
 * sends and that the page leads back to planning the days; the plan and
 * the Bookings page are also loaded whole, so their
 * hydration is checked. On the way it checks what only a browser shows:
 * the tour's buttons stay on screen when a phone turns, a mouse drop can
 * move a stop to last place, "Add a place" offers nothing old while it
 * reads the day again, a finished reply is announced once each time,
 * choosing your own stop in "Add a place" keeps keyboard focus, a long
 * message leaves the chat room on a phone held sideways, the chat box and
 * Add a place's search stay above a phone's keyboard (played by shrinking
 * visualViewport, as phones report one), a booking's dates aren't cut
 * short in a narrow window, and a button held down tints and sinks. On a
 * second trip it accepts a first route: the chat asks for dates (saved in
 * the dates panel), then once about bookings ("Add a booking", saved, and
 * back to planning beside the confirmation, Bookings still calm), then the
 * places' starters, the first filling the box (nothing is sent), the plan's
 * card deferring to the chat throughout, asked once across a reload; focus
 * moves to a new step only when the pressed button took it away. On a third
 * trip, phone-sized: saved dates bring the sheet back, focused on the step
 * (not the box), and Bookings' way back is on screen and uncovered on
 * arrival and after saving. Accept moves a lost focus to the chat's next
 * step (not said twice), and Reject, on a fourth trip, to the card's
 * answer. The first route arrives as a made-up reply, whose status says a
 * proposal waits until Accept and nothing after it or after a reload; the
 * line under a rejected card isn't said again when a send after it is cut
 * off before a word and the card comes back (watched for a while). At
 * phone sizes nothing to press rests under the Ask Bento Man dock, on
 * arrival or scrolled to the end; and on a touch-only phone the chat box
 * lets go of the focus after Send, so the keyboard goes down.
 * On a 382 px touch screen every field (Edit trip, the chat, Add a
 * booking) is 16 px and the date and time fields keep no browser look and
 * stay inside their form; Add a booking's empty date and time fields each
 * have a name and a hint that Chrome hides and the iPhone's rules show over
 * the field (copied out of the built stylesheet), gone once it is filled.
 *
 * It then loads Settings, the legal pages, the guides, the print page, a
 * shared trip and the dark theme, and, in a second browser that says Allow,
 * starts analytics (its requests to /ingest stopped in the browser).
 *
 * Last, it serves the same build again three times with the emergency
 * switches set at start (lib/maintenance): the banner alone (shown on every
 * page, closed for the rest of the visit), BENTO_MAINTENANCE=readonly (the
 * home page, a guide and the trip load with the strip; a chat turn and a
 * blank trip are refused with the message and keep what was typed; Delete
 * account says how to ask) and =down (the home page and guides load; the
 * trip answers 503 with the maintenance page, its note and time back, and
 * /api/chat with 503 JSON; sign-in shows the notice).
 * JOURNEY_MAINTENANCE_SHOTS=<folder> keeps screenshots of the three.
 *
 * JOURNEY_CSP=report-only or enforce builds and serves with the stricter
 * script policy (BENTO_CSP_STRICT, lib/security/csp.ts) in that mode; unset,
 * today's policy only, as live. Each mode checks the headers it serves and
 * that every script on a page carries that request's nonce.
 *
 * JOURNEY_SERVE=1 builds and serves the same way with no browser, for a
 * check by hand (a real phone through USB port forwarding), until Ctrl+C.
 *
 * It fails on an error in the browser console (hydration errors included),
 * a content-policy violation, a request from the browser to anywhere but
 * the app, a network connection from the build or the server to anywhere
 * but this computer (offline.mjs), anything but a warning on the server's
 * error output, and a read naming a column the fixture doesn't have.
 *
 * The build and the server get only made-up values, and never read
 * bento/.env* files (checked before each run), so no real key reaches
 * them: Bento Man is never called. Runs on every pull request, unset and
 * with JOURNEY_CSP=enforce side by side (the journey job in .github/workflows/bento-checks.yml, which the required
 * "bento" check waits for). On a failure it saves a screenshot
 * and the server's log in .journey/ (JOURNEY_SCREENSHOTS=1 keeps one per
 * step too).
 *
 * Nothing in it waits without a limit (processes.ts): the build and each
 * `next start` run in their own process group; a stop sends SIGTERM, kills
 * the group 10 s later if the server is still up (a connection the browser
 * holds can keep `next start` from exiting for ever; the run prints a note
 * when that happens), and waits for the port to close; Node's own requests
 * give up after a step's 20 s, and closing Chrome after 15 s. The whole
 * run has JOURNEY_DEADLINE_MS (6 minutes, inside CI's 10-minute job
 * limit): past it, it says what it was doing, prints the server's last 40
 * lines, saves its log and a screenshot, and fails (JOURNEY_SERVE only
 * while it builds and starts; e2e/serve-check.sh checks it serves on). However it ends
 * (passed, failed, the deadline, Ctrl+C or SIGTERM), no server, build or
 * Chrome is left running.
 */
import { spawnSync, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, type Browser, type BrowserContext, type Locator, type Page } from "playwright-core";
import { copy } from "../src/copy";
import { THEME_COOKIE } from "../src/lib/theme";
import { parseCspMode } from "../src/lib/security/csp";
import { startFakeSupabase, type FakeData, type FakeSupabase } from "./fake-supabase";
import { hasExited, killAllNow, lastLines, runToEnd, spawnGroup, startDeadline, stopGroup, waitForPortClosed, withTimeout } from "./processes";
import { parseProposal, proposalForClient } from "../src/lib/bento-man/diff";
import { FIRST_ROUTE_TITLE, FIRST_ROUTE_TRIP_ID, PHONE_ROUTE_TRIP_ID, REJECT_ROUTE_TITLE, REJECT_ROUTE_TRIP_ID, SHARE_TOKEN, firstRouteDates, TRAVELLER, TRIP_ID, TRIP_TITLE, journeyData } from "./fixture";

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, ".journey");
const NEXT = path.join(ROOT, "node_modules/.bin/next");
const SUPABASE_PORT = Number(process.env.JOURNEY_SUPABASE_PORT ?? 54329);
const APP_PORT = Number(process.env.JOURNEY_APP_PORT ?? 3417);
const APP = `http://127.0.0.1:${APP_PORT}`;
const STEP_MS = 20_000;
// The whole run, build included, well inside CI's 10-minute job limit, so
// a hang fails with what it was doing instead of being cancelled.
const DEADLINE_MS = Number(process.env.JOURNEY_DEADLINE_MS ?? 6 * 60_000);
// What the journey is doing now, for the deadline's message.
let doing = "starting";
const DESKTOP = { width: 1280, height: 900 };
const PIXEL = { width: 411, height: 801 };
// The stricter script policy's mode for this run (off: today's policy only).
const CSP_MODE = parseCspMode(process.env.JOURNEY_CSP);

/** Everything the build and the server are given, all of it made up: no
 *  model or email key, and an analytics key that is never used (the journey
 *  answers No thanks), so nothing can reach those services.
 *  `__NEXT_PROCESSED_ENV` tells Next.js the environment is already loaded,
 *  so it skips .env.local and the other .env files (envFilesIgnored checks
 *  that it still does). */
function appEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  return {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    NODE_ENV: "production",
    NODE_OPTIONS: `--import ${pathToFileURL(path.join(__dirname, "offline.mjs")).href}`,
    NEXT_TELEMETRY_DISABLED: "1",
    __NEXT_PROCESSED_ENV: "true",
    NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${SUPABASE_PORT}`,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "journey-anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "journey-service-role-key",
    // Made for this run, so the Bookings page works as it does live.
    BENTO_BOOKING_REF_KEY: randomBytes(32).toString("base64"),
    // Made up too: with a key the analytics question is asked, as live. The
    // journey answers No thanks, so PostHog is never even downloaded; a
    // request to /ingest (PostHog through the app) is stopped in the
    // browser and fails the journey.
    NEXT_PUBLIC_POSTHOG_KEY: "phc_journey_made_up",
    // ...and the build has no /ingest proxy to PostHog (next.config.ts), so
    // even a served build tapped "Allow" on a real phone sends nothing out.
    BENTO_ANALYTICS_PROXY: "off",
    BENTO_CSP_STRICT: CSP_MODE,
    // The emergency switches are given to `next start` only, never the
    // build: the maintenance runs check they are read at request time.
    ...extra,
  };
}

/** Next.js's own loader, run with appEnv() beside a .env file: it must
 *  leave the file unread (and read it without the flag, or the check
 *  proves nothing). */
function envFilesIgnored() {
  const dir = mkdtempSync(path.join(tmpdir(), "journey-env-"));
  try {
    writeFileSync(path.join(dir, ".env.local"), "JOURNEY_ENV_FILE=read\n");
    const read = (env: NodeJS.ProcessEnv) => spawnSync(process.execPath, ["-e",
      `require(${JSON.stringify(require.resolve("@next/env", { paths: [ROOT] }))}).loadEnvConfig(${JSON.stringify(dir)}, false, { info() {}, error() {} });
       process.stdout.write(process.env.JOURNEY_ENV_FILE ?? "unread")`], { env, encoding: "utf8" }).stdout;
    const plain = appEnv();
    delete plain.__NEXT_PROCESSED_ENV;
    if (read(plain) !== "read") throw new Error("the .env check couldn't read its own file");
    if (read(appEnv()) !== "unread") throw new Error("Next.js read a .env file despite __NEXT_PROCESSED_ENV: the journey can't keep real keys out");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** `next build`, in its own process group (so the deadline and a stop
 *  reach its workers too); `log` gets its output as it comes. */
async function build(log: string[]) {
  const started = Date.now();
  const child = spawnGroup(NEXT, ["build"], { cwd: ROOT, env: appEnv(), stdio: ["ignore", "pipe", "pipe"] });
  let stdout = "";
  let stderr = "";
  child.stdout?.on("data", (b: Buffer) => { stdout += b.toString("utf8"); log.push(b.toString("utf8")); });
  child.stderr?.on("data", (b: Buffer) => { stderr += b.toString("utf8"); log.push(b.toString("utf8")); });
  const closed = new Promise<void>((resolve) => child.once("close", () => resolve()));
  const status = await runToEnd(child, "next build").catch((e: unknown) => {
    throw new Error(`next build failed (${e instanceof Error ? e.message : String(e)})`);
  });
  // Nothing of the build may outlive it, nor hold its output open.
  await stopGroup(child, "next build", { graceMs: 2_000 });
  await withTimeout(closed, 5_000, "reading the rest of the build's output");
  if (status !== 0) {
    process.stdout.write(stdout);
    process.stderr.write(stderr);
    throw new Error(`next build failed (${status ?? child.signalCode})`);
  }
  const blocked = stderr.split("\n").filter((l) => l.startsWith("journey: blocked"));
  if (blocked.length) throw new Error(`the build tried to reach the network:\n  ${blocked.join("\n  ")}`);
  console.log(`built in ${Date.now() - started} ms`);
}

async function waitForApp(server: ChildProcess, ms = 60_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (server.pid === undefined) throw new Error("next start could not be started");
    if (hasExited(server)) throw new Error(`next start exited with ${server.exitCode ?? server.signalCode}`);
    try {
      // Each try bounded, and its body read so the connection is let go.
      const res = await fetch(`${APP}/manifest.webmanifest`, { signal: AbortSignal.timeout(5_000) });
      await res.arrayBuffer();
      if (res.ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`the app didn't answer on ${APP} within ${ms / 1000} s`);
}

type App = { server: ChildProcess; log: string[]; errors: string[] };

function startApp(extra: Record<string, string> = {}): App {
  const log: string[] = [];
  const errors: string[] = [];
  // Its own process group, so stopApp reaches whatever it starts too.
  const server = spawnGroup(NEXT, ["start", "-p", String(APP_PORT), "-H", "127.0.0.1"], { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], env: appEnv(extra) });
  // Not started at all (waitForApp says so): without a listener the
  // "error" would end the journey before its clean-up.
  server.once("error", (e) => errors.push(`next start could not be started: ${e.message}`));
  server.stdout?.on("data", (b: Buffer) => log.push(b.toString("utf8")));
  // Anything the server writes to stderr but a warning ("⚠") is an error a
  // page may have caught and drawn around, or a blocked connection.
  server.stderr?.on("data", (b: Buffer) => {
    const text = b.toString("utf8");
    log.push(text);
    for (const line of text.split("\n")) if (line.trim() && !line.trimStart().startsWith("⚠")) errors.push(line.trim());
  });
  return { server, log, errors };
}

/** Stops `next start` and waits until its port is free, each within a
 *  bound, or throws saying which. On SIGTERM it closes its HTTP server and
 *  exits only once every connection has closed, and a connection a browser
 *  opened but hasn't used (or is still using) can hold it for ever
 *  (processes.ts), so after 10 s it is killed, and the run says so. */
async function stopApp(app: App) {
  const stopped = await stopGroup(app.server, "the app server (next start)", { graceMs: 10_000, killMs: 5_000 });
  if (stopped.forced) note("the app server didn't exit within 10 s of SIGTERM (a connection held it open) and was killed");
  await waitForPortClosed(APP_PORT, "the app server", 10_000);
}

/** A line for something that went wrong but fails nothing: a warning
 *  annotation on GitHub Actions, a note elsewhere. */
function note(text: string) {
  console.log(process.env.GITHUB_ACTIONS === "true" ? `::warning::${text}` : `note: ${text}`);
}

/** fetch from the journey itself, never waiting longer than a step. */
async function appFetch(pathname: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(`${APP}${pathname}`, { ...init, signal: AbortSignal.timeout(STEP_MS) });
  } catch (e) {
    if (e instanceof Error && e.name === "TimeoutError") throw new Error(`${init.method ?? "GET"} ${pathname}: no answer within ${STEP_MS / 1000} s`);
    throw e;
  }
}

type Problems = { console: string[]; offsite: string[]; policy: string[] };

async function step(name: string, page: Page, run: () => Promise<void>) {
  const started = Date.now();
  doing = `step "${name}"`;
  try {
    await run();
    if (process.env.JOURNEY_SCREENSHOTS) {
      mkdirSync(OUT, { recursive: true });
      await page.screenshot({ path: path.join(OUT, `${name.replace(/[^a-z]+/gi, "-")}.png`), fullPage: true });
    }
  } catch (e) {
    mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: path.join(OUT, "failure.png"), fullPage: true }).catch(() => {});
    throw new Error(`${name}: ${e instanceof Error ? e.message : String(e)} (at ${page.url()})`);
  }
  console.log(`ok  ${name} (${Date.now() - started} ms)`);
}

/** Waits until the whole of `target` is inside the viewport. */
async function onScreen(page: Page, target: Locator) {
  const el = await target.elementHandle();
  await page.waitForFunction((e) => {
    const r = (e as Element).getBoundingClientRect();
    return r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= document.documentElement.clientWidth;
  }, el);
}

/** What the Ask Bento Man button covers on a phone, where it rests: every
 *  link, button or field whose centre is on screen must be what a finger
 *  there touches, not the button or the layer it rests in. A layer that is
 *  the screen's own edge (fixed to the bottom, as wide as the screen and
 *  opaque) counts as the end of the screen: what is under it is off screen,
 *  never half seen beside the button. `bottom`: scrolled to the end, the
 *  page's last lines end above that layer too. */
async function askCovers(page: Page, bottom = false): Promise<string[]> {
  return page.evaluate((atEnd) => {
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const ask = [...document.querySelectorAll<HTMLElement>('button[aria-controls="bento-man"]')].find((b) => b.getClientRects().length);
    if (!ask) return ["no Ask Bento Man button on screen"];
    let layer: HTMLElement = ask;
    while (layer.parentElement && getComputedStyle(layer).position !== "fixed") layer = layer.parentElement;
    const r = layer.getBoundingClientRect();
    const edge = r.left <= 0 && r.right >= vw && Math.round(r.bottom) >= vh && /^rgb\(/.test(getComputedStyle(layer).backgroundColor);
    const floor = edge ? r.top : vh;
    const covered: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('a[href], button, input:not([type="hidden"]), select, textarea, summary')) {
      if (layer.contains(el)) continue;
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height || !el.checkVisibility({ visibilityProperty: true })) continue;
      const x = b.left + b.width / 2;
      const y = b.top + b.height / 2;
      if (x < 0 || x > vw || y < 0 || y >= floor) continue;
      const hit = document.elementFromPoint(x, y);
      if (hit && layer.contains(hit)) covered.push(`"${(el.getAttribute("aria-label") || el.textContent || el.id || el.tagName).trim().slice(0, 40)}" at ${Math.round(y)} px`);
    }
    if (atEnd) {
      const shown = [...document.querySelectorAll<HTMLElement>("main *")]
        // Drawn, so not inside a closed <details> (its rows still have boxes).
        .filter((e) => !layer.contains(e) && e.checkVisibility({ visibilityProperty: true }) && getComputedStyle(e).position !== "fixed");
      const last = shown.reduce<HTMLElement | null>((a, e) => (!a || e.getBoundingClientRect().bottom > a.getBoundingClientRect().bottom ? e : a), null);
      const lastBottom = last?.getBoundingClientRect().bottom ?? 0;
      if (lastBottom > r.top + 0.5) covered.push(`the page's last lines (${last!.tagName.toLowerCase()}.${String(last!.className).slice(0, 60)}) end at ${Math.round(lastBottom)} px, under the button's top at ${Math.round(r.top)} px`);
    }
    return covered;
  }, bottom);
}

/** The chat's refresh after a turn (`router.refresh()`): the page's React
 *  Server Components request, answered. Start waiting before the send. */
function chatRefreshed(page: Page, pathname: string) {
  return page.waitForResponse((r) => new URL(r.url()).pathname === pathname && r.request().method() === "GET" && r.request().headers()["rsc"] === "1");
}

/** The first words a live region takes within `ms`, read every animation
 *  frame ("" if it stays empty): a line put in a frame or two after a render
 *  is caught, where one read straight away would miss it. */
async function heardWithin(page: Page, selector: string, ms = 1500): Promise<string> {
  try {
    const said = await page.waitForFunction((sel) => document.querySelector(sel)?.textContent || null, selector, { polling: "raf", timeout: ms });
    return String(await said.jsonValue());
  } catch (e) {
    if (e instanceof Error && e.name === "TimeoutError") return "";
    throw e;
  }
}

/** The accessible name of what has the focus, as the browser gives it to a
 *  screen reader (Chrome's accessibility tree, through DevTools). */
async function focusedName(page: Page): Promise<string> {
  const cdp = await page.context().newCDPSession(page);
  try {
    const { result } = await cdp.send("Runtime.evaluate", { expression: "document.activeElement" });
    if (!result.objectId) return "";
    const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { objectId: result.objectId, fetchRelatives: false });
    return String(nodes[0]?.name?.value ?? "");
  } finally {
    await cdp.detach();
  }
}

/** Plays an on-screen keyboard leaving `height` px of the window visible
 *  (null: closed), the way phones report one: only visualViewport shrinks,
 *  the layout viewport stays. */
async function keyboard(page: Page, height: number | null, top = 0) {
  await page.evaluate(([h, t]) => {
    const vv = window.visualViewport!;
    if (h == null) {
      delete (vv as unknown as Record<string, unknown>).height;
      delete (vv as unknown as Record<string, unknown>).offsetTop;
    } else {
      Object.defineProperty(vv, "height", { configurable: true, value: h });
      // `top`: the visible part slid down, as it does at the page's end.
      if (t) Object.defineProperty(vv, "offsetTop", { configurable: true, value: t });
    }
    vv.dispatchEvent(new Event("resize"));
  }, [height, top] as const);
  // Let React draw the moved sheet.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** The served build must have no way to PostHog: /ingest answers 404 from
 *  the app itself (no rewrite), so nothing is forwarded, whoever asks. */
async function noAnalyticsProxy() {
  for (const pathname of ["/ingest/static/array.js", "/ingest/e/", "/ingest/decide/"]) {
    const res = await appFetch(pathname, { method: pathname.endsWith("/") ? "POST" : "GET", body: pathname.endsWith("/") ? "{}" : undefined, redirect: "manual" });
    if (res.status !== 404) throw new Error(`${pathname} answered ${res.status}: the build would forward analytics to PostHog`);
  }
}

/** The policy headers a page is served with, in this run's mode, and the
 *  nonce on every script in it: a script without it would be blocked once
 *  the stricter policy is enforced. */
async function policyServed() {
  const nonces: string[] = [];
  for (const pathname of ["/", "/sign-in", "/privacy", "/guides"]) {
    const res = await appFetch(pathname);
    const enforced = res.headers.get("content-security-policy") ?? "";
    const reported = res.headers.get("content-security-policy-report-only");
    // One enforced policy: two would arrive joined by a comma.
    if (!enforced || enforced.includes(",")) throw new Error(`${pathname}: enforced policy is ${JSON.stringify(enforced)}`);
    const scriptSrc = (policy: string) => policy.split("; ").find((d) => d.startsWith("script-src ")) ?? "";
    const strict = CSP_MODE === "enforce" ? enforced : CSP_MODE === "report-only" ? reported : null;
    if (CSP_MODE === "off" && reported) throw new Error(`${pathname}: a report-only policy is sent with the switch off`);
    if (CSP_MODE !== "enforce" && !scriptSrc(enforced).includes("'unsafe-inline'")) throw new Error(`${pathname}: today's policy isn't the one enforced`);
    const html = await res.text();
    const scripts = html.match(/<script\b[^>]*>/g) ?? [];
    if (!scripts.length) throw new Error(`${pathname}: no scripts found to check`);
    if (!strict) {
      if (/'nonce-/.test(enforced) || scripts.some((t) => / nonce="/.test(t))) throw new Error(`${pathname}: a nonce with the switch off`);
      continue;
    }
    if (CSP_MODE === "report-only" && strict === enforced) throw new Error(`${pathname}: the stricter policy is enforced in report-only mode`);
    const nonce = scriptSrc(strict).match(/'nonce-([A-Za-z0-9+/=]+)'/)?.[1];
    if (!nonce || scriptSrc(strict).includes("'unsafe-inline'")) throw new Error(`${pathname}: the stricter policy's script-src is ${scriptSrc(strict)}`);
    const without = scripts.filter((t) => !t.includes(` nonce="${nonce}"`));
    if (without.length) throw new Error(`${pathname}: ${without.length} of ${scripts.length} scripts lack the nonce, e.g. ${without[0].slice(0, 80)}`);
    nonces.push(nonce);
  }
  if (new Set(nonces).size !== nonces.length) throw new Error("a nonce was served twice");
  console.log(`ok  the ${CSP_MODE === "off" ? "usual" : `${CSP_MODE} stricter`} script policy is served${nonces.length ? ", a new nonce on every script of every page" : ""}`);
}

/** A full page load (not a client-side move), so the page is hydrated. */
async function load(page: Page, pathname: string) {
  const res = await page.goto(`${APP}${pathname}`);
  if (res?.status() !== 200) throw new Error(`status ${res?.status()}`);
}

/** `data`: the fake's rows, held in memory, for a step that plays the server
 *  storing a turn. */
async function journey(page: Page, problems: Problems, data: FakeData) {
  const plan = `/trips/${TRIP_ID}`;
  const vault = `${plan}/vault`;
  const planShows = async () => {
    await page.getByRole("heading", { level: 1, name: TRIP_TITLE }).waitFor();
    // The first day's plan, from the saved stops and the seed's places.
    await page.getByText("Fushimi Inari Taisha", { exact: true }).first().waitFor();
    await page.getByText("Kiyomizu-dera", { exact: true }).first().waitFor();
  };
  const vaultShows = async () => {
    await page.getByRole("heading", { name: copy.vault.everything }).waitFor();
    await page.getByText("Guesthouse near Gion", { exact: true }).first().waitFor();
  };

  await step("the home page draws signed out", page, async () => {
    await load(page, "/");
    await page.getByRole("heading", { level: 1, name: copy.home.hero.title }).waitFor();
    await page.getByRole("link", { name: copy.home.startPlanning }).first().waitFor();
    await page.getByRole("link", { name: copy.common.signIn }).first().waitFor();
  });

  await step("text straight on the background has a halo in the page colour; a button's text has none", page, async () => {
    await load(page, "/?season=winter");
    await page.waitForSelector(".season-art");
    // The night halo comes from the scene, set on <html> once it draws.
    const night = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--dark-halo").trim());
    if (!/^#[0-9a-f]{6}$/.test(night)) throw new Error(`the scene set no night halo (${JSON.stringify(night)})`);
    const paper = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const body = await page.getByText(copy.home.hero.body).evaluate((e) => getComputedStyle(e).textShadow);
    if (!body.includes(paper)) throw new Error(`the intro's text-shadow is ${body}, not a halo in ${paper}`);
    const button = await page.getByRole("link", { name: copy.home.startPlanning }).first().evaluate((e) => getComputedStyle(e).textShadow);
    if (button !== "none") throw new Error(`a button's text has a halo: ${button}`);
    // A footer link has no fill of its own (only on hover): it keeps the
    // halo. (The hover itself is checked on the plan's pill, once the
    // analytics question no longer covers the foot of the page.)
    const footer = await page.locator("footer nav a").first().evaluate((e) => getComputedStyle(e).textShadow);
    if (!footer.includes(paper)) throw new Error(`a footer link's text-shadow is ${footer}, not the halo`);
  });

  await step("sign-up asks for 18 or older, empty and required, and no date of birth", page, async () => {
    await load(page, "/sign-up");
    const box = page.getByRole("checkbox", { name: copy.auth.signUp.adult.label });
    await box.waitFor();
    if (await box.isChecked()) throw new Error("the age box starts ticked");
    if (!(await box.evaluate((el) => (el as HTMLInputElement).validity.valueMissing))) throw new Error("the age box isn't required");
    const hint = await box.getAttribute("aria-describedby");
    if (!hint || !(await page.locator(`#${hint}`).textContent())?.includes(copy.auth.signUp.adult.hint)) throw new Error("the age box's hint isn't read with it");
    if (await page.locator('input[type="date"]').count()) throw new Error("sign-up still asks for a date");
  });

  await step("a trip's address sends a signed-out visitor to sign in", page, async () => {
    await page.goto(`${APP}${plan}`);
    await page.waitForURL((u) => u.pathname === "/sign-in" && u.searchParams.get("next") === plan);
    await page.getByRole("heading", { name: copy.auth.signIn.title }).waitFor();
  });

  await step("signing in asks the age question once, by keyboard, then lands on the trip's plan", page, async () => {
    await page.getByLabel(copy.auth.email, { exact: true }).fill(TRAVELLER.email);
    await page.getByLabel(copy.auth.password, { exact: true }).fill(TRAVELLER.password);
    await page.getByRole("button", { name: copy.auth.signIn.submit }).click();
    // The fixture's traveller hasn't answered yet (0057): asked before the plan.
    await page.waitForURL((u) => u.pathname === "/auth/age" && u.searchParams.get("next") === plan);
    await page.getByRole("heading", { level: 1, name: copy.auth.adult.title }).waitFor();
    // A deep link waits for it too.
    await page.goto(`${APP}${vault}`);
    await page.waitForURL((u) => u.pathname === "/auth/age" && u.searchParams.get("next") === vault);
    // So does the trip's address ending like a file (the proxy skips static files).
    await page.goto(`${APP}${plan}.json`);
    await page.waitForURL((u) => u.pathname === "/auth/age" && u.searchParams.get("next") === `${plan}.json`);
    await page.goto(`${APP}/auth/age?next=${encodeURIComponent(plan)}`);
    await page.getByRole("heading", { level: 1, name: copy.auth.adult.title }).waitFor();
    // The first button Tab reaches is the yes (the no comes after it), read
    // with the reason; Enter answers.
    let focused: { text: string; why: string | null } | null = null;
    for (let i = 0; i < 12 && !focused; i++) {
      await page.keyboard.press("Tab");
      focused = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return el?.tagName === "BUTTON" ? { text: el.textContent ?? "", why: el.getAttribute("aria-describedby") } : null;
      });
    }
    if (focused?.text !== copy.auth.adult.confirm) throw new Error(`the first button by keyboard is ${JSON.stringify(focused?.text)}`);
    if (focused.why !== "adult-why") throw new Error("the yes isn't read with the reason");
    await page.keyboard.press("Enter");
    await page.waitForURL((u) => u.pathname === plan);
    await page.getByRole("heading", { level: 1, name: TRIP_TITLE }).waitFor();
  });

  await step("the tour waits on a phone until the analytics question is answered", page, async () => {
    await page.setViewportSize(PIXEL);
    const banner = page.getByRole("region", { name: copy.consent.label });
    await banner.waitFor();
    await page.waitForLoadState("networkidle");
    // The tour's dim layer covers the whole screen: over the banner, its
    // answers couldn't be tapped until the tour was skipped.
    if (await page.getByRole("dialog").count()) throw new Error("the tour opened over the analytics question");
    // A real click: it fails if anything covers the button.
    await banner.getByRole("button", { name: copy.consent.decline, exact: true }).click();
    await banner.waitFor({ state: "hidden" });
    // Answered: the tour starts.
    await page.getByRole("dialog").getByRole("button", { name: copy.tour.next, exact: true }).waitFor();
  });

  await step("the tour's buttons stay on screen when a phone turns", page, async () => {
    const card = page.getByRole("dialog");
    const next = card.getByRole("button", { name: copy.tour.next, exact: true });
    const buttons = async (label: string) => {
      await onScreen(page, card.getByRole("button", { name: label, exact: true }));
      await onScreen(page, card.getByRole("button", { name: copy.tour.skip, exact: true }));
    };
    // A step that points at the day, held sideways, then turned upright and
    // back: the window grows as well as shrinks under the card.
    await page.setViewportSize({ width: 568, height: 320 });
    await next.click();
    await next.click();
    await next.click();
    for (const size of [{ width: 320, height: 568 }, { width: 568, height: 320 }, { width: 568, height: 260 }, { width: 568, height: 300 }]) {
      await page.setViewportSize(size);
      await buttons(copy.tour.next);
    }
    // The last card points at nothing and is centred in the window as it is.
    while (await next.count()) await next.click();
    for (const size of [{ width: 390, height: 844 }, { width: 568, height: 320 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      await buttons(copy.tour.done);
    }
    await page.setViewportSize(DESKTOP);
    // A traveller can leave it. Skipping saves that through a server
    // action; wait for it, or the next full load can start the tour again.
    await Promise.all([
      page.waitForResponse((r) => r.request().method() === "POST" && r.request().headers()["next-action"] !== undefined),
      card.getByRole("button", { name: copy.tour.skip, exact: true }).click(),
    ]);
    await planShows();
  });

  await step("the plan draws on a full load", page, async () => {
    await load(page, plan);
    await planShows();
  });

  await step("an outline pill on the plan keeps the halo, and drops it on its hover fill", page, async () => {
    const pill = page.getByRole("link", { name: copy.print.download });
    const shadow = await pill.evaluate((e) => getComputedStyle(e).textShadow);
    if (!shadow.startsWith("rgb")) throw new Error(`the Download plan pill has no halo: ${shadow}`);
    await pill.hover();
    const hovered = await pill.evaluate((e) => getComputedStyle(e).textShadow);
    if (hovered !== "none") throw new Error(`the pill keeps its halo on its hover fill: ${hovered}`);
  });

  await step("a pressed button answers at once, and lets go", page, async () => {
    // Held down with the mouse, then let go off the button, so nothing is
    // clicked: it tints and sinks while held (globals.css "Press").
    const edit = page.getByRole("button", { name: copy.trip.edit.open }).first();
    const box = await edit.boundingBox();
    if (!box) throw new Error("no Edit trip button");
    const look = () => edit.evaluate((el) => ({ tint: getComputedStyle(el).backgroundImage, scale: getComputedStyle(el).scale }));
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(250);
    const held = await look();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height + 200);
    await page.mouse.up();
    if (!held.tint.includes("gradient") || held.scale !== "0.97") throw new Error(`held: ${JSON.stringify(held)}`);
    await page.waitForTimeout(300);
    const after = await look();
    if (after.tint !== "none" || after.scale === "0.97") throw new Error(`let go: ${JSON.stringify(after)}`);
    // The built stylesheet: where color-mix() is unknown, no tint, never the
    // build's own fallback of currentColor (a solid fill hiding the label).
    const sheets = await page.evaluate(() => Promise.all([...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((l) => fetch(l.href).then((r) => r.text()))));
    const built = sheets.join("\n");
    if (!/--press-tint:\s*transparent/.test(built)) throw new Error("the built CSS has no plain fallback for the press tint");
    if (/--press-tint:\s*currentcolor\b(?!\s*\d)/i.test(built)) throw new Error("the built CSS falls back to a solid press tint");
  });

  await step("Bento Man is labelled as AI before the first message", page, async () => {
    const chat = page.locator("#bento-man");
    await chat.locator("#bento-man-title").getByText(copy.chat.aiLabel, { exact: true }).waitFor();
    // No BENTO_MAN_PROVIDER here, so the default, Anthropic, is named.
    await chat.getByText(copy.chat.trust("anthropic")).waitFor();
    await chat.getByRole("link", { name: copy.chat.trustLink }).waitFor();
  });

  await step("a mouse drop moves the first stop to last place", page, async () => {
    // Tall enough that both stops are on screen: no scrolling mid-drag.
    await page.setViewportSize({ width: 1280, height: 1400 });
    const stop = (name: string) => page.locator('[draggable="true"]', { hasText: name }).first();
    // The order the drop sends, read on its way out. The day's fingerprint
    // is then spoilt, so the server refuses the edit as from an older day
    // and writes nothing (the fake can't take a day's write).
    const sent: string[] = [];
    await page.route(`${APP}${plan}*`, async (route) => {
      const body = route.request().postData() ?? "";
      const order = body.match(/_order"\s*(\[[^\]]*\])/);
      if (route.request().method() !== "POST" || !order) return route.fallback();
      sent.push(order[1]);
      await route.continue({ postData: body.replace(/(_seen"\s*)[0-9a-f]{64}/, (_, head: string) => head + "0".repeat(64)) });
    });
    await stop("Fushimi Inari Taisha").dragTo(stop("Kiyomizu-dera"));
    // Moving a stop has no undo: said first, then understood.
    const warning = page.getByRole("dialog", { name: copy.day.noUndo.title });
    await warning.getByRole("checkbox", { name: copy.day.noUndo.tick }).check();
    await warning.getByRole("button", { name: copy.day.noUndo.understood, exact: true }).click();
    await page.getByText(copy.day.editChanged).first().waitFor();
    await page.unroute(`${APP}${plan}*`);
    if (sent.length !== 1 || JSON.parse(sent[0]).join() !== "kyt-kiyomizu,kyt-fushimi-inari") throw new Error(`the drop sent ${sent.join(" ") || "nothing"}`);
    await page.setViewportSize(DESKTOP);
    await load(page, plan);
  });

  await step("Add a place offers nothing old while it reads the day again", page, async () => {
    const ad = copy.day.addPlace;
    const opener = page.getByRole("button", { name: ad.open, exact: true }).first();
    const sheet = page.getByRole("dialog", { name: ad.title });
    const kodaiji = sheet.getByRole("button", { name: /Kodai-ji/ });
    await opener.click();
    await sheet.getByRole("searchbox", { name: ad.searchLabel }).fill("Kodai");
    await kodaiji.waitFor();
    await sheet.getByRole("button", { name: ad.close, exact: true }).click();
    // The next opening's read is held back: until it answers, the places
    // from the last opening must not be there to pick.
    let release = () => {};
    const held = new Promise<void>((r) => { release = r; });
    await page.route(`${APP}${plan}*`, async (route) => {
      if (route.request().method() !== "POST" || !route.request().headers()["next-action"]) return route.fallback();
      await held;
      await route.continue();
    });
    await opener.click();
    await sheet.getByRole("searchbox", { name: ad.searchLabel }).fill("Kodai");
    await sheet.getByText(ad.loading).waitFor();
    if (await kodaiji.count()) throw new Error("a place from the last opening could be picked while the day was read again");
    release();
    await kodaiji.waitFor();
    await page.unroute(`${APP}${plan}*`);
    await sheet.getByRole("button", { name: ad.close, exact: true }).click();
  });

  await step("a finished reply is announced once, each time", page, async () => {
    // A made-up reply, answered in the browser: no model is called.
    let turn = 0;
    await page.route(`${APP}/api/chat`, async (route) => {
      turn++;
      const ev = (o: unknown) => `data: ${JSON.stringify(o)}\n\n`;
      await route.fulfill({
        status: 200,
        headers: { "content-type": "text/event-stream" },
        body: ev({ type: "start", messageId: `00000000-0000-4000-8000-0000000aa${turn}01`, replyId: `00000000-0000-4000-8000-0000000aa${turn}02` })
          + ["Gion is ", "best after dark."].map((delta) => ev({ type: "text", delta })).join("")
          + ev({ type: "done", messageId: `00000000-0000-4000-8000-0000000aa${turn}02`, text: "Gion is best after dark.", proposal: null }),
      });
    });
    // Every text the reply status takes, as a screen reader would hear it.
    await page.evaluate(() => {
      const status = document.getElementById("bento-man-replied")!;
      const heard: string[] = [];
      (window as unknown as { __heard: string[] }).__heard = heard;
      new MutationObserver(() => heard.push(status.textContent ?? "")).observe(status, { childList: true, characterData: true, subtree: true });
    });
    const box = page.getByLabel(copy.chat.inputLabel, { exact: true });
    for (const [i, question] of ["Is Gion nice at night?", "And Pontocho?"].entries()) {
      await box.fill(question);
      await box.press("Enter");
      await page.waitForFunction((n) => (window as unknown as { __heard: string[] }).__heard.filter(Boolean).length >= n, i + 1);
      await page.waitForLoadState("networkidle");
    }
    await page.unroute(`${APP}/api/chat`);
    // With a real keyboard the box keeps the focus for the next question.
    if (!(await box.evaluate((el) => el === document.activeElement))) throw new Error("the chat box lost the focus after a reply on a desktop");
    const heard = (await page.evaluate(() => (window as unknown as { __heard: string[] }).__heard)).filter(Boolean);
    if (heard.join("|") !== [copy.chat.replied, copy.chat.replied].join("|")) throw new Error(`the reply status said: ${heard.join(" | ") || "nothing"}`);
    await load(page, plan);
  });

  await step("choosing your own stop keeps keyboard focus in Add a place", page, async () => {
    const ad = copy.day.addPlace;
    const opener = page.getByRole("button", { name: ad.open, exact: true }).first();
    await opener.click();
    const sheet = page.getByRole("dialog", { name: ad.title });
    await sheet.getByRole("searchbox", { name: ad.searchLabel }).fill("Grandma's cafe");
    // Chosen from the keyboard: the offer goes, and focus goes to the length.
    await sheet.getByRole("button", { name: ad.custom.offer("Grandma's cafe") }).press("Enter");
    await page.waitForFunction(() => document.activeElement?.tagName === "SELECT" && document.activeElement.closest("dialog[open]") !== null);
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "hidden" });
    if (!(await opener.evaluate((el) => el === document.activeElement))) throw new Error("focus didn't go back to Add a place");
  });

  await step("a long message leaves the chat room to read on a phone held sideways", page, async () => {
    await page.setViewportSize({ width: 568, height: 320 });
    await page.getByRole("button", { name: copy.trip.askBentoMan, exact: true }).click();
    const box = page.getByLabel(copy.chat.inputLabel, { exact: true });
    await box.fill(Array.from({ length: 7 }, (_, i) => `Line ${i + 1}`).join("\n"));
    // The box stops at a quarter of the chat; the conversation keeps the rest.
    await page.waitForFunction(() => {
      const draft = document.getElementById("chat-input");
      const conversation = document.querySelector("#bento-man [aria-busy]");
      return draft != null && conversation != null && draft.offsetHeight < 100 && conversation.clientHeight >= 56;
    });
    await box.fill("");
    await page.keyboard.press("Escape");
    await page.setViewportSize(DESKTOP);
  });

  await step("the chat box and Add a place's search stay above a phone's keyboard", page, async () => {
    // A Pixel 10 in Chrome: 411x801, and 461 px left above the keyboard.
    // The keyboard is played by shrinking visualViewport, as Chrome on
    // Android and Safari on iPhone do; no real keyboard opens here.
    const above = 461;
    await page.setViewportSize(PIXEL);
    const clear = async (target: Locator, what: string) => {
      const r = await target.evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);
      if (r.top < 0 || r.bottom > above) throw new Error(`${what} is at ${Math.round(r.top)}–${Math.round(r.bottom)} px: the keyboard covers everything below ${above}`);
    };
    await page.getByRole("button", { name: copy.trip.askBentoMan, exact: true }).click();
    const chat = page.locator("#bento-man");
    await keyboard(page, above);
    await clear(chat.getByLabel(copy.chat.inputLabel, { exact: true }), "the chat box");
    await clear(chat.getByRole("button", { name: copy.chat.send, exact: true }), "Send");
    await clear(chat.getByRole("button", { name: copy.trip.closeBentoMan, exact: true }), "Close");
    // The small print under the box, to its last line.
    await clear(chat.getByRole("link", { name: copy.chat.trustLink }), "the small print under the box");
    await keyboard(page, null);
    await page.keyboard.press("Escape");

    const ad = copy.day.addPlace;
    await page.getByRole("button", { name: ad.open, exact: true }).first().click();
    const sheet = page.getByRole("dialog", { name: ad.title });
    // A name Bento doesn't have: the list empties and the sheet shrinks
    // to the foot of the screen, where the keyboard is.
    const search = sheet.getByRole("searchbox", { name: ad.searchLabel });
    await search.fill("Grandma's cafe");
    await keyboard(page, above);
    await clear(search, "Add a place's search");
    await clear(sheet.getByRole("button", { name: ad.custom.offer("Grandma's cafe") }), "the offer to add it as your own stop");
    await keyboard(page, null);
    // Not Escape: in a search box with text it only clears the text.
    await sheet.getByRole("button", { name: ad.close, exact: true }).click();
    await sheet.waitFor({ state: "hidden" });
    await page.setViewportSize(DESKTOP);
  });

  await step("the plan's link opens the Bookings page", page, async () => {
    await page.locator(`a[href="${vault}"]`).first().click();
    await page.waitForURL((u) => u.pathname === vault);
    await vaultShows();
  });

  await step("the Bookings page draws on a full load", page, async () => {
    await load(page, vault);
    await vaultShows();
  });

  await step("Read it says what it sends before it is pressed", page, async () => {
    // The Bookings page's own first-visit tour covers the page: leave it.
    await Promise.all([
      page.waitForResponse((r) => r.request().method() === "POST" && r.request().headers()["next-action"] !== undefined),
      page.getByRole("button", { name: copy.tour.skip, exact: true }).click(),
    ]);
    await page.getByRole("button", { name: copy.vault.form.open }).first().click();
    const read = page.getByRole("button", { name: copy.vault.form.read, exact: true });
    const note = await read.getAttribute("aria-describedby");
    if (!note || (await page.locator(`#${note}`).innerText()) !== copy.vault.form.readNote) throw new Error("Read it isn't described by its note");
  });

  await step("a booking's dates show in full in a narrow window", page, async () => {
    // The form is open from the step before.
    await page.setViewportSize({ width: 1024, height: 720 });
    for (const id of ["#startsAt-date", "#endsAt-date"]) {
      const date = page.locator(id);
      await date.fill("2027-05-05");
      // Room for a whole date and its calendar icon (it was 114 px, cut to "2027/05/0").
      const width = await date.evaluate((el) => el.getBoundingClientRect().width);
      if (width < 150) throw new Error(`${id} is ${Math.round(width)} px wide: too narrow for a whole date`);
    }
    await page.setViewportSize(DESKTOP);
  });

  await step("Bookings leads back to planning the days", page, async () => {
    await page.getByRole("link", { name: copy.vault.backToPlan, exact: true }).click();
    await page.waitForURL((u) => u.pathname === plan);
    await planShows();
  });

  await step("after a first route the chat carries on: dates, one bookings question, then the places", page, async () => {
    const first = `/trips/${FIRST_ROUTE_TRIP_ID}`;
    const w = copy.chat.afterRoute;
    const next = copy.trip.nextStep;
    const flow = page.getByRole("group", { name: w.label });
    // The message itself, not the live region that repeats it for a screen reader.
    const said = (text: string) => page.locator('[tabindex="-1"]').getByText(text, { exact: true });
    const focusOnStep = () => page.evaluate(() => document.activeElement?.hasAttribute("data-after-route") ?? false);
    const replied = page.locator("#bento-man-replied");
    // The first route arrives as a reply in this visit: made up in the
    // browser (no model is called) and stored in the fake as /api/chat
    // stores a turn, so the reply status says a proposal waits.
    const turn = (data.tables.chat_messages ?? []).filter((m) => m.trip_id === FIRST_ROUTE_TRIP_ID);
    data.tables.chat_messages = (data.tables.chat_messages ?? []).filter((m) => m.trip_id !== FIRST_ROUTE_TRIP_ID);
    const [asked, answer] = turn;
    await page.route(`${APP}/api/chat`, async (route) => {
      data.tables.chat_messages!.push(...turn);
      const ev = (o: unknown) => `data: ${JSON.stringify(o)}\n\n`;
      await route.fulfill({
        status: 200,
        headers: { "content-type": "text/event-stream" },
        body: ev({ type: "start", messageId: asked.id, replyId: answer.id })
          + ev({ type: "text", delta: answer.content })
          + ev({ type: "done", messageId: answer.id, text: answer.content, proposal: proposalForClient(parseProposal(answer.proposed_diff)!) }),
      });
    });
    await load(page, first);
    await page.getByRole("heading", { level: 1, name: FIRST_ROUTE_TITLE }).waitFor();
    const box = page.getByLabel(copy.chat.inputLabel, { exact: true });
    await box.fill(String(asked.content));
    // Accept waits for the chat's refresh after the turn, so the card it
    // presses is the stored one.
    const afterTurn = chatRefreshed(page, first);
    await box.press("Enter");
    await replied.filter({ hasText: copy.chat.repliedWithProposal }).waitFor({ state: "attached" });
    await afterTurn;
    await page.unroute(`${APP}/api/chat`);
    // Nothing from here on may reach Bento Man: every choice only fills the box.
    let sent = 0;
    await page.route(`${APP}/api/chat`, (route) => {
      sent++;
      return route.abort();
    });
    await page.getByRole("button", { name: copy.proposal.accept, exact: true }).click();
    // 1. No dates: the chat asks, and Add dates opens the dates. Accept went
    // with the focus, so the focus moves to the chat's step, which it reads:
    // not said again in the live region.
    await said(w.dates.text).waitFor();
    await page.waitForFunction(() => document.activeElement?.getAttribute("data-after-route") === "dates");
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    if (await page.locator("#after-route-said").textContent()) throw new Error("the dates step was said aloud as well as focused");
    // Accepted: the reply status no longer says a proposal waits.
    const afterAccept = await heardWithin(page, "#bento-man-replied");
    if (afterAccept) throw new Error(`after Accept the reply status still says ${JSON.stringify(afterAccept)}`);
    // ...so the focus itself must say it: named by the question, not "Next steps".
    if (await focusedName(page) !== w.dates.text) throw new Error(`the focused step is named ${JSON.stringify(await focusedName(page))}`);
    await flow.getByRole("button", { name: w.dates.action, exact: true }).click();
    const dates = firstRouteDates();
    await page.locator("#startDate").fill(dates.start);
    await page.locator("#endDate").fill(dates.end);
    // Saved, and while the save is on its way the traveller moves on to the
    // header's link (held back a moment so that happens first): focus is
    // somewhere that stays, so the chat's next step must not take it.
    await page.route(`${APP}${first}`, async (route) => {
      if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 800));
      await route.continue();
    });
    await page.locator("#endDate").press("Enter");
    const elsewhere = page.getByRole("link", { name: copy.common.yourTrips }).first();
    // A moment after the key, once the date field has finished with it.
    await page.waitForTimeout(250);
    await elsewhere.focus();
    // 2. Dates saved: the chat carries on with its one question, said to a
    // screen reader, and the card defers to it (no second prompt). Focus
    // stays where the traveller left it: it wasn't lost.
    await said(w.bookings.text).waitFor();
    await page.locator("#after-route-said").filter({ hasText: w.bookings.text }).waitFor();
    await page.unroute(`${APP}${first}`);
    if (await focusOnStep()) throw new Error("focus moved to the chat's step although it wasn't lost");
    if (!(await elsewhere.evaluate((el) => el === document.activeElement))) throw new Error("focus left the link the traveller moved to");
    await page.getByRole("heading", { name: next.chatBookings.title }).waitFor();
    if (await page.getByRole("link", { name: copy.chat.examples.days, exact: true }).count()) throw new Error("the card still offers Plan my days while the chat asks about bookings");
    // Not yet: the pressed button goes, so focus moves to the new step.
    await flow.getByRole("button", { name: w.bookings.skip, exact: true }).click();
    await said(w.places.text).waitFor();
    await page.waitForFunction(() => document.activeElement?.getAttribute("data-after-route") === "places");
    if (await focusedName(page) !== w.places.text) throw new Error(`the focused step is named ${JSON.stringify(await focusedName(page))}`);
    // The focus reads the places step, and the live region no longer holds
    // the bookings question just answered.
    const stillSaid = await heardWithin(page, "#after-route-said");
    if (stillSaid) throw new Error(`the live region still says ${JSON.stringify(stillSaid)}`);
    await page.getByRole("heading", { name: next.chatPlaces.title }).waitFor();
    const names = await flow.getByRole("button").allTextContents();
    const want = [copy.chat.examples.days, w.chips.mustSees("Kyoto")];
    if (names.join("|") !== want.join("|")) throw new Error(`the starters are ${JSON.stringify(names)}`);
    await flow.getByRole("button").first().click();
    if ((await box.inputValue()) !== copy.chat.examples.days) throw new Error(`the box holds ${JSON.stringify(await box.inputValue())}`);
    // Asked once: a reload goes straight to the places.
    await load(page, first);
    await said(w.places.text).waitFor();
    if (await replied.textContent()) throw new Error("the reply status said something on a fresh load");
    await page.unroute(`${APP}/api/chat`);
    if (sent) throw new Error(`${sent} message(s) were sent to Bento Man`);
  });

  await step("on a phone the chat comes back after the dates, keeps the keyboard down, and Bookings leads back", page, async () => {
    const trip = `/trips/${PHONE_ROUTE_TRIP_ID}`;
    const w = copy.chat.afterRoute;
    const sheet = page.locator("#bento-man");
    const flow = sheet.getByRole("group", { name: w.label });
    const said = (text: string) => sheet.locator('[tabindex="-1"]').getByText(text, { exact: true });
    const focus = () => page.evaluate(() => ({ step: document.activeElement?.getAttribute("data-after-route") ?? null, box: document.activeElement?.id === "chat-input" }));
    // Visible, and what is under its centre is the link itself: not the
    // floating Ask Bento Man button or anything else.
    const tappable = async (link: Locator) => {
      await onScreen(page, link);
      const clear = await link.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return hit === el || el.contains(hit);
      });
      if (!clear) throw new Error("something covers the way back at its centre");
    };
    await page.setViewportSize({ width: 390, height: 844 });
    try {
      await load(page, trip);
      await page.getByRole("button", { name: copy.trip.askBentoMan, exact: true }).click();
      await sheet.getByRole("button", { name: copy.proposal.accept, exact: true }).click();
      await said(w.dates.text).waitFor();
      // Add dates closes the sheet to show the dates.
      await flow.getByRole("button", { name: w.dates.action, exact: true }).click();
      await sheet.waitFor({ state: "hidden" });
      const dates = firstRouteDates();
      await page.locator("#startDate").fill(dates.start);
      await page.locator("#endDate").fill(dates.end);
      await page.getByRole("button", { name: copy.trip.edit.save, exact: true }).click();
      // Saved: the sheet comes back at the question, its message focused, not
      // the box (which would raise a phone's keyboard over the buttons).
      await said(w.bookings.text).waitFor({ state: "visible" });
      await page.waitForFunction(() => document.activeElement?.getAttribute("data-after-route") === "bookings");
      // Closed and reopened from the card: the same, the box left empty.
      await sheet.getByRole("button", { name: copy.trip.closeBentoMan, exact: true }).click();
      await page.getByRole("link", { name: copy.trip.nextStep.continueInChat, exact: true }).click();
      await said(w.bookings.text).waitFor({ state: "visible" });
      await page.waitForFunction(() => document.activeElement?.getAttribute("data-after-route") === "bookings");
      const now = await focus();
      if (now.box) throw new Error("the chat box took focus over the chat's question");
      if (await sheet.getByLabel(copy.chat.inputLabel, { exact: true }).inputValue()) throw new Error("Continue with Bento Man filled the box");
      // Add a booking: the way back is on screen and clear on arrival...
      await flow.getByRole("button", { name: w.bookings.add, exact: true }).click();
      await page.waitForURL((u) => u.pathname === `${trip}/vault`);
      const back = page.locator("#add-booking").getByRole("status").getByRole("link", { name: copy.vault.backToPlan, exact: true });
      await tappable(back);
      const form = page.locator("#add-booking");
      await form.getByRole("textbox", { name: copy.vault.form.name }).fill("Flight to Kansai");
      await form.getByRole("button", { name: copy.vault.form.save, exact: true }).click();
      await page.getByText(copy.vault.saved, { exact: true }).waitFor();
      // ...and after saving, with Bookings still calm.
      if (await page.getByText(/\d+ blocking/).count()) throw new Error("Bookings turned alarming after the first booking");
      await page.getByText(copy.vault.calm.bookedTitle, { exact: true }).waitFor();
      await tappable(back);
      await back.click();
      await page.waitForURL((u) => u.pathname === trip);
      await page.getByRole("heading", { name: copy.trip.nextStep.chatPlaces.title }).waitFor();
    } finally {
      await page.setViewportSize(DESKTOP);
    }
  });

  await step("Reject moves the focus to the card's answer, clears a stale alert and says what to do instead", page, async () => {
    await load(page, `/trips/${REJECT_ROUTE_TRIP_ID}`);
    await page.getByRole("heading", { level: 1, name: REJECT_ROUTE_TITLE }).waitFor();
    // First a send whose reply never comes (cut off before a word; a
    // refusal's status would be a console error here): its alert shows.
    await page.route(`${APP}/api/chat`, (route) => route.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: "" }));
    const box = page.getByLabel(copy.chat.inputLabel, { exact: true });
    await box.fill("Two nights in Kyoto in March, please.");
    await box.press("Enter");
    await page.getByRole("alert").filter({ hasText: copy.chat.cutOff }).waitFor();
    await page.waitForLoadState("networkidle");
    await page.unroute(`${APP}/api/chat`);
    let sent = 0;
    await page.route(`${APP}/api/chat`, (route) => {
      sent++;
      return route.abort();
    });
    await page.getByRole("button", { name: copy.proposal.reject, exact: true }).click();
    await page.waitForFunction(() => document.activeElement?.hasAttribute("data-answered") ?? false);
    // Heard as what was rejected, in words, not the upper-case tag.
    const name = await focusedName(page);
    if (name !== copy.proposal.answered.rejected("Kyoto, two nights")) throw new Error(`the card's answer is named ${JSON.stringify(name)}`);
    if (await page.getByRole("button", { name: copy.proposal.accept, exact: true }).count()) throw new Error("the card still offers Accept");
    // The later success took the earlier alert away.
    await page.getByRole("alert").filter({ hasText: copy.chat.cutOff }).waitFor({ state: "detached" });
    // One line under the card on what to say instead, told once by the live
    // region (the focus stays on the card), with a starter that only fills the box.
    const a = copy.chat.afterReject;
    await page.locator("[data-after-reject]").getByText(a.route, { exact: true }).waitFor();
    await page.locator("#after-route-said").filter({ hasText: a.route }).waitFor({ state: "attached" });
    if (!(await page.evaluate(() => document.activeElement?.hasAttribute("data-answered") ?? false))) throw new Error("the line took the focus off the card's answer");
    await page.locator("[data-after-reject]").getByRole("button", { name: a.chip, exact: true }).click();
    if ((await box.inputValue()) !== a.chip) throw new Error(`the box holds ${JSON.stringify(await box.inputValue())}`);
    await page.unroute(`${APP}/api/chat`);
    if (sent) throw new Error(`${sent} message(s) were sent to Bento Man`);
    // Sent, and cut off before a word: the unsent message goes, the line
    // shows again under the card, and the live region, emptied by the send,
    // doesn't say it again (watched for a while after the refresh lands).
    await page.route(`${APP}/api/chat`, (route) => route.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: "" }));
    const afterCut = chatRefreshed(page, `/trips/${REJECT_ROUTE_TRIP_ID}`);
    await box.press("Enter");
    await page.getByRole("alert").filter({ hasText: copy.chat.cutOff }).waitFor();
    await afterCut;
    await page.unroute(`${APP}/api/chat`);
    await page.locator("[data-after-reject]").getByText(a.route, { exact: true }).waitFor();
    const again = await heardWithin(page, "#after-route-said");
    if (again) throw new Error(`the line under the rejected card was said again after a failed send: ${JSON.stringify(again)}`);
    // On a fresh load the line is there, but nothing is said: it isn't news.
    await load(page, `/trips/${REJECT_ROUTE_TRIP_ID}`);
    await page.locator("[data-after-reject]").getByText(a.route, { exact: true }).waitFor();
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    if (await page.locator("#after-route-said").textContent()) throw new Error("the line was said aloud on a fresh load");
  });

  await step("on a phone nothing to press rests under the Ask Bento Man button, and the page ends above it", page, async () => {
    const pages = [`/trips/${TRIP_ID}`, `/trips/${PHONE_ROUTE_TRIP_ID}`, vault, `${vault}?add=flight#add-booking`];
    try {
      // Upright, and held sideways, where the day strip and the dock share a short screen.
      for (const size of [{ width: 360, height: 740 }, { width: 412, height: 915 }, { width: 740, height: 360 }, { width: 844, height: 390 }]) {
        await page.setViewportSize(size);
        for (const pathname of pages) {
          await load(page, pathname);
          await page.waitForLoadState("networkidle");
          // A field reached by Tab, or a link's target, is scrolled to rest above the dock.
          const padding = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0);
          const dock = await page.evaluate(() => document.querySelector("[data-ask-dock]")?.getBoundingClientRect().height ?? 0);
          if (padding < dock) throw new Error(`${pathname} at ${size.width}x${size.height}: scroll padding ${padding} px under a ${dock} px dock`);
          const first = await askCovers(page);
          if (first.length) throw new Error(`${pathname} at ${size.width}x${size.height}, on arrival: covered ${first.join(", ")}`);
          // With an on-screen keyboard up (played by shrinking visualViewport)
          // the dock steps below the foot of the page, never half above the
          // keyboard, and comes back when it closes; nothing on the page moves.
          const dockTop = () => page.evaluate(() => Math.round(document.querySelector("[data-ask-dock]")!.getBoundingClientRect().top));
          const spot = () => page.evaluate(() => [window.scrollY, document.documentElement.scrollHeight].join(","));
          const [restTop, restSpot] = [await dockTop(), await spot()];
          await keyboard(page, Math.round(size.height * 0.55));
          await page.waitForFunction(() => document.querySelector("[data-ask-dock]")!.getBoundingClientRect().top >= window.innerHeight - 1);
          if ((await spot()) !== restSpot) throw new Error(`${pathname} at ${size.width}x${size.height}: the page moved as the dock stepped aside`);
          await keyboard(page, null);
          await page.waitForFunction((top) => Math.round(document.querySelector("[data-ask-dock]")!.getBoundingClientRect().top) === top, restTop);
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
          const end = await askCovers(page, true);
          if (end.length) throw new Error(`${pathname} at ${size.width}x${size.height}, scrolled to the end: ${end.join(", ")}`);
        }
      }
    } finally {
      await page.setViewportSize(DESKTOP);
    }
  });

  await step("on a touch screen the keyboard goes down after Send and stays down for the reply", page, async () => {
    // A phone of its own: touch only, no mouse, signed in as this page is.
    const phone = await page.context().browser()!.newContext({ storageState: await page.context().storageState(), viewport: PIXEL, isMobile: true, hasTouch: true });
    phone.setDefaultTimeout(STEP_MS);
    await watch(phone, problems);
    const tab = await phone.newPage();
    tab.on("console", (m) => { if (m.type() === "error") problems.console.push(`${m.text()} (${tab.url()})`); });
    tab.on("pageerror", (e) => problems.console.push(`uncaught: ${e.message} (${tab.url()})`));
    try {
      await tab.route(`${APP}/api/chat`, (route) => {
        const ev = (o: unknown) => `data: ${JSON.stringify(o)}\n\n`;
        return route.fulfill({
          status: 200,
          headers: { "content-type": "text/event-stream" },
          body: ev({ type: "start", messageId: "00000000-0000-4000-8000-0000000ab101", replyId: "00000000-0000-4000-8000-0000000ab102" })
            + ev({ type: "text", delta: "Gion is best after dark." })
            + ev({ type: "done", messageId: "00000000-0000-4000-8000-0000000ab102", text: "Gion is best after dark.", proposal: null }),
        });
      });
      const res = await tab.goto(`${APP}${plan}`);
      if (res?.status() !== 200) throw new Error(`status ${res?.status()}`);
      await tab.getByRole("button", { name: copy.trip.askBentoMan, exact: true }).tap();
      const sheet = tab.locator("#bento-man");
      const box = sheet.getByLabel(copy.chat.inputLabel, { exact: true });
      await box.tap();
      await tab.keyboard.type("Is Gion nice at night?");
      const focused = () => box.evaluate((el) => el === document.activeElement);
      if (!(await focused())) throw new Error("tapping the box didn't focus it");
      // Sent by tapping Send. In Chrome the tap itself moves the focus to the
      // button, so this path passes without the box letting go; it guards
      // against the reply taking the focus back. Safari on iPhone doesn't
      // focus a tapped button, so there the box letting go is what lowers
      // the keyboard: that path is NOT covered here (only on a real phone).
      await sheet.getByRole("button", { name: copy.chat.send, exact: true }).tap();
      if (await focused()) throw new Error("the box kept the focus after Send: the keyboard stays up over the reply");
      await tab.locator("#bento-man-replied").filter({ hasText: copy.chat.replied }).waitFor({ state: "attached" });
      await tab.waitForLoadState("networkidle");
      if (await focused()) throw new Error("the reply put the focus back in the box: the keyboard comes up over it");
      // Sent with the keyboard's own Enter key, where nothing else takes the
      // focus: this path fails if the box doesn't let go after sending.
      await box.tap();
      await tab.keyboard.type("And Pontocho?");
      const replied = tab.waitForResponse(`${APP}/api/chat`);
      // A failure below closes the page: that must not end the run unhandled.
      replied.catch(() => {});
      await tab.keyboard.press("Enter");
      if (await focused()) throw new Error("the box kept the focus after Enter: the keyboard stays up over the reply");
      await replied;
      await tab.waitForLoadState("networkidle");
      if (await focused()) throw new Error("the second reply put the focus back in the box");
      // Editing a field on the page (no keyboard played here: the focus alone,
      // on a touch screen) moves the dock aside; leaving it brings it back.
      await tab.goto(`${APP}${plan}/vault?add=flight#add-booking`);
      const dockShown = () => tab.evaluate(() => document.querySelector("[data-ask-dock]")!.getBoundingClientRect().top < window.innerHeight - 1);
      await tab.waitForFunction(() => document.querySelector("[data-ask-dock]") !== null);
      if (!(await dockShown())) throw new Error("the dock is aside with nothing being edited");
      const nameField = tab.locator("#add-booking").getByRole("textbox", { name: copy.vault.form.name });
      await nameField.tap();
      const aside = () => tab.waitForFunction(() => document.querySelector("[data-ask-dock]")!.getBoundingClientRect().top >= window.innerHeight - 1);
      const back = () => tab.waitForFunction(() => document.querySelector("[data-ask-dock]")!.getBoundingClientRect().top < window.innerHeight - 1);
      await aside();
      // The keyboard rises (played), then Android's Back closes it while the
      // field keeps the focus: the dock comes back. Typing again reopens it.
      await keyboard(tab, 461);
      await aside();
      await keyboard(tab, null);
      await back();
      if (!(await nameField.evaluate((el) => el === document.activeElement))) throw new Error("the field lost the focus when the keyboard closed");
      await keyboard(tab, 461);
      await aside();
      // At the page's end the visible part slides down over the foot: the
      // keyboard is still up, so the dock stays aside.
      await keyboard(tab, 440, 801 - 440);
      await aside();
      await keyboard(tab, null);
      await tab.locator("#add-booking").getByRole("textbox", { name: copy.vault.form.provider }).tap();
      if (await dockShown()) throw new Error("the dock came back between two fields");
      await tab.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await tab.waitForFunction(() => document.querySelector("[data-ask-dock]")!.getBoundingClientRect().top < window.innerHeight - 1);
      // A starter still fills and focuses the box on purpose.
      await tab.goto(`${APP}${plan}`);
      await tab.getByRole("button", { name: copy.trip.askBentoMan, exact: true }).tap();
      await tab.getByRole("button", { name: copy.chat.examples.days, exact: true }).tap();
      if (!(await focused())) throw new Error("a starter no longer focuses the box");
    } finally {
      await phone.close();
    }
  });

  await step("on a 382 px touch screen every field is 16 px and the date fields stay inside their form", page, async () => {
    // Safari on iPhone zooms into a field under 16 px, and pushes a date or
    // time field that keeps its own look past the card's edge (globals.css,
    // field-size.test.ts). Chrome does neither, so this checks what it can:
    // the rules reach the fields (size, plain look, box) and nothing sticks
    // out. The iPhone's own resizing is NOT played here.
    const phone = await page.context().browser()!.newContext({ storageState: await page.context().storageState(), viewport: { width: 382, height: 800 }, isMobile: true, hasTouch: true });
    phone.setDefaultTimeout(STEP_MS);
    await watch(phone, problems);
    const tab = await phone.newPage();
    tab.on("console", (m) => { if (m.type() === "error") problems.console.push(`${m.text()} (${tab.url()})`); });
    tab.on("pageerror", (e) => problems.console.push(`uncaught: ${e.message} (${tab.url()})`));
    const DATE_TYPES = ["date", "time", "datetime-local", "month", "week"];
    const fieldsIn = (box: Locator) => box.evaluate((el) => {
      const edge = el.getBoundingClientRect().right;
      const noText = ["checkbox", "radio", "hidden", "submit", "button", "reset", "image", "range", "color", "file"];
      return [...el.querySelectorAll<HTMLInputElement>("input, select, textarea")]
        .filter((f) => !noText.includes(f.type) && f.getBoundingClientRect().width > 0)
        .map((f) => {
          const s = getComputedStyle(f);
          const r = f.getBoundingClientRect();
          return { name: f.id || f.name || f.tagName, type: f.type, font: parseFloat(s.fontSize), look: s.appearance, box: s.boxSizing, right: r.right, height: r.height, edge };
        });
    });
    type Field = Awaited<ReturnType<typeof fieldsIn>>[number];
    const check = (where: string, fields: Field[]) => {
      if (!fields.length) throw new Error(`${where}: no fields found`);
      for (const f of fields) {
        if (f.font < 16) throw new Error(`${where}: ${f.name} is ${f.font} px, so an iPhone zooms in`);
        if (!DATE_TYPES.includes(f.type)) continue;
        if (f.look !== "none" || f.box !== "border-box") throw new Error(`${where}: ${f.name} keeps the browser's look (${f.look}, ${f.box}), so an iPhone widens it`);
        if (f.right > f.edge + 0.5) throw new Error(`${where}: ${f.name} ends at ${f.right}, past its form's edge at ${f.edge}`);
      }
    };
    try {
      await tab.goto(`${APP}${plan}`);
      await tab.getByRole("button", { name: copy.trip.edit.open }).first().tap();
      const form = tab.locator("#startDate").locator("xpath=ancestor::form");
      await form.waitFor();
      const edit = await fieldsIn(form);
      check("Edit trip", edit);
      const dates = edit.filter((f) => f.type === "date");
      const title = edit.find((f) => f.name === "title");
      if (dates.length !== 2 || !title) throw new Error(`Edit trip: found ${JSON.stringify(edit.map((f) => f.name))}`);
      for (const d of dates) if (Math.abs(d.height - title.height) > 1) throw new Error(`Edit trip: ${d.name} is ${d.height} px tall, the name ${title.height} px`);
      // The chat box, in the sheet.
      await tab.getByRole("button", { name: copy.trip.askBentoMan, exact: true }).tap();
      check("the chat", await fieldsIn(tab.locator("#bento-man")));
      // A booking's date and time, side by side in a narrow form.
      await tab.goto(`${APP}${plan}/vault?add=flight#add-booking`);
      const booking = tab.locator("#add-booking");
      await booking.waitFor();
      const added = await fieldsIn(booking);
      check("Add a booking", added);
      if (!added.some((f) => f.type === "time")) throw new Error(`Add a booking: no time field in ${JSON.stringify(added.map((f) => f.name))}`);
      // An empty date or time field is a blank box on an iPhone, so each
      // carries a hint ("Date", "Time") that only WebKit on iPhone and iPad
      // shows (globals.css, DateInput/TimeInput). Each field keeps its own
      // name; the hint is hidden from screen readers.
      const hints = () => booking.evaluate((el) => [...el.querySelectorAll<HTMLInputElement>("input[type=date], input[type=time]")].map((f) => {
        f.scrollIntoView({ block: "center" });
        const hint = f.nextElementSibling?.classList.contains("field-hint") ? f.nextElementSibling as HTMLElement : null;
        const r = f.getBoundingClientRect();
        const h = hint?.getBoundingClientRect();
        const s = hint ? getComputedStyle(hint) : null;
        const x = h ? h.left + 20 : 0;
        const y = h ? h.top + h.height / 2 : 0;
        return {
          id: f.id, type: f.type, value: f.value,
          named: f.labels!.length > 0 || Boolean(f.getAttribute("aria-label")),
          hint: hint?.textContent ?? null, hidden: hint?.getAttribute("aria-hidden") ?? null, display: s?.display ?? null,
          color: s?.color ?? null, shadow: s?.textShadow ?? null,
          covers: h ? Math.abs(h.left - r.left) < 0.5 && Math.abs(h.top - r.top) < 0.5 && Math.abs(h.width - r.width) < 0.5 && Math.abs(h.height - r.height) < 0.5 : false,
          tapsThrough: h ? document.elementFromPoint(x, y) === f : false,
        };
      }));
      const wantHint = (type: string) => (type === "time" ? copy.form.timeHint : copy.form.dateHint);
      const empty = await hints();
      if (empty.length < 4) throw new Error(`Add a booking: expected two dates and two times, found ${JSON.stringify(empty.map((f) => f.id))}`);
      for (const f of empty) {
        if (!f.named) throw new Error(`Add a booking: ${f.id} has no label or aria-label`);
        if (f.value) throw new Error(`Add a booking: ${f.id} starts filled (${f.value})`);
        if (f.hint !== wantHint(f.type) || f.hidden !== "true") throw new Error(`Add a booking: ${f.id} carries ${JSON.stringify(f.hint)} (aria-hidden ${f.hidden})`);
        // Chrome on a computer draws its own "yyyy/mm/dd" and "--:--": never a second hint.
        if (f.display !== "none") throw new Error(`Add a booking: ${f.id}'s hint shows in Chrome (${f.display}), beside Chrome's own`);
      }
      // Play the iPhone's branch: Chrome doesn't know -webkit-touch-callout,
      // so copy that @supports block's rules out of the built stylesheet.
      // This checks the rules, not Safari's drawing of them.
      const ios = await tab.evaluate(() => {
        if (CSS.supports("-webkit-touch-callout", "none")) return "this browser already takes the iPhone branch";
        const found = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules])
          .filter((r): r is CSSSupportsRule => r instanceof CSSSupportsRule && r.conditionText.includes("-webkit-touch-callout"));
        if (!found.length) return "no @supports (-webkit-touch-callout) block in the stylesheet";
        // The copy goes last in the page, so it would beat the print and
        // forced-colours rules that come before it: kept to the screen, and
        // this run uses no forced colours.
        const style = document.createElement("style");
        style.textContent = `@media screen {\n${found.flatMap((r) => [...r.cssRules].map((c) => c.cssText)).join("\n")}\n}`;
        document.head.append(style);
        return "";
      });
      if (ios) throw new Error(`Add a booking: ${ios}`);
      const ink3 = await tab.evaluate(() => { const p = document.createElement("span"); p.style.color = "var(--color-ink-3)"; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; });
      for (const f of await hints()) {
        if (f.display === "none") throw new Error(`Add a booking: on an iPhone ${f.id} would be a blank box, its hint doesn't show`);
        if (!f.covers) throw new Error(`Add a booking: ${f.id}'s hint doesn't sit over the field`);
        if (!f.tapsThrough) throw new Error(`Add a booking: a tap on ${f.id}'s hint doesn't reach the field`);
        if (f.color !== ink3 || f.shadow !== "none") throw new Error(`Add a booking: ${f.id}'s hint is ${f.color} with shadow ${f.shadow}, not the caption grey without a halo`);
      }
      // Filled, a field shows its value alone, as before.
      await tab.locator("#startsAt-date").fill("2027-03-10");
      await tab.locator("#startsAt-time").fill("15:00");
      const filled = await hints();
      for (const id of ["startsAt-date", "startsAt-time"]) {
        const f = filled.find((x) => x.id === id);
        if (!f?.value || f.hint !== null) throw new Error(`Add a booking: ${id} filled (${f?.value}) still carries ${JSON.stringify(f?.hint)}`);
      }
      if (filled.find((x) => x.id === "endsAt-date")?.hint !== copy.form.dateHint) throw new Error("Add a booking: the empty departure date lost its hint");
      check("Add a booking, filled", await fieldsIn(booking));
    } finally {
      await phone.close();
    }
  });

  await step("Settings and its pages draw", page, async () => {
    for (const pathname of ["/settings", "/settings/personal", "/settings/appearance", "/settings/privacy"]) {
      await load(page, pathname);
      await page.getByRole("heading", { level: 1 }).first().waitFor();
    }
  });

  await step("the legal pages and the guides draw", page, async () => {
    for (const pathname of ["/privacy", "/terms", "/cookies", "/about", "/guides"]) {
      await load(page, pathname);
      await page.getByRole("heading", { level: 1 }).first().waitFor();
    }
  });

  await step("the print page draws", page, async () => {
    await load(page, `${plan}/print`);
    await page.getByRole("heading", { level: 1, name: TRIP_TITLE }).waitFor();
    await page.getByText(/Fushimi Inari Taisha/).first().waitFor();
  });

  await step("a shared trip draws for anyone with the link", page, async () => {
    await load(page, `/shared/${SHARE_TOKEN}`);
    await page.getByRole("heading", { level: 1, name: TRIP_TITLE }).waitFor();
  });

  await step("the dark theme draws", page, async () => {
    await page.context().addCookies([{ name: THEME_COOKIE, value: "dark", url: APP }]);
    await load(page, plan);
    await planShows();
    if ((await page.locator("html").getAttribute("data-theme")) !== "dark") throw new Error("the page isn't drawn dark");
    await page.context().clearCookies({ name: THEME_COOKIE });
  });
}

/** Problems a browser context reports: errors in the console, blocked
 *  scripts or styles (enforced or only reported), requests leaving the app. */
async function watch(context: BrowserContext, problems: Problems, onIngest?: (path: string) => void) {
  // Everything the pages load comes from the app; anything else is
  // stopped and reported (a font, a tracker, a model).
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    // /ingest is PostHog through the app's own address: stopped too, and a
    // problem unless this context expects analytics to start.
    const ingest = url.origin === APP && /^\/ingest(\/|$)/.test(url.pathname);
    if (url.origin === APP && !ingest) return route.continue();
    if (ingest && onIngest) onIngest(url.pathname);
    else problems.offsite.push(url.origin + url.pathname);
    return route.abort("blockedbyclient");
  });
  // Content-policy violations, as the page sees them (report-only ones too).
  await context.exposeBinding("__journeyPolicy", (_source, line: string) => problems.policy.push(line));
  await context.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      (window as unknown as { __journeyPolicy(line: string): void }).__journeyPolicy(`${e.disposition} ${e.effectiveDirective} blocked ${e.blockedURI} (${location.pathname})`);
    });
  });
}

/** A visitor who says Allow: posthog-js loads and starts under this run's
 *  policy. Its requests are stopped in the browser, so nothing reaches
 *  PostHog; the console errors those cause are expected here. */
async function analyticsPath(browser: Browser, problems: Problems) {
  const ingest: string[] = [];
  const context = await browser.newContext({ viewport: DESKTOP });
  context.setDefaultTimeout(STEP_MS);
  await watch(context, problems, (p) => ingest.push(p));
  const page = await context.newPage();
  page.on("pageerror", (e) => problems.console.push(`uncaught: ${e.message} (${page.url()})`));
  try {
    await step("saying Allow starts analytics under the policy, stopped before PostHog", page, async () => {
      await load(page, "/");
      const banner = page.getByRole("region", { name: copy.consent.label });
      await banner.getByRole("button", { name: copy.consent.accept, exact: true }).click();
      await banner.waitFor({ state: "hidden" });
      const until = Date.now() + STEP_MS;
      while (!ingest.length && Date.now() < until) await new Promise((r) => setTimeout(r, 100));
      if (!ingest.length) throw new Error("posthog-js never tried to send anything: it didn't start");
      await load(page, "/guides");
      await page.waitForLoadState("networkidle");
    });
  } finally {
    await context.close();
  }
}

/** The same build served again with the emergency switches set at start,
 *  not at build (they are read on every request): the banner alone, then
 *  read-only, then down. The journey's signed-in page carries on through
 *  each. JOURNEY_MAINTENANCE_SHOTS=<folder> saves screenshots of each at
 *  390 px and desktop, light and dark. */
let expecting503 = false;
let actionId: string | null = null;

async function maintenanceRuns(page: Page, restart: (extra: Record<string, string>) => Promise<void>) {
  const m = copy.maintenance;
  const plan = `/trips/${TRIP_ID}`;
  const shots = process.env.JOURNEY_MAINTENANCE_SHOTS;
  const shoot = async (name: string, pathname: string, status = 200) => {
    if (!shots) return;
    mkdirSync(shots, { recursive: true });
    for (const [size, viewport] of [["390", { width: 390, height: 844 }], ["desktop", DESKTOP]] as const) {
      for (const scheme of ["light", "dark"] as const) {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: scheme });
        const res = await page.goto(`${APP}${pathname}`);
        if (res?.status() !== status) throw new Error(`${pathname}: status ${res?.status()} for a screenshot`);
        await page.waitForLoadState("networkidle");
        await page.screenshot({ path: path.join(shots, `${name}-${size}-${scheme}.png`) });
      }
    }
    await page.setViewportSize(DESKTOP);
    await page.emulateMedia({ colorScheme: null });
  };
  const banner = "Bento Man is resting for a bit. Trips still open as usual.";

  await restart({ BENTO_BANNER: banner });
  await step("the banner shows on every page, and stays closed once closed", page, async () => {
    for (const p of ["/", plan]) {
      await load(page, p);
      await page.getByRole("status").filter({ hasText: banner }).waitFor();
    }
    await shoot("banner", plan);
    await load(page, plan);
    await page.getByRole("button", { name: m.dismiss }).click();
    await page.getByText(banner).waitFor({ state: "detached" });
    await load(page, "/guides");
    if (await page.getByText(banner).count()) throw new Error("the closed banner came back on the next page");
  });

  await restart({ BENTO_MAINTENANCE: "readonly", BENTO_BANNER: "Bento is read-only while we fix something." });
  expecting503 = true;
  await step("read-only: pages open with the strip, writes are refused with the message and keep what was typed", page, async () => {
    // The health check answers as usual while read-only.
    const health = await appFetch("/api/health");
    if (health.status !== 200 || JSON.stringify(await health.json()) !== '{"ok":true}' || !health.headers.get("cache-control")?.includes("no-store")) throw new Error(`/api/health answered ${health.status} while read-only`);
    await load(page, "/");
    await page.getByRole("heading", { level: 1, name: copy.home.hero.title }).waitFor();
    await load(page, "/guides");
    await page.getByText(m.readonlyStrip).waitFor();
    await load(page, plan);
    await page.getByRole("heading", { level: 1, name: TRIP_TITLE }).waitFor();
    await page.getByText(m.readonlyStrip).waitFor();
    // A real server action's id from the page, for the down run below.
    actionId = (await page.content()).match(/\$ACTION_ID_([0-9a-f]+)/)?.[1] ?? null;
    if (!actionId) throw new Error("no server action id on the trip page");
    await shoot("readonly-trip", plan);
    // At 390 px the strip and the banner at the top and the Ask Bento Man
    // dock at the foot leave the page usable: nothing to press under the
    // dock, and the dock still steps aside for a keyboard and comes back.
    await page.setViewportSize({ width: 390, height: 844 });
    try {
      await load(page, plan);
      await page.waitForLoadState("networkidle");
      const covered = await askCovers(page);
      if (covered.length) throw new Error(`with the strip and banner, covered ${covered.join(", ")}`);
      const dockTop = () => page.evaluate(() => Math.round(document.querySelector("[data-ask-dock]")!.getBoundingClientRect().top));
      const rest = await dockTop();
      await keyboard(page, 460);
      if ((await dockTop()) < 844 - 1) throw new Error("the dock stayed over the keyboard on a read-only page");
      await keyboard(page, null);
      if ((await dockTop()) !== rest) throw new Error("the dock didn't come back on a read-only page");
    } finally {
      await page.setViewportSize(DESKTOP);
    }
    await load(page, plan);
    // A chat turn: refused with its own line, the words back in the box.
    const box = page.getByLabel(copy.chat.inputLabel, { exact: true });
    await box.fill("Can we add Nara?");
    await box.press("Enter");
    await page.getByText(m.chatPausedReadonly).first().waitFor();
    if ((await box.inputValue()) !== "Can we add Nara?") throw new Error("the chat lost the words that were refused");
    // A server action that hands its answers back: the blank trip.
    await load(page, "/trips/plan?tab=blank");
    await page.locator("#blank-title").fill("Autumn leaves");
    await page.getByRole("button", { name: copy.trips.new.submit }).click();
    await page.getByRole("alert").filter({ hasText: m.paused }).waitFor();
    if ((await page.locator("#blank-title").inputValue()) !== "Autumn leaves") throw new Error("the refused trip lost its name");
    // Delete account can't work: it says how to ask instead of a form.
    await load(page, "/settings/delete");
    await page.getByText(m.deletePaused).waitFor();
    if (await page.locator('form input[type="password"]').count()) throw new Error("Delete account still shows its form");
  });

  await restart({ BENTO_MAINTENANCE: "down", BENTO_MAINTENANCE_NOTE: "We're fixing a problem with saving trips.", BENTO_MAINTENANCE_UNTIL: "about 15:00 Japan time" });
  await step("down: the home page and guides load; a trip and the API answer 503 with the maintenance page or JSON", page, async () => {
    await load(page, "/");
    await page.getByRole("heading", { level: 1, name: copy.home.hero.title }).waitFor();
    await page.getByText(m.downStrip).waitFor();
    await load(page, "/guides");
    const res = await page.goto(`${APP}${plan}`);
    if (res?.status() !== 503) throw new Error(`the trip answered ${res?.status()}`);
    const headers = res.headers();
    if (!headers["cache-control"]?.includes("no-store") || !headers["retry-after"] || headers["x-bento-maintenance"] !== "down") throw new Error(`the maintenance page's headers: ${JSON.stringify(headers)}`);
    await page.getByRole("heading", { level: 1, name: m.downTitle }).waitFor();
    await page.getByText("We're fixing a problem with saving trips.").waitFor();
    await page.getByText(m.backBy("about 15:00 Japan time")).waitFor();
    await shoot("maintenance", plan, 503);
    await load(page, "/sign-in");
    await page.getByText(m.signInPaused).waitFor();
    if (await page.locator('input[type="password"]').count()) throw new Error("sign-in still shows its form while down");
    // Signed in, with the server-action header: a GET or HEAD is still the
    // maintenance page, never the trip.
    for (const p of [plan, `${plan}/vault`, "/settings", "/admin", `/shared/${SHARE_TOKEN}`]) {
      for (const method of ["GET", "HEAD"] as const) {
        const r = await page.request.fetch(`${APP}${p}`, { method, headers: { "next-action": "x" } });
        if (r.status() !== 503) throw new Error(`${method} ${p} with Next-Action answered ${r.status()}`);
      }
    }
    // A real action's POST reaches its guard, which sends it home: no trip in the answer.
    // The body as the browser sends a form action's: its fields under "1_",
    // and "0" saying the one argument is that form.
    const posted = await page.request.post(`${APP}${plan}`, { headers: { "next-action": actionId! }, multipart: { "1_tripId": TRIP_ID, "1_id": TRIP_ID, "1_title": "x", "0": '["$K1"]' } });
    if (posted.status() >= 500) throw new Error(`a server action's POST while down answered ${posted.status()}`);
    const text = await posted.text();
    // (The guard sends a form home, and the home page's sample day names
    // Fushimi Inari too: look for what only this trip has.)
    if (text.includes(TRIP_TITLE) || text.includes("Guesthouse near Gion")) throw new Error(`a server action's answer while down held the trip (${posted.status()})`);
    const health = await appFetch("/api/health");
    if (health.status !== 503 || JSON.stringify(await health.json()) !== '{"ok":false,"maintenance":true}') throw new Error(`/api/health answered ${health.status} while down`);
    const api = await appFetch("/api/chat", { method: "POST", body: "{}" });
    const body = await api.json();
    if (api.status !== 503 || body.error !== "maintenance") throw new Error(`/api/chat answered ${api.status} ${JSON.stringify(body)}`);
  });
}

async function main() {
  let fake: FakeSupabase | null = null;
  let app: App | null = null;
  let browser: Browser | null = null;
  const problems: Problems = { console: [], offsite: [], policy: [] };
  const started = Date.now();
  let failed: unknown = null;
  const seen = () => [
    ...problems.console.map((p) => `console: ${p}`),
    ...problems.policy.map((p) => `content policy: ${p}`),
    ...problems.offsite.map((p) => `left this computer: ${p}`),
    ...(app?.errors ?? []).map((p) => `server: ${p}`),
    ...(fake?.refused ?? []).map((p) => `no such column in the fixture: ${p}`),
  ];
  // The output of what runs now (the build, then the app), for the
  // deadline to show.
  let output: string[] = [];
  // The page in the browser, once there is one, for the deadline's
  // screenshot.
  let shown: Page | null = null;
  // Once it fires the run has failed, whatever finishes meanwhile.
  const deadline = startDeadline(DEADLINE_MS, async () => {
    console.error(`FAILED: the journey was still at ${doing} after ${DEADLINE_MS / 1000} s, its limit (JOURNEY_DEADLINE_MS)`);
    const tail = lastLines(output, 40);
    if (tail.length) console.error(`the last output of ${app ? "the app server" : "the build"}:\n  ${tail.join("\n  ")}`);
    mkdirSync(OUT, { recursive: true });
    if (app) writeFileSync(path.join(OUT, "server.log"), app.log.join(""));
    // As any failure does, a screenshot, if the browser still answers.
    if (shown) await withTimeout(shown.screenshot({ path: path.join(OUT, "failure.png"), fullPage: true }), 5_000, "the screenshot").catch(() => {});
    if (app || shown) console.error(`server log and screenshot in ${path.relative(process.cwd(), OUT) || "."}/`);
    // The server and the build die here; Chrome with the journey
    // (Playwright kills it on exit, which startDeadline makes next).
    killAllNow();
  });
  // Stopped from outside (Ctrl+C, CI cancelling): leave nothing running.
  // JOURNEY_SERVE keeps Ctrl+C for itself, to stop serving.
  const stopSignals: NodeJS.Signals[] = process.env.JOURNEY_SERVE ? ["SIGTERM", "SIGHUP"] : ["SIGINT", "SIGTERM", "SIGHUP"];
  for (const signal of stopSignals) {
    process.on(signal, () => {
      console.error(`FAILED: stopped by ${signal} at ${doing}`);
      killAllNow();
      process.exit(1);
    });
  }
  try {
    envFilesIgnored();
    doing = "building";
    const buildLog: string[] = [];
    output = buildLog;
    await build(buildLog);
    const data = journeyData();
    doing = "starting the fake Supabase";
    fake = await startFakeSupabase(data, SUPABASE_PORT);
    doing = "starting the app server";
    app = startApp();
    output = app.log;
    await waitForApp(app.server);
    console.log(`app ready in ${Date.now() - started} ms`);
    doing = "checking the build has no analytics proxy";
    await noAnalyticsProxy();
    doing = "checking the script policy's headers";
    await policyServed();

    // JOURNEY_SERVE=1: no browser; keep the build and the fake serving for a
    // check by hand (a real phone through USB port forwarding) until Ctrl+C.
    // The deadline is for the build and start only: serving lasts as long
    // as the check by hand takes.
    if (process.env.JOURNEY_SERVE) {
      deadline.clear();
      doing = "serving";
      console.log(`serving ${APP}/trips/${TRIP_ID}: sign in as ${TRAVELLER.email} / ${TRAVELLER.password}; Ctrl+C stops`);
      await new Promise<void>((resolve) => process.once("SIGINT", () => resolve()));
      // The clean-up below stops the server and the fake; the journey then
      // ends with nothing left to wait for.
      console.log("stopping");
      return;
    }

    doing = "starting Chrome";
    browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" });
    const context = await browser.newContext({ viewport: DESKTOP });
    context.setDefaultTimeout(STEP_MS);
    await watch(context, problems);
    // The reports the browser sends about violations, so the end waits for
    // those to land.
    let reports = 0;
    const isReport = (url: string) => new URL(url).pathname === "/api/csp-report";
    context.on("request", (r) => { if (isReport(r.url())) reports++; });
    context.on("requestfinished", (r) => { if (isReport(r.url())) reports--; });
    context.on("requestfailed", (r) => { if (isReport(r.url())) reports--; });

    const page = await context.newPage();
    shown = page;
    // Hydration errors (React #418, #423, #425…) arrive here too.
    page.on("console", (m) => {
      // The maintenance runs ask for 503s on purpose; Chrome logs each one.
      if (m.type() === "error" && !(expecting503 && /status of 503/.test(m.text()))) problems.console.push(`${m.text()} (${page.url()})`);
    });
    page.on("pageerror", (e) => problems.console.push(`uncaught: ${e.message} (${page.url()})`));

    await journey(page, problems, data);
    await analyticsPath(browser, problems);
    await maintenanceRuns(page, async (extra) => {
      const old = app!;
      const switches = Object.entries(extra).filter(([k]) => k !== "BENTO_BANNER").map(([k, v]) => `${k}=${v}`).join(" ") || "the banner alone";
      // Leave the page first: its background requests to a server being
      // stopped would fail, and the journey counts failed requests.
      doing = `leaving the page before restarting the app with ${switches}`;
      await page.goto("about:blank", { timeout: STEP_MS });
      // What the last server said stays counted.
      for (const e of old.errors) problems.console.push(`server (before a restart): ${e}`);
      doing = `stopping the app server before restarting it with ${switches}`;
      await stopApp(old);
      doing = `starting the app server with ${switches}`;
      app = startApp(extra);
      output = app.log;
      await waitForApp(app.server);
    });

    // Let the last page settle and any content-policy report reach the
    // server before judging.
    doing = "waiting for the last page to settle";
    await page.waitForLoadState("networkidle");
    const until = Date.now() + 5_000;
    while (reports > 0 && Date.now() < until) await new Promise((r) => setTimeout(r, 50));

    const left = seen();
    if (left.length) throw new Error(`problems seen:\n  ${left.join("\n  ")}`);
  } catch (e) {
    failed = e;
  } finally {
    // Every stop bounded: one that fails is said, and the rest still run
    // (Playwright kills Chrome when the journey exits anyway).
    doing = "cleaning up";
    const cleanup = async (what: string, run: () => Promise<unknown>) => {
      try {
        await run();
      } catch (e) {
        console.error(`cleaning up, ${what}: ${e instanceof Error ? e.message : String(e)}`);
        failed ??= e;
      }
    };
    // A Chrome slow to close (seen under heavy load) fails nothing: every
    // check is done, and Playwright kills it when the journey exits below.
    await withTimeout(browser?.close() ?? Promise.resolve(), 15_000, "closing Chrome").catch((e: unknown) => {
      note(`${e instanceof Error ? e.message : String(e)}; it is killed as the journey exits`);
    });
    if (app) {
      const last = app;
      await cleanup("stopping the app server", () => stopApp(last));
      if (failed || process.env.JOURNEY_SCREENSHOTS) {
        mkdirSync(OUT, { recursive: true });
        writeFileSync(path.join(OUT, "server.log"), app.log.join(""));
      }
    }
    if (fake) {
      // Not a failure: a page asked for something the fixture doesn't hold.
      if (fake.unanswered.size) console.log(`the fake had no answer for:\n  ${[...fake.unanswered].join("\n  ")}`);
      if (fake.writes.length) console.log(`writes asked for (only gap_dismissals rows are kept):\n  ${fake.writes.join("\n  ")}`);
      const open = fake;
      await cleanup("stopping the fake Supabase", () => withTimeout(open.close(), 5_000, "stopping the fake Supabase"));
    }
    deadline.clear();
  }
  // Past the deadline the outcome is already failure: it finishes saying
  // so and exits 1.
  if (deadline.fired) return;
  if (failed) {
    console.error(`FAILED after ${Date.now() - started} ms: ${failed instanceof Error ? failed.message : String(failed)}`);
    const left = seen();
    if (left.length && !(failed instanceof Error && failed.message.startsWith("problems seen"))) {
      console.error(`problems seen on the way:\n  ${left.slice(0, 30).join("\n  ")}`);
    }
    if (app) console.error(`server log and screenshot in ${path.relative(process.cwd(), OUT) || "."}/`);
    process.exit(1);
  }
  deadline.passed(`journey passed in ${Date.now() - started} ms`);
}

main().catch((e: unknown) => {
  console.error(`FAILED: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
