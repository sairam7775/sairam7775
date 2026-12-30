/** The message box grows with a long draft, but never so far that the
 *  conversation above it has no room left to read (a phone turned on its
 *  side is only about 320 px tall). */
import { describe, expect, it } from "vitest";
import { DRAFT_MAX, DRAFT_MIN, draftHeight } from "./draft-height";

// Seven lines of text in the box, as measured (its scrollHeight).
const SEVEN_LINES = 180;

describe("draftHeight", () => {
  it("fits a short draft exactly", () => {
    expect(draftHeight(DRAFT_MIN, 700)).toBe(DRAFT_MIN);
    expect(draftHeight(90, 700)).toBe(90);
  });

  it("stops at a few lines in a tall chat, then the box scrolls", () => {
    expect(draftHeight(SEVEN_LINES, 700)).toBe(DRAFT_MAX);
  });

  it("takes at most a quarter of a short chat, so the conversation stays readable", () => {
    // The sheet on a 568×320 and a 667×375 phone held sideways.
    expect(draftHeight(SEVEN_LINES, 272)).toBe(68);
    expect(draftHeight(SEVEN_LINES, 318)).toBe(79);
    expect(272 - draftHeight(SEVEN_LINES, 272)).toBeGreaterThanOrEqual(272 * 0.75);
  });

  it("is never shorter than one line, even before the chat has a height", () => {
    expect(draftHeight(SEVEN_LINES, 0)).toBe(DRAFT_MIN);
    expect(draftHeight(SEVEN_LINES, 100)).toBe(DRAFT_MIN);
  });
});
