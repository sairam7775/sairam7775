/**
 * Run the Bento Man eval set (src/lib/bento-man/evals/scenarios.ts) against
 * a model. Needs the selected provider's API key. Plans run on the
 * in-memory store, drafted corridor as verified, hand-seeded graph; the
 * database is used only to hold and record spend.
 *
 *   npx tsx scripts/eval-bento-man.ts                          # claude-opus-5
 *   npx tsx scripts/eval-bento-man.ts --model claude-sonnet-5  # the D8 test
 *   npx tsx scripts/eval-bento-man.ts --only route-overpacked,fact-lookup
 *   npx tsx scripts/eval-bento-man.ts --effort low --out evals/run.json
 *   # For Gemini, set BENTO_MAN_PROVIDER=gemini and GEMINI_API_KEY first.
 *
 * Every model call is held against Bento's project-wide monthly spending
 * cap and recorded in api_usage as kind "eval" (Q14), as the drafting
 * script's are: a used-up budget stops the run, which then counts as failed
 * and lists the scenarios it didn't run.
 * So it also needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
 *
 * Grading is mechanical (evals/grade.ts): tools that answered, tools not
 * called, prose patterns, proposal kind, and the voice lint. A judge model can be added later; the
 * point of this set is that a prompt edit or a model swap fails loudly.
 */
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { AnthropicProvider } from "../src/lib/bento-man/provider.anthropic";
import { GeminiProvider } from "../src/lib/bento-man/provider.gemini";
import { configuredProvider, providerKeyVariable } from "../src/lib/bento-man/provider";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { gradeTurn, signalsOf } from "../src/lib/bento-man/evals/grade";
import { SCENARIOS } from "../src/lib/bento-man/evals/scenarios";
import type { Proposal } from "../src/lib/bento-man/diff";
import { MemoryStore } from "../src/lib/bento-man/store.memory";
import { runBentoMan } from "../src/lib/bento-man/chat";
import { configuredModel, costOfAll, type Effort } from "../src/lib/bento-man/cost";
import { evalSpend } from "../src/lib/bento-man/evals/spend";
import { proposalDays, recordingProvider, type SentResult } from "../src/lib/bento-man/evals/replay";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i > -1 ? args[i + 1] : undefined;
};
const providerName = configuredProvider();
const model = flag("--model") ?? configuredModel(providerName);
const effort = (flag("--effort") ?? "medium") as Effort;
const only = flag("--only")?.split(",").map((s) => s.trim()).filter(Boolean);
const out = flag("--out");
const today = "2026-09-15";

const keyVariable = providerKeyVariable(providerName);
if (!process.env[keyVariable]) {
  console.error(`${keyVariable} is not set. This runs the real model.`);
  process.exit(2);
}
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceKey) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set: every call is held against the monthly spending cap.");
  process.exit(2);
}

interface Result {
  id: string;
  pass: boolean;
  failures: string[];
  /** Secondary signals the reply missed (never part of the grade). */
  signals?: string[];
  tools: string[];
  text: string;
  usage: { input: number; output: number; cached: number };
  costUsd: number;
  ms: number;
  /** What the model was handed: each tool result as it went into a model
   *  request, with the call's input (evals/replay.ts), and the proposed days. */
  calls: SentResult[];
  days: ReturnType<typeof proposalDays>;
}

async function main() {
  const provider = providerName === "gemini"
    ? // No fallbacks: the eval grades one model, never whichever had quota.
      new GeminiProvider(process.env.GEMINI_API_KEY, model, fetch, undefined, [])
    : new AnthropicProvider(new Anthropic(), model, effort);
  const spend = evalSpend(createClient(supabaseUrl!, serviceKey!, { auth: { persistSession: false } }), model);
  const list = only ? SCENARIOS.filter((s) => only.includes(s.id)) : SCENARIOS;
  const results: Result[] = [];
  let totalCost = 0;
  let notRun: string[] = [];

  console.log(`Bento Man eval · ${list.length} scenarios · ${model} · effort ${effort}\n`);

  for (const s of list) {
    const store = new MemoryStore(s.setup);
    const t0 = Date.now();
    let text = "";
    let calls: { name: string; ok: boolean; input?: unknown }[] = [];
    let proposal: Proposal | null = null;
    let sentOf: () => SentResult[] = () => [];
    let usage = { input: 0, output: 0, cached: 0 };
    let cost = 0;
    let failures: string[];
    try {
      const rec = recordingProvider(provider);
      sentOf = rec.sent;
      const r = await runBentoMan({ store, provider: rec.provider, today, message: s.user, persist: false, spend });
      text = r.text;
      calls = r.toolCalls.map((c) => ({ name: c.name, ok: c.ok, input: c.input }));
      proposal = r.proposal;
      usage = { input: r.usage.inputTokens, output: r.usage.outputTokens, cached: r.usage.cacheReadTokens };
      cost = costOfAll(r.usageByModel);
      failures = gradeTurn(s, text, calls, proposal);
      if (r.stopReason === "refusal") failures.push("model refused");
    } catch (e) {
      failures = [`error: ${e instanceof Error ? e.message : String(e)}`];
    }
    // Out of budget, before the turn or between its tool rounds: stop the
    // run, as the drafting script does. Nothing from this scenario counts.
    if (spend.capped) {
      notRun = list.slice(list.indexOf(s)).map((x) => x.id);
      totalCost += cost;
      console.log(`Stopped: this month's spending cap is used up. Not run: ${notRun.join(", ")}`);
      break;
    }
    totalCost += cost;
    const ms = Date.now() - t0;
    const tools = calls.map((c) => (c.ok ? c.name : `${c.name}(err)`));
    results.push({ id: s.id, pass: failures.length === 0, failures, tools, text, usage, costUsd: cost, ms, calls: sentOf(), days: proposalDays(proposal) });
    console.log(`${failures.length ? "✗" : "✓"} ${s.id.padEnd(28)} ${String(ms).padStart(6)}ms  $${cost.toFixed(4)}  ${tools.join(",") || "-"}`);
    for (const f of failures) console.log(`      ${f}`);
    // Beside the grade, never part of it: read these replies.
    const signals = signalsOf(s, text);
    for (const x of signals) console.log(`      (signal) ${x}`);
    results[results.length - 1].signals = signals;
  }

  const passed = results.filter((r) => r.pass).length;
  console.log(`\n${passed}/${results.length} passed · $${totalCost.toFixed(3)} · cache reads ${results.reduce((s, r) => s + r.usage.cached, 0).toLocaleString("en")} tokens`);
  if (notRun.length) console.log(`INCOMPLETE: ${notRun.length} of ${list.length} scenarios not run (spending cap).`);

  if (out) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify({ model, effort, today, passed, total: results.length, costUsd: totalCost, incomplete: notRun.length > 0, notRun, results }, null, 2));
    console.log(`written ${out}`);
  }
  process.exit(passed === results.length && !notRun.length ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
