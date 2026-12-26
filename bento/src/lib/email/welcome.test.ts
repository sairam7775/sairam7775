import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import { sendWelcome } from "./welcome";

const NOW = new Date("2027-01-10T03:00:00Z");
const user = (confirmed: string | undefined, email: string | undefined = "new@example.com") => ({ id: "u-1", email, email_confirmed_at: confirmed });
const JUST_NOW = "2027-01-10T02:59:30Z";

describe("sendWelcome", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    vi.stubGlobal("fetch", fetchMock.mockReset().mockResolvedValue(new Response("{}", { status: 200 })));
    vi.stubEnv("BENTO_RESEND_API_KEY", "test-key");
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("writes to someone whose address was confirmed a moment ago", async () => {
    await sendWelcome(user(JUST_NOW));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers.Authorization).toBe("Bearer test-key");
    // Resend drops a repeat with the same key, so a second landing sends nothing.
    expect(init.headers["Idempotency-Key"]).toBe("welcome/u-1");
    expect(JSON.parse(init.body)).toEqual({
      from: "Bento <hello@bentoman.app>",
      to: ["new@example.com"],
      subject: copy.emails.welcome.subject,
      html: expect.stringContaining("<h1"),
      text: expect.stringContaining("https://bentoman.app/trips"),
    });
    // Never waits for Resend for ever.
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    ["the whole wait at \"Is this your account?\"", "2027-01-10T02:49:30Z", 1],
    ["a database clock a little ahead", "2027-01-10T03:00:40Z", 1],
    ["an account from earlier today", "2027-01-10T02:30:00Z", 0],
  ])("allows for %s", async (_, confirmed, sent) => {
    await sendWelcome(user(confirmed));
    expect(fetchMock).toHaveBeenCalledTimes(sent);
  });

  it.each([
    ["an account confirmed long ago", user("2026-11-02T00:00:00Z")],
    ["an address nobody has confirmed", user(undefined)],
    ["a date it can't read", user("soon")],
    ["an account without an address", { id: "u-1", email_confirmed_at: JUST_NOW }],
    ["nobody", null],
  ])("doesn't write to %s", async (_, who) => {
    await sendWelcome(who);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends nothing where no key is set, such as a preview", async () => {
    vi.stubEnv("BENTO_RESEND_API_KEY", "");
    await sendWelcome(user(JUST_NOW));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("never throws, and never logs the address", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockRejectedValueOnce(new Error("down for new@example.com"));
    await expect(sendWelcome(user(JUST_NOW))).resolves.toBeUndefined();
    fetchMock.mockResolvedValueOnce(new Response('{"message":"bad new@example.com"}', { status: 422 }));
    await expect(sendWelcome(user(JUST_NOW))).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).not.toContain("new@example.com");
  });

  it("tells someone whose sign-up asked for the newsletter", async () => {
    await sendWelcome({ ...user(JUST_NOW), user_metadata: { newsletter: { on: true } } });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).text).toContain("#newsletter");
  });
});
