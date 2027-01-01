import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { TOURS, TOUR_IDS } from "./steps";

const APP = path.resolve(__dirname, "..", "..", "app", "trips", "[id]");
const read = (...files: string[]) => files.map((f) => readFileSync(path.join(APP, f), "utf8")).join("\n");

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

describe("tours", () => {
  it("every tour has steps with a title and a body", () => {
    for (const id of TOUR_IDS) {
      expect(TOURS[id].length).toBeGreaterThan(0);
      for (const s of TOURS[id]) {
        expect(s.title.length).toBeGreaterThan(0);
        expect(s.body.length).toBeGreaterThan(0);
      }
    }
  });
  it("the plan's tour follows the page and ends on planning the days, not on Bookings", () => {
    const targets = TOURS.trip.flatMap((s) => (s.target ? [s.target] : []));
    expect(targets).toEqual(["chat", "edit-trip", "vault", "day-box"]);
  });

  it("the Bookings tour ends by pointing back to planning", () => {
    expect(TOURS.vault.at(-1)?.target).toBe("back-to-plan");
  });

  it("the Bookings tour follows the page: every step it points at comes after the one before", () => {
    const page = read("vault/page.tsx");
    const at = (target: string) => page.indexOf(target === "back-to-plan" ? "<BackToPlanLink" : `data-tour="${target}"`);
    const targets = TOURS.vault.flatMap((s) => (s.target ? [s.target] : []));
    for (let i = 1; i < targets.length; i++) expect(at(targets[i]), targets.join(" → ")).toBeGreaterThan(at(targets[i - 1]));
    // It never points back up after going down the page to the form.
    expect(targets).not.toContain("add-booking");
  });

  it("the Bookings tour's words are true whether the page is calm or not (a trip two weeks away never is)", () => {
    for (const s of [...TOURS.vault, ...TOURS.trip.filter((x) => x.target === "vault")]) {
      expect(`${s.title} ${s.body}`).not.toMatch(/\bthen\b|can wait|once your days are planned|cards at the top/i);
    }
  });

  it("every step's target is marked on its page", () => {
    const pages = {
      trip: read("page.tsx", "trip-chat.tsx", "trip-actions.tsx", "day-box.tsx", "bookings-bar.tsx"),
      vault: read("vault/page.tsx", "vault/planning-links.tsx"),
    };
    for (const id of ["trip", "vault"] as const) {
      for (const s of TOURS[id]) if (s.target) expect(pages[id]).toContain(`data-tour="${s.target}"`);
    }
  });

  it("covers the three pages", () => {
    expect(TOUR_IDS.sort()).toEqual(["trip", "trips", "vault"]);
  });
});

describe("parseSeen", () => {
  it("reads the cookie, ignoring anything that isn't a tour", async () => {
    const { parseSeen } = await import("./seen");
    expect(parseSeen(undefined)).toEqual([]);
    expect(parseSeen("trips.trip")).toEqual(["trips", "trip"]);
    expect(parseSeen("trips.<script>.nope.vault")).toEqual(["trips", "vault"]);
  });
});
