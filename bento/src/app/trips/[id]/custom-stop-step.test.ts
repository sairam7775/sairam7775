import { describe, expect, it } from "vitest";
import { backFromCustomAdd } from "./custom-stop-step";

describe("Back after a free-text stop's add", () => {
  it("a refused add goes back to the stop with the name and length kept", () => {
    expect(backFromCustomAdd({ status: "error" }, { name: "Sento visit", durationMin: 90 })).toEqual({ kind: "custom", name: "Sento visit", durationMin: 90 });
  });
  it("an added one goes back to the search", () => {
    expect(backFromCustomAdd({ status: "added" }, { name: "Sento visit", durationMin: 90 })).toEqual({ kind: "search" });
  });
});
