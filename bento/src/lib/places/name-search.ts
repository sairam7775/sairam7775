/** The one set of rules for finding a place by name. Both trip stores use
 *  it (`MemoryStore` on its seed lists; `SupabaseStore` on the names it
 *  reads from `places_public`, so no matching happens in SQL), and so does
 *  "Add a place" on the list it already has. `name-search.contract.test.ts`
 *  runs the same cases against both stores.
 *
 *  - Names are compared simplified: accents and macrons gone ("Sensō-ji" is
 *    "Senso-ji"), case, width, hyphens, spaces and punctuation ignored
 *    ("Kiyomizudera", "kiyomizu dera"). Kana keep their voicing marks.
 *  - A place matches when the query is its id, or every word of the query
 *    is in its English name, its Japanese name or its id, in any order.
 *  - Best first: its id, its whole name, a name starting with the query, a
 *    name holding the query whole where a word starts with it, one holding
 *    it whole anywhere, then the query's words apart ("Namba Shrine" in
 *    "Namba Yasaka Shrine": a match for a list, never enough to pick one).
 *  - An empty query matches nothing. Pure, and safe in the browser. */

/** Lower case, accents and punctuation gone, no spaces. NFKD splits an
 *  accent from its letter and full-width letters to plain ones; the Latin
 *  accents are dropped, then NFC puts a kana's voicing mark back. */
export function simplifyName(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

export interface NamedPlace {
  id: string;
  name: string;
  nameJa?: string | null;
}

/** The query's words, simplified, empty ones dropped. */
export function queryWords(query: string): string[] {
  return query.split(/\s+/).map(simplifyName).filter(Boolean);
}

/** The rank of a match with the query's words apart (see `nameRank`). */
export const WORDS_APART = 5;

/** How well a place answers the query, lower is better: 0 its id, 1 its
 *  whole name, 2 a name starting with the query, 3 the query whole in a
 *  name where a word starts with it, 4 the query whole anywhere in a name or
 *  the id, `WORDS_APART` every word somewhere. `null`: no match. */
export function nameRank(p: NamedPlace, query: string): number | null {
  const q = query.trim().toLowerCase();
  if (q && q === p.id.toLowerCase()) return 0;
  const words = queryWords(query);
  if (!words.length) return null;
  const name = simplifyName(p.name);
  const ja = p.nameJa ? simplifyName(p.nameJa) : "";
  const hay = `${name} ${ja} ${simplifyName(p.id)}`;
  if (!words.every((w) => hay.includes(w))) return null;
  const whole = words.join("");
  if (name === whole || ja === whole) return 1;
  if (name.startsWith(whole) || (ja && ja.startsWith(whole))) return 2;
  if (!hay.includes(whole)) return WORDS_APART;
  if (p.name.split(/[\s\-–&,()/]+/).some((w) => simplifyName(w).startsWith(words[0]))) return 3;
  return 4;
}

/** At most this many places answer a store's search. */
export const SEARCH_LIMIT = 8;

/** A store's search: the matching places best first, then by signature
 *  (highest first), then by id, so the order never depends on how the
 *  list arrived. */
export function findByName<T extends NamedPlace & { signature: number }>(places: T[], query: string, limit = SEARCH_LIMIT): T[] {
  const ranked: { p: T; rank: number }[] = [];
  for (const p of places) {
    const rank = nameRank(p, query);
    if (rank !== null) ranked.push({ p, rank });
  }
  return ranked
    .sort((a, b) => a.rank - b.rank || b.p.signature - a.p.signature || (a.p.id < b.p.id ? -1 : a.p.id > b.p.id ? 1 : 0))
    .slice(0, limit)
    .map((x) => x.p);
}
