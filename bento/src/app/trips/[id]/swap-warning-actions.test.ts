import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ set: vi.fn(), get: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: m.set, get: m.get }) }));

import { copy } from "@/copy";
import { rememberNoUndo } from "./swap-warning-actions";
import { NO_UNDO_COOKIE, noUndoUnderstood } from "./no-undo";

beforeEach(() => vi.clearAllMocks());

describe("remembering the no-undo answer", () => {
  it("is a year-long cookie of its own, saying only yes", async () => {
    await rememberNoUndo();
    expect(m.set).toHaveBeenCalledWith(NO_UNDO_COOKIE, "1", expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 }));
  });
  it("reads back as understood, and anything else as not", async () => {
    m.get.mockReturnValueOnce({ value: "1" });
    expect(await noUndoUnderstood()).toBe(true);
    m.get.mockReturnValueOnce({ value: "0" });
    expect(await noUndoUnderstood()).toBe(false);
    m.get.mockReturnValueOnce(undefined);
    expect(await noUndoUnderstood()).toBe(false);
  });
  it("is listed on the cookies page", () => {
    expect(Object.values(copy.cookies.needed.rows).map((r) => r.name)).toContain(NO_UNDO_COOKIE);
  });
});
