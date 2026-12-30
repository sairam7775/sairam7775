/** A trip's own row, null when there is no such trip (or it isn't theirs:
 *  RLS answers nothing), so the page is a 404. A read that failed is thrown,
 *  to the page that offers a retry: a slow moment must never look like a
 *  trip that's gone. An address whose id isn't an id at all (22P02) is no trip. */
export function foundTrip<T>(read: { data: T | null; error: { code?: string } | null }): T | null {
  if (read.error && read.error.code !== "22P02") throw read.error;
  return read.data;
}
