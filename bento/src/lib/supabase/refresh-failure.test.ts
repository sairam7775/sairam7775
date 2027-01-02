/** Who counts as signed in when a session can't be refreshed. Since
 *  supabase-js 2.121, `getSession()` hands back a stored session whose
 *  access token hasn't expired even when its refresh just failed. Bento
 *  never decides on `getSession()` or `getClaims()`: every check is
 *  `getUser()`, which sends the token to Supabase and believes only its
 *  answer. These pin that, on the real client, for the four cases. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createServerClient } from "@supabase/ssr";
import { describe, expect, it, vi } from "vitest";

const URL = "https://abcdefgh.supabase.co";
const USER = { id: "0b7e4c1a-1111-4222-8333-944445555666", aud: "authenticated", role: "authenticated", email: "t@example.com" };
const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** A session cookie whose access token expires `inSeconds` from now. */
function cookieFor(inSeconds: number) {
  const session = {
    access_token: "header.payload.signature",
    refresh_token: "refresh",
    token_type: "bearer",
    expires_in: inSeconds,
    expires_at: Math.floor(Date.now() / 1000) + inSeconds,
    user: USER,
  };
  return [{ name: "sb-abcdefgh-auth-token", value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}` }];
}

/** The real client over a fake Supabase: a refresh is refused (the token
 *  was revoked, or the account signed out elsewhere), and /user answers
 *  `userStatus` for the token it is sent. */
function client(cookies: { name: string; value: string }[], userStatus: 200 | 401 = 200) {
  const asked: string[] = [];
  const fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes("/token?grant_type=refresh_token")) {
      asked.push("refresh");
      return json({ error: "invalid_grant", error_description: "Refresh Token Not Found" }, 400);
    }
    if (url.endsWith("/auth/v1/user")) {
      asked.push("user");
      return userStatus === 200 ? json(USER, 200) : json({ code: 401, error_code: "bad_jwt", msg: "invalid JWT" }, 401);
    }
    asked.push(url);
    return json({}, 404);
  });
  const supabase = createServerClient(URL, "anon-key", { global: { fetch }, cookies: { getAll: () => cookies, setAll: () => {} } });
  return { supabase, asked };
}

describe("signed in is getUser()'s answer, whatever the stored session says", () => {
  it("a valid session: signed in, after Supabase confirms the token", async () => {
    const { supabase, asked } = client(cookieFor(3600));
    const { data } = await supabase.auth.getUser();
    expect(data.user?.id).toBe(USER.id);
    expect(asked).toEqual(["user"]);
  });

  it("an expired session whose refresh fails: signed out, and the expired token is never offered", async () => {
    const { supabase, asked } = client(cookieFor(-60));
    const { data } = await supabase.auth.getUser();
    expect(data.user).toBeNull();
    expect(asked).toEqual(["refresh"]);
  });

  it("an unexpired session whose refresh fails: Supabase still decides, from the token itself", async () => {
    // Inside the client's refresh margin, so it tries to refresh first.
    const accepted = client(cookieFor(30), 200);
    // The library's new behaviour: the stored session comes back...
    expect((await accepted.supabase.auth.getSession()).data.session?.access_token).toBe("header.payload.signature");
    expect(accepted.asked).toContain("refresh");
    // ...but Bento's check asks Supabase, which accepts a token that is
    // still valid (it would anyway: an access token can't be revoked).
    expect((await accepted.supabase.auth.getUser()).data.user?.id).toBe(USER.id);
    expect(accepted.asked).toContain("user");

    // A token Supabase refuses is no session, whatever is stored.
    const refused = client(cookieFor(30), 401);
    expect((await refused.supabase.auth.getUser()).data.user).toBeNull();
    expect(refused.asked).toContain("user");
  });

  it("signed out: no user, and no request", async () => {
    const { supabase, asked } = client([]);
    expect((await supabase.auth.getUser()).data.user).toBeNull();
    expect(asked).toEqual([]);
  });
});

/** Every file Bento serves or runs on the server, tests left out. */
function sources(): { file: string; text: string }[] {
  const src = path.join(process.cwd(), "src");
  return readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(tsx?|mjs)$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.includes("__tests__"))
    .map((f) => ({ file: f, text: readFileSync(path.join(src, f), "utf8") }));
}

describe("what Bento's code relies on", () => {
  it("never decides who is signed in from getSession() or getClaims()", () => {
    const calls = sources().filter(({ text }) => /\.auth\.(getSession|getClaims)\(/.test(text)).map(({ file }) => file);
    expect(calls).toEqual([]);
  });

  // supabase-js 2.121 turned passkeys on in the client by default, with no
  // switch to turn them off; whether Supabase accepts one is the project's
  // own Auth setting. Bento offers no passkey sign-in: no page, action or
  // route reaches that part of the client.
  it("offers no passkey or WebAuthn sign-in anywhere", () => {
    const uses = sources().filter(({ text }) => /signInWithPasskey|registerPasskey|\.passkey\b|webauthn|PublicKeyCredential|navigator\.credentials/i.test(text)).map(({ file }) => file);
    expect(uses).toEqual([]);
  });
});
