import { headers } from "next/headers";
import { redirect } from "next/navigation";

/** For an action that stays on its page: after a success, an earlier
 *  failure's `?error=` would still be in the address, and its words on
 *  screen. Goes to the same address without it; does nothing when there is
 *  none. `page` is where the action is used, or the start of it. */
export async function clearError(page: string): Promise<void> {
  const from = (await headers()).get("referer");
  if (!from || !URL.canParse(from)) return;
  const { pathname, searchParams } = new URL(from);
  if ((pathname !== page && !pathname.startsWith(`${page}/`)) || !searchParams.has("error")) return;
  searchParams.delete("error");
  redirect(pathname + (searchParams.size ? `?${searchParams}` : ""));
}
