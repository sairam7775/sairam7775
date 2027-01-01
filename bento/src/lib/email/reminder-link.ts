import { createHmac, timingSafeEqual } from "node:crypto";
import { serverKey } from "@/lib/auth-config";

/** The stop link in every trip reminder: `/reminders/stop?t=<account>.<sig>`,
 *  signed with a server-only key of its own (`serverKey`), so it works
 *  without signing in and only for the account it was sent to. It can only
 *  turn that account's trip reminders off. It doesn't expire: an old
 *  reminder's link should still work. Changing BENTO_AUTH_SECRET (or the
 *  service-role key it falls back to) makes old links say they don't work;
 *  Settings still works. Server only. */
const key = () => serverKey("bento trip reminders stop link v1");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const sign = (userId: string, k: Buffer) => createHmac("sha256", k).update(userId).digest("base64url");

export function stopToken(userId: string): string | null {
  const k = key();
  return k && UUID.test(userId) ? `${userId}.${sign(userId, k)}` : null;
}

export function stopLink(site: string, userId: string): string | null {
  const token = stopToken(userId);
  return token ? `${site}/reminders/stop?t=${encodeURIComponent(token)}` : null;
}

/** The account a token is for, or null for anything not signed by this key. */
export function readStopToken(token: string | null | undefined): string | null {
  const k = key();
  if (!k || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  const userId = token.slice(0, dot);
  if (dot < 0 || !UUID.test(userId)) return null;
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(userId, k));
  return given.length === expected.length && timingSafeEqual(given, expected) ? userId : null;
}
