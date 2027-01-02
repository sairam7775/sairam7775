import { afterEach, describe, expect, it, vi } from "vitest";
import { callBoundUsd, chainBoundUsd, configuredFallbacks, configuredModel, costOfAll, costUsd, estimateInputTokens, ZERO_USAGE } from "../cost";
import { configuredProvider, namedProvider, providerKeyVariable } from "../provider";
import { GeminiProvider } from "../provider.gemini";

afterEach(() => vi.unstubAllEnvs());

/** Google's paid prices for two of the models double at the start of 2027. */
const BEFORE = new Date("2026-12-31T23:59:59.999Z");
const AFTER = new Date("2027-01-01T00:00:00Z");

describe("provider configuration and pricing", () => {
  it("defaults to Anthropic and its existing model", () => {
    vi.stubEnv("BENTO_MAN_PROVIDER", "");
    vi.stubEnv("BENTO_MAN_MODEL", "");
    expect(configuredProvider()).toBe("anthropic");
    expect(configuredModel()).toBe("claude-opus-5");
    expect(providerKeyVariable(configuredProvider())).toBe("ANTHROPIC_API_KEY");
  });

  // The chat names its company with this: a bad value names none instead of
  // taking the trip page down with it (the chat itself still refuses).
  it("names the configured provider for the page, or none when it is unknown", () => {
    vi.stubEnv("BENTO_MAN_PROVIDER", "gemini");
    expect(namedProvider()).toBe("gemini");
    vi.stubEnv("BENTO_MAN_PROVIDER", "");
    expect(namedProvider()).toBe("anthropic");
    vi.stubEnv("BENTO_MAN_PROVIDER", "openai");
    expect(() => configuredProvider()).toThrow();
    expect(namedProvider()).toBeNull();
  });

  it("selects Gemini's default, key variable and optional model override", () => {
    vi.stubEnv("BENTO_MAN_PROVIDER", "gemini");
    vi.stubEnv("BENTO_MAN_MODEL", "");
    expect(configuredModel()).toBe("gemini-3.8-flash");
    expect(new GeminiProvider("fake-key").model).toBe("gemini-3.8-flash");
    expect(providerKeyVariable(configuredProvider())).toBe("GEMINI_API_KEY");
    vi.stubEnv("BENTO_MAN_MODEL", "gemini-2.5-flash-lite");
    expect(configuredModel()).toBe("gemini-2.5-flash-lite");
    expect(new GeminiProvider("fake-key").model).toBe("gemini-2.5-flash-lite");
  });

  it.each(["gemini-2.5-flash", "gemini-2.5-flash-lite"])("prices free-tier %s at zero including spend holds", (model) => {
    expect(costUsd(model, { inputTokens: 1000, outputTokens: 100, cacheWriteTokens: 500, cacheReadTokens: 200 })).toBe(0);
    expect(callBoundUsd(model, "chat")).toBe(0);
  });

  it("prices the default Gemini model at paid-tier rates so the cap holds on paid billing", () => {
    expect(costUsd("gemini-3.8-flash", { inputTokens: 1_000_000, outputTokens: 1_000_000, cacheWriteTokens: 0, cacheReadTokens: 1_000_000 }, BEFORE)).toBeCloseTo(0.75 + 3.75 + 0.075);
    expect(callBoundUsd("gemini-3.8-flash", "chat")).toBeGreaterThan(0);
  });

  it.each(["gemini-3.8-flash", "gemini-3.6-flash"])("doubles %s, cost and hold, from 1 January 2027", (model) => {
    const cost = (at: Date) => costUsd(model, { inputTokens: 1_000_000, outputTokens: 1_000_000, cacheWriteTokens: 1_000_000, cacheReadTokens: 1_000_000 }, at);
    expect(cost(BEFORE)).toBeCloseTo(0.75 + 3.75 + 0.75 + 0.075);
    expect(cost(AFTER)).toBeCloseTo(1.5 + 7.5 + 1.5 + 0.15);
    expect(callBoundUsd(model, "chat", 0, BEFORE)).toBeCloseTo(0.12);
    expect(callBoundUsd(model, "chat", 0, AFTER)).toBeCloseTo(0.24);
    expect(chainBoundUsd([model, "gemini-3.1-flash-lite"], "chat", 0, AFTER)).toBeCloseTo(0.24);
  });

  it("keeps the other models' prices across the new year", () => {
    const usage = { inputTokens: 1_000_000, outputTokens: 1_000_000, cacheWriteTokens: 0, cacheReadTokens: 1_000_000 };
    for (const model of ["gemini-3.1-flash-lite", "claude-opus-5", "claude-haiku-4-5"]) expect(costUsd(model, usage, AFTER)).toBe(costUsd(model, usage, BEFORE));
  });

  it("prices by the clock when no date is given, so a call that ends in the new year is charged at the new price", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(BEFORE);
      expect(callBoundUsd("gemini-3.8-flash", "chat")).toBeCloseTo(0.12);
      vi.setSystemTime(AFTER);
      expect(costOfAll({ "gemini-3.8-flash": { ...ZERO_USAGE, outputTokens: 1_000_000 } })).toBeCloseTo(7.5);
      expect(callBoundUsd("gemini-3.8-flash", "chat")).toBeCloseTo(0.24);
    } finally {
      vi.useRealTimers();
    }
  });

  it("lists Gemini fallbacks, honours an override and \"none\", and sizes holds to the dearest model", () => {
    vi.stubEnv("BENTO_MAN_FALLBACK_MODELS", "");
    expect(configuredFallbacks("gemini", "gemini-3.8-flash")).toEqual(["gemini-3.6-flash", "gemini-3.1-flash-lite"]);
    expect(configuredFallbacks("gemini", "gemini-3.6-flash")).toEqual(["gemini-3.1-flash-lite"]);
    expect(configuredFallbacks("anthropic", "claude-opus-5")).toEqual([]);
    vi.stubEnv("BENTO_MAN_FALLBACK_MODELS", "gemini-3.1-flash-lite, gemini-3.6-flash");
    expect(configuredFallbacks("gemini", "gemini-3.8-flash")).toEqual(["gemini-3.1-flash-lite", "gemini-3.6-flash"]);
    vi.stubEnv("BENTO_MAN_FALLBACK_MODELS", "none");
    expect(configuredFallbacks("gemini", "gemini-3.8-flash")).toEqual([]);
    expect(chainBoundUsd(["gemini-3.1-flash-lite", "gemini-3.8-flash"], "chat")).toBe(callBoundUsd("gemini-3.8-flash", "chat"));
    expect(() => chainBoundUsd(["gemini-3.8-flash", "unpriced-model"], "chat")).toThrow("No price configured");
  });

  it("retains the unknown-Claude fallback and requires prices for other unknown models", () => {
    expect(callBoundUsd("claude-future", "chat")).toBe(callBoundUsd("claude-opus-5", "chat"));
    expect(() => costUsd("other-model", ZERO_USAGE)).toThrow("No price configured");
  });
});

