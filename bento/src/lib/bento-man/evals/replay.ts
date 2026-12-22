/** For the eval report: what the model was handed in a turn. The chat
 *  keeps tool inputs, not results, so the runner replays the calls in order
 *  on a fresh memory store built from the scenario's setup, with one tool
 *  context for the turn as `runBentoMan` has. Tools are deterministic over
 *  the memory store, so this is the same result the model read (the guard's
 *  cleaning aside, which changes nothing in these). Never used by the app. */
import { MemoryStore, type MemorySetup } from "../store.memory";
import { runTool, type ToolContext } from "../tools";
import type { Proposal } from "../diff";

export interface ReplayedCall {
  name: string;
  input: unknown;
  result: string;
  isError: boolean;
}

export async function replayToolCalls(setup: MemorySetup, today: string, calls: { name: string; input: unknown }[]): Promise<{ calls: ReplayedCall[]; proposal: Proposal | null }> {
  const ctx: ToolContext = { store: new MemoryStore(setup), today, proposal: null };
  const out: ReplayedCall[] = [];
  for (const c of calls) {
    let r: { result: string; isError?: boolean };
    try {
      r = await runTool(c.name, c.input, ctx);
    } catch (e) {
      r = { result: `tool failed: ${e instanceof Error ? e.message : String(e)}`, isError: true };
    }
    out.push({ name: c.name, input: c.input, result: r.result, isError: r.isError === true });
  }
  return { calls: out, proposal: ctx.proposal };
}

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** The proposed days as the card shows them: stops and their times, the
 *  warnings and the day's time budget. */
export function proposalDays(p: Proposal | null) {
  return (p?.days ?? []).map((d) => ({
    date: d.date,
    cityId: d.cityId,
    stops: d.after.map((i) => ({ placeId: i.placeId, name: i.name, start: hhmm(i.startMin), end: hhmm(i.endMin), locked: i.locked })),
    warnings: d.warnings,
    activeMin: d.activeMin,
    budgetMin: d.budgetMin,
  }));
}
