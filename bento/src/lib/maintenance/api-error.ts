/** The sentence to show for an API call that didn't answer with its result:
 *  the emergency switch's own line when the answer is `error: "maintenance"`
 *  (respond.ts), else the route's sentence, else `fallback`. Plain: the
 *  browser uses it. */
export function apiErrorMessage(body: unknown, fallback: string): string {
  const b = (body ?? {}) as { error?: unknown; message?: unknown };
  if (b.error === "maintenance") return typeof b.message === "string" && b.message ? b.message : fallback;
  return typeof b.error === "string" && b.error ? b.error : fallback;
}
