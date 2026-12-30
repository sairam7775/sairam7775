/**
 * One traveller's journey through the production build, in a real browser.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54329 NEXT_PUBLIC_SUPABASE_ANON_KEY=journey-anon-key npm run build
 *   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54329 npm run journey
 *
 * Starts the fake Supabase (fake-supabase.ts, with fixture.ts) on that
 * address, then `next start`, then the installed Google Chrome through
 * playwright-core (CHROME_PATH picks another). It checks that the home page
 * draws signed out, that a trip's address sends a signed-out visitor to the
 * sign-in page, that signing in there lands on the trip's plan, and that its
 * Bookings page lists the booking, with no error in the browser console and
 * no request leaving this computer. No keys are needed and none are given:
 * Bento Man is never called. Runs on every pull request
 * (.github/workflows/bento-journey.yml). On a failure it saves a screenshot
 * and the server's log in .journey/.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";
import { copy } from "../src/copy";
import { startFakeSupabase, type FakeSupabase } from "./fake-supabase";
import { TRAVELLER, TRIP_ID, TRIP_TITLE, journeyData } from "./fixture";

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, ".journey");
const APP_PORT = Number(process.env.JOURNEY_APP_PORT ?? 3417);
const APP = `http://127.0.0.1:${APP_PORT}`;
const STEP_MS = 20_000;

/** The build's Supabase address, which must be this computer: the journey
 *  never talks to a real project. */
function fakeAddress(): URL {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const url = URL.canParse(raw) ? new URL(raw) : null;
  if (!url || url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !url.port) {
    throw new Error(`NEXT_PUBLIC_SUPABASE_URL must be http://127.0.0.1:<port>, the fake's address (got "${raw}")`);
  }
  // The address is built into the app: refuse a build made for another one.
  const manifest = readFileSync(path.join(ROOT, ".next/routes-manifest.json"), "utf8");
  if (!manifest.includes(url.origin)) {
    throw new Error(`.next was built for another Supabase address: build again with NEXT_PUBLIC_SUPABASE_URL=${url.origin}`);
  }
  return url;
}

async function waitForApp(server: ChildProcess, ms = 60_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (server.exitCode != null) throw new Error(`next start exited with ${server.exitCode}`);
    try {
      const res = await fetch(`${APP}/manifest.webmanifest`);
      if (res.ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`the app didn't answer on ${APP} within ${ms / 1000} s`);
}

type App = { server: ChildProcess; log: string[]; errors: string[] };

function startApp(supabaseUrl: string): App {
  const log: string[] = [];
  const errors: string[] = [];
  const server = spawn(path.join(ROOT, "node_modules/.bin/next"), ["start", "-p", String(APP_PORT), "-H", "127.0.0.1"], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    // Only what the pages need, all of it made up: no model, email or
    // analytics key, so nothing can reach those services.
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "journey-anon-key",
      SUPABASE_SERVICE_ROLE_KEY: "journey-service-role-key",
      // Made for this run, so the Bookings page works as it does live.
      BENTO_BOOKING_REF_KEY: randomBytes(32).toString("base64"),
    },
  });
  server.stdout?.on("data", (b: Buffer) => log.push(b.toString("utf8")));
  // Anything the server writes to stderr but a warning ("⚠") is an error a
  // page may have caught and drawn around.
  server.stderr?.on("data", (b: Buffer) => {
    const text = b.toString("utf8");
    log.push(text);
    for (const line of text.split("\n")) if (line.trim() && !line.trimStart().startsWith("⚠")) errors.push(line.trim());
  });
  return { server, log, errors };
}

type Problems = { console: string[]; offsite: string[] };

