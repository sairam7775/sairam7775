/** Finding one of the day's places by name, as the traveller types it.
 *  Pure, so "Add a place" filters the list it already has with no request
 *  per key. The match and its ranking are the trip stores' own rules
 *  (`places/name-search.ts`): "kiyomizu" finds Kiyomizu-dera, "todaiji"
 *  Tōdai-ji, "清水" Kiyomizu-dera too. */
import { nameMatch, queryWords, simplifyName, type NamedPlace } from "@/lib/places/name-search";

export { simplifyName };

/** The places matching the query, best first by the shared rules (never by
 *  id: travellers don't type ids), equal ones in the list's own order.
 *  Places already on the day go last. An empty query keeps the list as it
 *  is: it is a list to browse before it is a search. */
export function searchPlaces<T extends NamedPlace & { onDay?: boolean }>(places: T[], query: string): T[] {
  if (!queryWords(query).length) return [...places].sort((a, b) => Number(!!a.onDay) - Number(!!b.onDay));
  const ranked: { p: T; score: number; i: number }[] = [];
  places.forEach((p, i) => {
    const m = nameMatch(p, query, { ids: false });
    if (m) ranked.push({ p, score: m.score, i });
  });
  return ranked.sort((a, b) => Number(!!a.p.onDay) - Number(!!b.p.onDay) || b.score - a.score || a.i - b.i).map((x) => x.p);
}
