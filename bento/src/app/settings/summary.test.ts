import { describe, expect, it } from "vitest";
import { appearanceSummary, personalSummary, privacySummary } from "./summary";

describe("Settings row summaries", () => {
  it("shows the name and email, or just the email when there's no name", () => {
    expect(personalSummary("Sai", "sai@example.com")).toBe("Sai · sai@example.com");
    expect(personalSummary("", "sai@example.com")).toBe("sai@example.com");
  });

  it("names the theme and background in use", () => {
    expect(appearanceSummary("system", "auto")).toBe("System theme · Automatic background");
    expect(appearanceSummary("dark", "winter")).toBe("Dark theme · Winter background");
    expect(appearanceSummary("light", "fuji")).toBe("Light theme · Mount Fuji background");
    expect(appearanceSummary("system", "night")).toBe("System theme · Night city background");
  });

  it("mentions analytics only where it can run", () => {
    expect(privacySummary(null)).toBe("Newsletter, your data, delete account");
    expect(privacySummary(true)).toBe("Usage analytics on · newsletter · your data · delete account");
    expect(privacySummary(false)).toBe("Usage analytics off · newsletter · your data · delete account");
  });
});
