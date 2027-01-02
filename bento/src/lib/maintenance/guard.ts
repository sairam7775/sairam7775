import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { copy } from "@/copy";
import { safeNext } from "@/lib/safe-next";
import { maintenanceJson } from "./respond";
import { maintenanceLevel } from "./switches";

/** The one guard every server action and route handler that writes goes
 *  through (`guard-coverage.test.ts` fails on one that doesn't), called
 *  first, before any read or write. It reads only the environment, so it
 *  answers at once even when the database is down.
 *
 *  Two strengths:
 *  - "paused": refused while read-only or down. Everything that writes a
 *    traveller's data or spends on the model.
 *  - "down": refused only while down. Signing in and the one-time age
 *    question, which a read-only site still needs so plans can be opened,
 *    and reads that need the database.
 *
 *  A few actions only set a cookie and need no guard; the test lists them. */

type Strength = "paused" | "down";

function refused(strength: Strength): boolean {
  const level = maintenanceLevel();
  return level === "down" || (strength === "paused" && level === "readonly");
}

/** For an action that answers with a value: the sentence to show, or null
 *  to carry on. */
export function pausedMessage(strength: Strength = "paused"): string | null {
  return refused(strength) ? copy.maintenance.paused : null;
}

/** For a form action that answers by sending the traveller somewhere: back
 *  to the page the form was on (`back`, else the page that posted it), with
 *  the sentence as its `?error`. While down, to the home page instead: a
 *  server action's redirect draws its page past the proxy, and every other
 *  page would ask the database. */
export async function refuseWhilePaused({ back, strength = "paused", message = copy.maintenance.paused }: { back?: string; strength?: Strength; message?: string } = {}): Promise<void> {
  if (!refused(strength)) return;
  if (maintenanceLevel() === "down") redirect("/");
  const to = new URL(safeNext(back ?? (await postedFrom()), "/"), "https://bento.invalid");
  to.searchParams.set("error", message);
  redirect(to.pathname + to.search);
}

/** The path (and query) of the page a form was posted from. */
async function postedFrom(): Promise<string> {
  const referer = (await headers()).get("referer");
  if (!referer) return "/";
  try {
    const url = new URL(referer);
    url.searchParams.delete("error");
    return url.pathname + url.search;
  } catch {
    return "/";
  }
}

/** For a route handler: the 503 JSON answer while refused, or null. */
export function pausedRoute(path: string, strength: Strength = "paused"): Response | null {
  return refused(strength) ? maintenanceJson(maintenanceLevel(), path) : null;
}