async function step(name: string, page: Page, run: () => Promise<void>) {
  const started = Date.now();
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

async function journey(page: Page) {
  await step("the home page draws signed out", page, async () => {
    const res = await page.goto(`${APP}/`);
    if (res?.status() !== 200) throw new Error(`status ${res?.status()}`);
    await page.getByRole("heading", { level: 1, name: copy.home.hero.title }).waitFor();
    await page.getByRole("link", { name: copy.home.startPlanning }).first().waitFor();
    await page.getByRole("link", { name: copy.common.signIn }).first().waitFor();
  });

  await step("a trip's address sends a signed-out visitor to sign in", page, async () => {
    await page.goto(`${APP}/trips/${TRIP_ID}`);
    await page.waitForURL((u) => u.pathname === "/sign-in" && u.searchParams.get("next") === `/trips/${TRIP_ID}`);
    await page.getByRole("heading", { name: copy.auth.signIn.title }).waitFor();
  });

  await step("signing in lands on the trip's plan", page, async () => {
    await page.getByLabel(copy.auth.email, { exact: true }).fill(TRAVELLER.email);
    await page.getByLabel(copy.auth.password, { exact: true }).fill(TRAVELLER.password);
    await page.getByRole("button", { name: copy.auth.signIn.submit }).click();
    await page.waitForURL((u) => u.pathname === `/trips/${TRIP_ID}`);
    await page.getByRole("heading", { level: 1, name: TRIP_TITLE }).waitFor();
    // The first visit's tour: a traveller can leave it at once.
    await page.getByRole("button", { name: copy.tour.skip, exact: true }).click();
    // The first day's plan, from the saved stops and the seed's places.
    await page.getByText("Fushimi Inari Taisha", { exact: true }).first().waitFor();
    await page.getByText("Kiyomizu-dera", { exact: true }).first().waitFor();
  });

  await step("the trip's Bookings page lists its booking", page, async () => {
    await page.locator(`a[href="/trips/${TRIP_ID}/vault"]`).first().click();
    await page.waitForURL((u) => u.pathname === `/trips/${TRIP_ID}/vault`);
    await page.getByRole("heading", { name: copy.vault.everything }).waitFor();
    await page.getByText("Guesthouse near Gion", { exact: true }).first().waitFor();
  });
}

async function main() {
  const address = fakeAddress();
  let fake: FakeSupabase | null = null;
  let app: App | null = null;
  let browser: Browser | null = null;
  const problems: Problems = { console: [], offsite: [] };
  const started = Date.now();
  let failed: unknown = null;
  try {
    fake = await startFakeSupabase(journeyData(), Number(address.port));
    app = startApp(fake.url);
    await waitForApp(app.server);
    console.log(`app ready in ${Date.now() - started} ms`);

    browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" });
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    context.setDefaultTimeout(STEP_MS);
    // Everything the pages load comes from the app; anything else is
    // stopped and reported (a font, a tracker, a model).
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === APP) return route.continue();
      problems.offsite.push(url.origin + url.pathname);
      return route.abort("blockedbyclient");
    });
    const page = await context.newPage();
    page.on("console", (m) => {
      if (m.type() === "error") problems.console.push(`${m.text()} (${page.url()})`);
    });
    page.on("pageerror", (e) => problems.console.push(`uncaught: ${e.message} (${page.url()})`));

    await journey(page);

    const left = [
      ...problems.console.map((p) => `console: ${p}`),
      ...problems.offsite.map((p) => `left this computer: ${p}`),
      ...app.errors.map((p) => `server: ${p}`),
    ];
    if (left.length) throw new Error(`the browser saw problems:\n  ${left.join("\n  ")}`);
  } catch (e) {
    failed = e;
  } finally {
    await browser?.close().catch(() => {});
    if (app) {
      app.server.kill("SIGTERM");
      if (failed || process.env.JOURNEY_SCREENSHOTS) {
        mkdirSync(OUT, { recursive: true });
        writeFileSync(path.join(OUT, "server.log"), app.log.join(""));
      }
    }
    if (fake) {
      // Not a failure: a page asked for something the fixture doesn't hold.
      if (fake.unanswered.size) console.log(`the fake had no answer for:\n  ${[...fake.unanswered].join("\n  ")}`);
      if (fake.writes.length) console.log(`writes asked for (none kept):\n  ${fake.writes.join("\n  ")}`);
      await fake.close();
    }
  }
  if (failed) {
    console.error(`FAILED after ${Date.now() - started} ms: ${failed instanceof Error ? failed.message : String(failed)}`);
    if (app?.errors.length) console.error(`the server's errors:\n  ${app.errors.slice(0, 20).join("\n  ")}`);
    if (app) console.error(`server log and screenshot in ${path.relative(process.cwd(), OUT) || "."}/`);
    process.exit(1);
  }
  console.log(`journey passed in ${Date.now() - started} ms`);
}

main().catch((e: unknown) => {
  console.error(`FAILED: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
