/** Finding one of the day's places by name, as the traveller types it.
 *  Pure, so "Add a place" filters the list it already has with no request
 *  per key. The match and its ranking are the trip stores' own rules
 *  (`places/name-search.ts`): "kiyomizu" finds Kiyomizu-dera, "todaiji"
 *  Tōdai-ji, "清水" Kiyomizu-dera too. */
import { nameRank, queryWords, simplifyName, type NamedPlace } from "@/lib/places/name-search";

export { simplifyName };

/** The places matching the query, best first by the shared rank, each rank
 *  in the list's own order. Places already on the day go last. An empty
 *  query keeps the list as it is: it is a list to browse before it is a
 *  search. */
export function searchPlaces<T extends NamedPlace & { onDay?: boolean }>(places: T[], query: string): T[] {
  if (!queryWords(query).length) return [...places].sort((a, b) => Number(!!a.onDay) - Number(!!b.onDay));
  const ranked: { p: T; rank: number; i: number }[] = [];
  places.forEach((p, i) => {
    const rank = nameRank(p, query);
    if (rank !== null) ranked.push({ p, rank: (p.onDay ? 10 : 0) + rank, i });
  });
  return ranked.sort((a, b) => a.rank - b.rank || a.i - b.i).map((x) => x.p);
}
