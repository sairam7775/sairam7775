/** Where to send someone after signing in — only ever a path on this site.
 *
 *  An open redirect off the back of a real sign-in is a credible phishing
 *  vector: /sign-in?next=https://evil.example would land a freshly signed-in
 *  traveller on a look-alike page. "Starts with /" is not enough: "//evil"
 *  and "/\evil" are protocol-relative to a browser, so they leave the site,
 *  and "/.//evil" becomes "//evil" once the dots are worked out. So the
 *  address is worked out here first, and what was checked is what is used. */
export function safeNext(next: unknown, fallback = "/trips"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  // Control characters (a tab or newline inside "/\t/evil") are stripped by
  // URL parsers and can turn a path into a host.
  if (/[\u0000-\u001f\u007f]/.test(next)) return fallback;
  let url: URL;
  try {
    url = new URL(next, HERE);
  } catch {
    return fallback;
  }
  if (url.origin !== HERE || url.pathname.startsWith("//")) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Stands for this site, whatever its address. */
const HERE = "https://bento.invalid";

/** A sign-in or sign-up address that comes back to `next` afterwards. */
export function withNext(page: "/sign-in" | "/sign-up", next: unknown): string {
  const safe = safeNext(next);
  return safe === "/trips" ? page : `${page}?${new URLSearchParams({ next: safe })}`;
}
