/** Gemini Developer API, streamed with REST/SSE; no SDK dependency.
 *  https://ai.google.dev/api/generate-content#method:-models.streamgeneratecontent */
import { configuredFallbacks, DEFAULT_GEMINI_MODEL, estimateInputTokens, ZERO_USAGE, type Usage } from "./cost";
import { ProviderCallError, type ChatProvider, type ModelMessage, type ModelRequest, type ModelResult, type ToolCall } from "./provider";

type Part = {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: { id?: string; name: string; args?: Record<string, unknown> };
};
type Chunk = {
  candidates?: { index?: number; content?: { parts?: Part[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  modelVersion?: string;
  usageMetadata?: { promptTokenCount?: number; toolUsePromptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number; cachedContentTokenCount?: number };
  error?: { code?: number; message?: string };
};

/** Our tool schemas use JSON Schema. Gemini's `parameters` uses a subset
 *  of OpenAPI Schema; Zod still enforces all constraints when tools run. */
export function geminiSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of ["description", "enum", "required", "format", "minimum", "maximum", "minItems", "maxItems", "nullable"]) {
    if (schema[key] !== undefined) out[key] = schema[key];
  }
  if (typeof schema.type === "string") out.type = schema.type.toUpperCase();
  if (schema.properties && typeof schema.properties === "object") {
    out.properties = Object.fromEntries(Object.entries(schema.properties).map(([name, value]) => [name, geminiSchema(value as Record<string, unknown>)]));
  }
  if (schema.items && typeof schema.items === "object") out.items = geminiSchema(schema.items as Record<string, unknown>);
  return out;
}

/** Handles arbitrary network boundaries, CRLF and multiline SSE data. */
async function* events(body: ReadableStream<Uint8Array>): AsyncGenerator<Chunk> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let data: string[] = [];
  const parse = () => {
    const value = data.join("\n");
    data = [];
    return value && value !== "[DONE]" ? JSON.parse(value) as Chunk : undefined;
  };
  try {
    while (true) {
      const { done, value } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      if (done && pending && !pending.endsWith("\n")) pending += "\n";
      let end: number;
      while ((end = pending.indexOf("\n")) >= 0) {
        const line = pending.slice(0, end).replace(/\r$/, "");
        pending = pending.slice(end + 1);
        if (!line) {
          const chunk = parse();
          if (chunk) yield chunk;
        } else if (line.startsWith("data:")) {
          data.push(line.slice(5).replace(/^ /, ""));
        }
      }
      if (done) {
        const chunk = parse();
        if (chunk) yield chunk;
        break;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function usageFromMetadata(metadata: NonNullable<Chunk["usageMetadata"]>): Usage {
  const cacheReadTokens = metadata.cachedContentTokenCount ?? 0;
  return {
    // Gemini promptTokenCount includes cached input; neutral input is uncached.
    // Tool-use prompt tokens are billed as input but reported separately.
    inputTokens: Math.max(0, (metadata.promptTokenCount ?? 0) - cacheReadTokens) + (metadata.toolUsePromptTokenCount ?? 0),
    outputTokens: (metadata.candidatesTokenCount ?? 0) + (metadata.thoughtsTokenCount ?? 0),
    cacheWriteTokens: 0,
    cacheReadTokens,
  };
}

const REFUSALS = new Set(["SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "IMAGE_SAFETY", "IMAGE_PROHIBITED_CONTENT", "IMAGE_RECITATION", "ESCALATION", "PUP_LIMITED_DISABLED"]);

/** Google's filters as a backstop for a prompt that was talked round. They
 *  are off by default from Gemini 2.5 on. Only high-probability harm is
 *  blocked: Hiroshima's history, onsen etiquette and Kabukicho's touts are
 *  part of the job, and a block there reads as a refusal. */
export const SAFETY_SETTINGS = ["HARM_CATEGORY_HARASSMENT", "HARM_CATEGORY_HATE_SPEECH", "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_DANGEROUS_CONTENT"]
  .map((category) => ({ category, threshold: "BLOCK_ONLY_HIGH" }));

// Not 429: on the free tier it is usually the daily quota, and a retry only
// spends another request from it.
const RETRYABLE = new Set([500, 503, 504]);
const RETRY_DELAYS_MS = [1_000, 3_000];
// A turn can make several calls inside the route's 120 s; one stalled call
// must not use all of it. Each request also stops when the turn's own
// deadline does (`request.signal`), whichever comes first.
const CALL_TIMEOUT_MS = 60_000;
/** A model that hasn't sent its first chunk by now is given up on while
 *  another can be tried, so one that hangs doesn't use up the turn. */
export const START_TIMEOUT_MS = 20_000;

/** A retry's wait, cut short by the turn's signal (it rejects with its reason). */
function abortableWait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(() => { signal?.removeEventListener("abort", stop); resolve(); }, ms);
    const stop = () => { clearTimeout(timer); reject(signal!.reason); };
    signal?.addEventListener("abort", stop, { once: true });
  });
}

export class GeminiProvider implements ChatProvider {
  private readonly assistantParts = new WeakMap<ToolCall[], Part[]>();
  private sequence = 0;
  private readonly responseIds = new Set<string>();
  /** Out of quota: skipped for the rest of this turn without spending a request. */
  private readonly exhausted = new Set<string>();
  /** Still overloaded after its retries: tried last for the rest of this turn,
   *  so one busy model doesn't cost every tool round its full retry wait. */
  private readonly overloaded = new Set<string>();
  /** Didn't start answering in time: tried after every other model for the
   *  rest of this turn, and then given its whole time. */
  private readonly stalled = new Set<string>();
  readonly model: string;
  readonly fallbacks: string[];

  constructor(
    private readonly apiKey = process.env.GEMINI_API_KEY ?? "",
    model = process.env.BENTO_MAN_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
    private readonly fetcher: typeof fetch = fetch,
    private readonly wait: (ms: number, signal?: AbortSignal) => Promise<void> = abortableWait,
    fallbacks?: string[],
  ) {
    this.model = model.replace(/^models\//, "");
    this.fallbacks = (fallbacks ?? configuredFallbacks("gemini", this.model))
      .map((m) => m.replace(/^models\//, ""))
      .filter((m) => m !== this.model);
  }

  private content(message: ModelMessage) {
    if (message.role === "assistant") {
      return { role: "model", parts: (message.toolCalls && this.assistantParts.get(message.toolCalls)) ?? [
        ...(message.content ? [{ text: message.content }] : []),
        ...(message.toolCalls ?? []).map((call) => ({ functionCall: { id: call.id, name: call.name, args: call.input } })),
      ] };
    }
    if (Array.isArray(message.content)) {
      return { role: "user", parts: message.content.map((result) => ({
        functionResponse: {
          ...(this.responseIds.has(result.id) ? { id: result.id } : {}),
          name: result.name,
          response: { [result.isError ? "error" : "output"]: result.content },
        },
      })) };
    }
    return { role: "user", parts: [{ text: message.content }] };
  }

  inputTokens(request: Pick<ModelRequest, "system" | "messages" | "tools">): number {
    return estimateInputTokens({ system: request.system, tools: request.tools, messages: request.messages.map((message) => this.content(message)) });
  }

  async call(request: ModelRequest): Promise<ModelResult> {
    if (!this.apiKey) throw new ProviderCallError("GEMINI_API_KEY is not set", this.model);
    let model = this.model;
    let usage: Usage | undefined;
    let metadata: Chunk["usageMetadata"];
    const parts: Part[] = [];
    const texts: string[] = [];
    const toolCalls: ToolCall[] = [];
    let finish: string | undefined;
    // A request is out (sent, or answered and streaming). Cut off between
    // requests (before the first, or waiting to retry after a 5xx, which
    // isn't billed), the call never reached the model.
    let out = false;
    // Fires when the model being tried hasn't started answering in time.
    let startTimer: ReturnType<typeof setTimeout> | undefined;
    let stalled = false;
    try {
      const body = JSON.stringify({
        systemInstruction: { parts: [{ text: request.system }] },
        contents: request.messages.map((message) => this.content(message)),
        ...(request.tools.length ? { tools: [{ functionDeclarations: request.tools.map((tool) => ({
          name: tool.name, description: tool.description, parameters: geminiSchema(tool.input_schema),
        })) }] } : {}),
        generationConfig: { maxOutputTokens: request.maxOutputTokens, candidateCount: 1 },
        safetySettings: SAFETY_SETTINGS,
      });
      // Nothing has streamed until a response is ok, so a retry or a switch to
      // the next model can't double-bill or double-emit text.
      let response: Response | undefined;
      let status = 429;
      const all = [this.model, ...this.fallbacks];
      const place = (m: string) => (this.stalled.has(m) ? 2 : this.overloaded.has(m) ? 1 : 0);
      const order = [...all].sort((a, b) => place(a) - place(b));
      models: for (const candidate of order) {
        if (this.exhausted.has(candidate)) continue;
        model = candidate;
        for (let attempt = 0; ; attempt++) {
          // The turn's time ran out during a retry wait: no further request.
          request.signal?.throwIfAborted();
          const signals = [AbortSignal.timeout(CALL_TIMEOUT_MS), ...(request.signal ? [request.signal] : [])];
          const another = order.some((m) => m !== candidate && !this.exhausted.has(m) && !this.stalled.has(m));
          if (another && !this.stalled.has(candidate)) {
            const start = new AbortController();
            startTimer = setTimeout(() => {
              stalled = !request.signal?.aborted;
              start.abort(new DOMException("The model didn't start answering.", "TimeoutError"));
            }, START_TIMEOUT_MS);
            signals.push(start.signal);
          }
          out = true;
          response = await this.fetcher(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate)}:streamGenerateContent?alt=sse`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json", "x-goog-api-key": this.apiKey },
              // Also covers reading the stream: the body aborts with the request.
              signal: AbortSignal.any(signals),
              body,
            },
          );
          if (response.ok) break models;
          clearTimeout(startTimer);
          // Don't include upstream bodies in errors: they may echo prompts or keys.
          await response.body?.cancel();
          out = false;
          status = response.status;
          // Overload is common and short: retry the same model first.
          if (attempt < RETRY_DELAYS_MS.length && RETRYABLE.has(status)) {
            // Ends early, as an abort, when the turn's time is up.
            await this.wait(RETRY_DELAYS_MS[attempt], request.signal);
            continue;
          }
          // Out of quota, or still overloaded: the next model has its own.
          if (status === 429) this.exhausted.add(candidate);
          else if (RETRYABLE.has(status)) this.overloaded.add(candidate);
          if (status === 429 || RETRYABLE.has(status)) continue models;
          throw new ProviderCallError(`Gemini API error (${status})`, model, undefined, status);
        }
      }
      if (!response?.ok) throw new ProviderCallError(`Gemini API error (${status})`, model, undefined, status);
      if (!response.body) throw new Error("Gemini returned no stream");
      for await (const chunk of events(response.body)) {
        clearTimeout(startTimer);
        if (chunk.modelVersion) model = chunk.modelVersion;
        // Streaming usage is cumulative, so replace it rather than summing.
        if (chunk.usageMetadata) {
          metadata = { ...metadata, ...chunk.usageMetadata };
          usage = usageFromMetadata(metadata);
        }
        if (chunk.error) throw new ProviderCallError("Gemini stream error", model, usage, chunk.error.code);
        if (chunk.promptFeedback?.blockReason) finish = "SAFETY";
        const candidate = chunk.candidates?.find((candidate) => (candidate.index ?? 0) === 0);
        if (candidate?.finishReason) finish = candidate.finishReason;
        for (const part of candidate?.content?.parts ?? []) {
          parts.push(part); // Preserve thought signatures for the next tool round.
          if (part.text && !part.thought) {
            texts.push(part.text);
            request.onText?.(part.text);
          }
          if (part.functionCall) {
            const call = part.functionCall;
            if (call.id) this.responseIds.add(call.id);
            toolCalls.push({ id: call.id || `gemini_${++this.sequence}`, name: call.name, input: call.args ?? {} });
          }
        }
      }
      let stopReason: ModelResult["stopReason"];
      if (finish === "MAX_TOKENS") stopReason = "max_tokens";
      else if (finish && REFUSALS.has(finish)) stopReason = "refusal";
      else if (finish === "STOP") stopReason = toolCalls.length ? "tool_use" : "end";
      else throw new ProviderCallError(`Gemini did not finish successfully (${finish ?? "incomplete stream"})`, model, usage);
      this.assistantParts.set(toolCalls, parts);
      return { text: texts.join(""), toolCalls, stopReason, usage: usage ?? { ...ZERO_USAGE }, model };
    } catch (e) {
      if (e instanceof ProviderCallError) throw e;
      // Stream/callback errors retain any usage reported before the failure.
      const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
      if (stalled) this.stalled.add(model);
      throw new ProviderCallError(timedOut ? "Gemini call timed out" : "Gemini stream failed", model, usage, undefined, timedOut, out, stalled);
    } finally {
      clearTimeout(startTimer);
    }
  }
}
