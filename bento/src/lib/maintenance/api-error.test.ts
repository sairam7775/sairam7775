import { describe, expect, it } from "vitest";
import { apiErrorMessage } from "./api-error";

describe("apiErrorMessage", () => {
  it("shows the switch's sentence, never the word maintenance", () => {
    expect(apiErrorMessage({ error: "maintenance", level: "readonly", message: "Bento Man is resting." }, "x")).toBe("Bento Man is resting.");
    expect(apiErrorMessage({ error: "maintenance" }, "fallback")).toBe("fallback");
  });
  it("shows a route's own sentence as before", () => {
    expect(apiErrorMessage({ error: "Slow down." }, "x")).toBe("Slow down.");
  });
  it("falls back on anything else", () => {
    expect(apiErrorMessage(null, "f")).toBe("f");
    expect(apiErrorMessage({}, "f")).toBe("f");
    expect(apiErrorMessage({ error: 3 }, "f")).toBe("f");
  });
});
