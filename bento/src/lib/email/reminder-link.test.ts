import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readStopToken, stopLink, stopToken } from "./reminder-link";

const USER = "22222222-2222-4222-8222-222222222222";

describe("the stop link in each trip reminder", () => {
  beforeEach(() => vi.stubEnv("BENTO_AUTH_SECRET", "a-test-secret"));
  afterEach(() => vi.unstubAllEnvs());

  it("carries the account it is for, signed, and reads back to it", () => {
    const token = stopToken(USER)!;
    expect(token).toMatch(/^[0-9a-f-]{36}\.[A-Za-z0-9_-]+$/);
    expect(readStopToken(token)).toBe(USER);
    expect(stopLink("https://bentoman.app", USER)).toBe(`https://bentoman.app/reminders/stop?t=${encodeURIComponent(token)}`);
  });

  it("refuses a token changed in any way, or for another account", () => {
    const token = stopToken(USER)!;
    const other = "33333333-3333-4333-8333-333333333333";
    expect(readStopToken(`${other}.${token.split(".")[1]}`)).toBeNull();
    expect(readStopToken(`${token}x`)).toBeNull();
    expect(readStopToken(token.slice(0, -2))).toBeNull();
    for (const bad of ["", "nonsense", `${USER}.`, ".abc", null, undefined]) expect(readStopToken(bad)).toBeNull();
  });

  it("is signed with a key of its own: a key for another use doesn't pass", () => {
    const token = stopToken(USER)!;
    vi.stubEnv("BENTO_AUTH_SECRET", "another-secret");
    expect(readStopToken(token)).toBeNull();
  });

  it("makes no link, and reads none, without a server key", () => {
    vi.stubEnv("BENTO_AUTH_SECRET", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(stopToken(USER)).toBeNull();
    expect(stopLink("https://bentoman.app", USER)).toBeNull();
    expect(readStopToken(`${USER}.abc`)).toBeNull();
  });
});