describe("spend hold size", () => {
  it("prices a hold's input at the dearer of the input and cache-write rates", () => {
    expect(callBoundUsd("claude-opus-5", "chat")).toBeCloseTo((40_000 * 6.25 + 24_000 * 25) / 1_000_000);
  });

  it("grows with a request bigger than the usual ceiling, and never shrinks below it", () => {
    expect(callBoundUsd("gemini-3.8-flash", "chat", 100_000, BEFORE)).toBeCloseTo((100_000 * 0.75 + 24_000 * 3.75) / 1_000_000);
    expect(callBoundUsd("gemini-3.8-flash", "chat", 1_000)).toBe(callBoundUsd("gemini-3.8-flash", "chat"));
    expect(chainBoundUsd(["gemini-3.1-flash-lite", "gemini-3.8-flash"], "chat", 100_000)).toBe(callBoundUsd("gemini-3.8-flash", "chat", 100_000));
  });

  it("estimates a request's input generously, Japanese included", () => {
    const request = (content: string) => ({ system: "", tools: [], messages: [{ role: "user", content }] });
    expect(estimateInputTokens(request("東大寺".repeat(1000)))).toBeGreaterThanOrEqual(3000);
    expect(estimateInputTokens(request("hello ".repeat(1000)))).toBeGreaterThanOrEqual(1500);
    expect(estimateInputTokens(request("a".repeat(8000)))).toBeGreaterThan(estimateInputTokens(request("a".repeat(4000))));
  });

  it("never counts fewer tokens than bytes, so token-dense text can't outgrow its hold (Codex review on #54)", () => {
    const dense = "鬱鬯龘".repeat(1000) + "x7Qz9K".repeat(1000);
    const bytes = new TextEncoder().encode(JSON.stringify([{ role: "user", content: dense }])).length;
    expect(estimateInputTokens({ system: "", tools: [], messages: [{ role: "user", content: dense }] })).toBeGreaterThanOrEqual(bytes);
  });
});
