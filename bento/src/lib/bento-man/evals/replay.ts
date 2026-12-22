/** For the eval report: what the model was handed in a turn. The provider
 *  is wrapped so each tool result is recorded as it went into a model
 *  request (after the chat's cleaning), paired with the call's input by its
 *  id. A call whose result never reached the model (the turn ended first)
 *  isn't listed. Never used by the app. */
import type { ChatProvider, ModelRequest, ToolCall } from "../provider";
import type { Proposal } from "../diff";

export interface SentResult {
  name: string;
  input: unknown;
  result: string;
  isError: boolean;
}

export function recordingProvider(inner: ChatProvider): { provider: ChatProvider; sent: () => SentResult[] } {
  const seen = new Map<string, SentResult>();
  const record = (r: ModelRequest) => {
    const inputs = new Map<string, ToolCall>();
    for (const m of r.messages) {
      if (m.role === "assistant") for (const c of m.toolCalls ?? []) inputs.set(c.id, c);
      if (m.role === "user" && Array.isArray(m.content)) {
        for (const t of m.content) if (!seen.has(t.id)) seen.set(t.id, { name: t.name, input: inputs.get(t.id)?.input, result: t.content, isError: t.isError === true });
      }
    }
  };
  const provider: ChatProvider = {
    get model() { return inner.model; },
    call: (r) => { record(r); return inner.call(r); },
    ...(inner.inputTokens ? { inputTokens: (r: Pick<ModelRequest, "system" | "messages" | "tools">) => inner.inputTokens!(r) } : {}),
  };
  return { provider, sent: () => [...seen.values()] };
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
