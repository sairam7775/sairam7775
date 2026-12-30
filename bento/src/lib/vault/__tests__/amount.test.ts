import { describe, expect, it } from "vitest";
import { parseAmount } from "../amount";

describe("parseAmount", () => {
  it.each([
    ["", null], ["   ", null], ["0", 0], ["12500", 12500], ["12,500", 12500], ["1,234,567", 1234567],
    ["12,500.50", 12500.5], ["12.5", 12.5], ["12.50", 12.5], [" 980 ", 980], ["１２，５００", 12500], ["999999999", 999999999],
  ])("reads %j as %j", (raw, value) => {
    expect(parseAmount(raw)).toEqual({ ok: true, value });
  });

  // "12.500" is twelve and a half in one country and twelve thousand five
  // hundred in another: refused rather than guessed.
  it.each(["12.500", "12,50", "1,2,3", "1,23,456", "12,5000", "-5", "abc", "12abc", "1e3", "Infinity", "NaN", ".", ",", "¥12,500", "12 500", "1000000000"])("refuses %j", (raw) => {
    expect(parseAmount(raw)).toEqual({ ok: false });
  });
});
