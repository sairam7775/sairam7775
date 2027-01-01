import { describe, expect, it } from "vitest";
import {
  BANNER_MAX,
  NOTE_MAX,
  UNTIL_MAX,
  maintenanceLevel,
  maintenanceNote,
  maintenanceUntil,
  parseMaintenance,
  plainText,
  siteBanner,
  switchesState,
} from "./switches";

describe("the maintenance level", () => {
  it("is off when unset, empty or off, and for the ways of saying no", () => {
    for (const v of ["false", "FALSE", "0", "no", "No", "none", " off "]) expect(parseMaintenance(v)).toBe("off");
    expect(parseMaintenance(undefined)).toBe("off");
    expect(parseMaintenance("")).toBe("off");
    expect(parseMaintenance("   ")).toBe("off");
    expect(parseMaintenance("off")).toBe("off");
    expect(parseMaintenance(" OFF ")).toBe("off");
  });
  it("reads readonly, in the spellings an owner types in a hurry", () => {
    for (const v of ["readonly", "ReadOnly", " read-only ", "read_only", "read only"]) expect(parseMaintenance(v)).toBe("readonly");
  });
  it("reads down, and any other value as down: a switch turned on in an emergency must not quietly do nothing", () => {
    for (const v of ["down", "DOWN", "on", "1", "true", "yes", "maintenance", "donw", "readonyl"]) expect(parseMaintenance(v)).toBe("down");
  });
  it("is read from the environment it is given", () => {
    expect(maintenanceLevel({ BENTO_MAINTENANCE: "readonly" })).toBe("readonly");
    expect(maintenanceLevel({})).toBe("off");
  });
});

describe("plain text from a variable", () => {
  it("is trimmed, one line, and without control characters", () => {
    expect(plainText("  back\n soon\t\u0000now \u202e ", 50)).toBe("back soon now");
  });
  it("is null when empty", () => {
    expect(plainText(undefined, 10)).toBeNull();
    expect(plainText(" \n ", 10)).toBeNull();
  });
  it("keeps markup as text: escaping is the page's job, nothing is removed silently", () => {
    expect(plainText("<b>hi</b>", 50)).toBe("<b>hi</b>");
  });
  it("is cut at the cap on a word, with an ellipsis, never longer than the cap", () => {
    const out = plainText("one two three four five six", 12)!;
    expect(out).toBe("one two…");
    expect(out.length).toBeLessThanOrEqual(12);
    const long = plainText("x".repeat(500), 20)!;
    expect(long.length).toBe(20);
    expect(long.endsWith("…")).toBe(true);
  });
});

describe("the note and the time back", () => {
  it("are capped", () => {
    expect(maintenanceNote({ BENTO_MAINTENANCE_NOTE: "a ".repeat(400) })!.length).toBeLessThanOrEqual(NOTE_MAX);
    expect(maintenanceUntil({ BENTO_MAINTENANCE_UNTIL: "b".repeat(400) })!.length).toBeLessThanOrEqual(UNTIL_MAX);
  });
  it("are null when unset", () => {
    expect(maintenanceNote({})).toBeNull();
    expect(maintenanceUntil({})).toBeNull();
  });
});

describe("the banner", () => {
  it("is null when unset or blank", () => {
    expect(siteBanner({})).toBeNull();
    expect(siteBanner({ BENTO_BANNER: "  " })).toBeNull();
  });
  it("is info unless the level says warn", () => {
    expect(siteBanner({ BENTO_BANNER: "hi" })?.level).toBe("info");
    expect(siteBanner({ BENTO_BANNER: "hi", BENTO_BANNER_LEVEL: "WARN" })?.level).toBe("warn");
    expect(siteBanner({ BENTO_BANNER: "hi", BENTO_BANNER_LEVEL: "loud" })?.level).toBe("info");
  });
  it("is capped", () => {
    expect(siteBanner({ BENTO_BANNER: "word ".repeat(100) })!.text.length).toBeLessThanOrEqual(BANNER_MAX);
  });
  it("has an id that changes with its words, so a new banner shows again after one was dismissed", () => {
    const a = siteBanner({ BENTO_BANNER: "Bento Man is resting." })!;
    const b = siteBanner({ BENTO_BANNER: "Bento Man is back." })!;
    expect(a.id).toMatch(/^[a-z0-9]+$/);
    expect(a.id).not.toBe(b.id);
    expect(siteBanner({ BENTO_BANNER: "Bento Man is resting." })!.id).toBe(a.id);
  });
});

describe("the switches as the admin page lists them", () => {
  it("says nothing is on when nothing is set", () => {
    expect(switchesState({})).toEqual({ maintenance: "off", note: null, until: null, banner: null, raw: { maintenance: null } });
  });
  it("says what the live site reads, with the raw value when it was read as down", () => {
    const s = switchesState({ BENTO_MAINTENANCE: "yes", BENTO_MAINTENANCE_NOTE: "n", BENTO_BANNER: "b", BENTO_BANNER_LEVEL: "warn" });
    expect(s.maintenance).toBe("down");
    expect(s.raw.maintenance).toBe("yes");
    expect(s.note).toBe("n");
    expect(s.banner).toMatchObject({ text: "b", level: "warn" });
  });
});
