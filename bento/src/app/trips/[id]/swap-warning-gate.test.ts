import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { swapGate } from "./swap-warning-gate";

const source = (f: string) => readFileSync(new URL(`./${f}`, import.meta.url), "utf8");

describe("the no-undo warning", () => {
  it("holds the change until the traveller says they understand", () => {
    const gate = swapGate(false);
    const run = vi.fn();
    expect(gate.ask(run)).toBe("warn");
    expect(run).not.toHaveBeenCalled();
    expect(gate.understand(true)).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("does nothing, and keeps the change waiting, while the box isn't ticked", () => {
    const gate = swapGate(false);
    const run = vi.fn();
    gate.ask(run);
    expect(gate.understand(false)).toBe(false);
    expect(run).not.toHaveBeenCalled();
    expect(gate.understand(true)).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("Close drops the change, says so once, and warns again next time", () => {
    const gate = swapGate(false);
    const run = vi.fn();
    const cancelled = vi.fn();
    gate.ask(run, cancelled);
    gate.close();
    gate.close();
    expect(cancelled).toHaveBeenCalledTimes(1);
    expect(gate.understand(true)).toBe(false);
    expect(run).not.toHaveBeenCalled();
    expect(gate.ask(run)).toBe("warn");
  });

  it("is not shown again once understood, for days and stops alike", () => {
    const gate = swapGate(false);
    gate.ask(vi.fn());
    gate.understand(true);
    const run = vi.fn();
    expect(gate.ask(run)).toBe("ran");
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("a change made after understanding isn't cancelled by the dialog closing", () => {
    const gate = swapGate(false);
    const cancelled = vi.fn();
    gate.ask(vi.fn(), cancelled);
    gate.understand(true);
    gate.close();
    expect(cancelled).not.toHaveBeenCalled();
  });

  it("an answer remembered from before skips the warning", () => {
    const run = vi.fn();
    expect(swapGate(true).ask(run)).toBe("ran");
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("a second ask while one waits never makes both changes", () => {
    const gate = swapGate(false);
    const [first, second] = [vi.fn(), vi.fn()];
    gate.ask(first);
    expect(gate.ask(second)).toBe("warn");
    gate.understand(true);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

// Every place a swap is made goes through the warning.
describe("where it is asked", () => {
  it("the two-day swap", () => {
    expect(source("swap-days.tsx")).toMatch(/warn\(\(\) => swap\(step\), close\)/);
  });
  it("a dragged or held stop, and the up and down buttons", () => {
    const box = source("day-box.tsx");
    expect(box.match(/saveOrder\(/g)).toHaveLength(2); // its definition, and the warned call
    expect(box).toMatch(/warn\(\(\) => saveOrder\(next\)\)/);
    expect(box).not.toMatch(/stopEdit\(moveItem\)/);
    expect(box.match(/moveEdit\(moveItem\)|action=\{moveEdit\}/g)).toHaveLength(2);
  });
});
