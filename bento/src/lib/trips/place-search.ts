/** Finding one of the day's places by name, as the traveller types it.
 *  Pure, so "Add a place" filters the list it already has with no request
 *  per key. The match and its ranking are the trip stores' own rules
 *  (`places/name-search.ts`): "kiyomizu" finds Kiyomizu-dera, "todaiji"
 *  Tōdai-ji, "清水" Kiyomizu-dera too. */
import { matchAll, queryWords, simplifyName, type NamedPlace } from "@/lib/places/name-search";

export { simplifyName };

/** The places matching the query, best first by the shared rules (never by
 *  id: travellers don't type ids), equal ones in the list's own order.
 *  Places already on the day go last. An empty query keeps the list as it
 *  is: it is a list to browse before it is a search. */
export function searchPlaces<T extends NamedPlace & { onDay?: boolean }>(places: T[], query: string): T[] {
  if (!queryWords(query).length) return [...places].sort((a, b) => Number(!!a.onDay) - Number(!!b.onDay));
  const order = new Map(places.map((p, i) => [p, i]));
  return matchAll(places, query, { ids: false })
    .sort((a, b) => Number(!!a.p.onDay) - Number(!!b.p.onDay) || b.m.score - a.m.score || order.get(a.p)! - order.get(b.p)!)
    .map((x) => x.p);
}
