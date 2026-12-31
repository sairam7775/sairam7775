/** The one set of rules for finding a place by name. Both trip stores use
 *  it (`MemoryStore` on its seed lists; `SupabaseStore` on the names it
 *  reads from `places_public`, so no matching happens in SQL), and so do
 *  "Add a place", `place_background` and `route_between`.
 *  `name-search.contract.test.ts` runs the same cases against both stores.
 *
 *  - Names are compared simplified: accents and macrons gone ("Sensō-ji" is
 *    "Senso-ji"), case and width ignored, apostrophes dropped. Kana keep
 *    their voicing marks.
 *  - An English name is a list of words (split at spaces, hyphens and other
 *    punctuation). A query word matches from the start of one of them and
 *    may run on into the next ones ("kiyomizudera" is Kiyomizu-dera,
 *    "kiyomizu" its first word), never from inside a word ("kyoto" is not
 *    in "Tokyo Tower"). A Japanese name has no words: a query word in
 *    Japanese matches anywhere in it.
 *  - A word naming a kind of place ("castle", "寺", "shrine") matches every
 *    place of that category, so "Kiyomizu Temple" is Kiyomizu-dera.
 *  - Ids are matched only whole, by the trip stores, never as text: "kyt"
 *    is no Kyoto place, and an id finds that place alone. "Add a place"
 *    doesn't match ids at all.
 *  - Query words split where a name's do: hyphens, commas, 、 and ・
 *    ("Kiyomizu-Temple", "奈良、東大寺"); a word may still run several of a
 *    name's words together ("Kiyomizudera"). The query is also read with its
 *    hyphens joined, and with an ending written apart joined back
 *    ("Kenroku-en", "Arashi yama"), and the best reading counts.
 *  - A city's name (English or Japanese) at the start or end of the query is
 *    a hint: the rest is matched as the name, in that city ("Todai-ji
 *    Nara", "東大寺 奈良"). The whole query is matched too, so a name holding
 *    a city's name ("Kyoto Tower", "Nara Park") is still itself. A caller's
 *    own city filter wins over the hint.
 *  - A Japanese match at the start of the name ranks far above one inside
 *    it, and an inside match of two characters or fewer is dropped when any
 *    place starts with the query ("京都" is not in 東京都庁).
 *  - Every word of the query must match. Best first: the id, the whole name,
 *    then by how well the words match (a whole word or a kind beats a name's
 *    start, which beats another word's start) with the place's signature
 *    added, so a well-known place of the kind comes first; then by id.
 *  - An empty query matches nothing. Pure, and safe in the browser. */

/** Lower case, accents, apostrophes and punctuation gone, no spaces. NFKD
 *  splits an accent from its letter and full-width letters to plain ones;
 *  the Latin accents are dropped, then NFC puts a kana's voicing mark back. */
export function simplifyName(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

/** A name's words, simplified: split at anything but a letter, a digit or
 *  an apostrophe ("Philosopher's Path" is "philosophers", "path"). */
export function nameWords(name: string): string[] {
  return name.split(/[^\p{L}\p{N}\p{M}'’]+/u).map(simplifyName).filter(Boolean);
}

/** The query's words, split as a name's are (spaces, hyphens, commas,
 *  、 and ・, full-width forms too), simplified, empty ones dropped. A
 *  word may still be several of a name's run together ("Kiyomizudera"). */
export function queryWords(query: string): string[] {
  return nameWords(query.normalize("NFKC"));
}

/** Endings a record often joins to its word ("Kenrokuen", "Arashiyama")
 *  that a visitor writes apart ("Kenroku-en", "Arashi yama"). */
const ENDINGS = new Set(["en", "ji", "in", "jo", "gu", "ko", "dera", "taisha", "jinja", "koen", "dori", "bashi", "yama"]);

/** The ways to read the query's words, each tried and the best match
 *  kept: split at every break; with its hyphens joined ("Kenroku-en" is
 *  "kenrokuen"); with an ending set apart joined back to the word before. */
function wordReadings(query: string): string[][] {
  const split = queryWords(query);
  const hyphensJoined = query.normalize("NFKC").split(/[\s,，、・]+/).map(simplifyName).filter(Boolean);
  const endingsJoined: string[] = [];
  for (const w of split) {
    if (ENDINGS.has(w) && endingsJoined.length) endingsJoined[endingsJoined.length - 1] += w;
    else endingsJoined.push(w);
  }
  const seen = new Set<string>();
  return [split, hyphensJoined, endingsJoined].filter((r) => r.length && !seen.has(r.join("|")) && seen.add(r.join("|")));
}

/** The better of two matches: the higher score, then one that names the place. */
function better(a: NameMatch | null, b: NameMatch | null): NameMatch | null {
  if (!a) return b;
  if (!b) return a;
  return b.score > a.score || (b.score === a.score && b.whole && !a.whole) ? b : a;
}

/** Words that name a kind of place, simplified, by the category they mean
 *  (the categories in `seed/types.ts`). */
const KIND_WORDS: Record<string, string> = Object.fromEntries(
  Object.entries({
    castle: ["castle", "castles", "jo", "城"],
    temple: ["temple", "temples", "ji", "dera", "tera", "寺"],
    shrine: ["shrine", "shrines", "jinja", "jingu", "taisha", "tenmangu", "神社", "神宮", "大社", "神"],
    garden: ["garden", "gardens", "teien", "庭園"],
    park: ["park", "parks", "koen", "公園"],
    museum: ["museum", "museums", "美術館", "博物館"],
    market: ["market", "markets", "ichiba", "市場"],
    onsen: ["onsen", "温泉"],
    aquarium: ["aquarium", "水族館"],
    viewpoint: ["viewpoint", "observatory", "展望台"],
    hike: ["hike", "hiking", "trail"],
    island: ["island", "島"],
    memorial: ["memorial"],
  }).flatMap(([category, words]) => words.map((w) => [w, category])),
);

/** Kind words in romanised Japanese, which records spell in the name
 *  ("Kasuga Taisha", "Kinkaku-ji"): typed, they prefer a place whose name
 *  holds them literally. A generic word ("shrine", "temple") fits a place
 *  the same whether its name spells it or only its kind does. */
const SPECIFIC_KINDS = new Set(["taisha", "jingu", "jinja", "tenmangu", "dera", "tera", "ji", "jo", "koen", "teien", "ichiba"]);

/** The category a kind word means, or undefined. */
export function kindOf(word: string): string | undefined {
  return KIND_WORDS[word];
}

/** A kind word in romanised Japanese (see `SPECIFIC_KINDS`). */
export function isSpecificKind(word: string): boolean {
  return SPECIFIC_KINDS.has(word);
}

/** How well a word matches: a whole word (or run of words) or a kind, the
 *  start of the name, the start of another word, inside a Japanese name
 *  (below every other match, whatever the signature). */
const WHOLE = 1;
const NAME_START = 0.6;
const WORD_START = 0.3;
const JA_INSIDE = -1;
/** Taken off a match that needed a place's kind for a romanised Japanese
 *  kind word its name doesn't spell: more than any signature, so "Inari
 *  Taisha" lists Fushimi Inari Taisha before Sanko Inari Shrine. */
const SPECIFIC_ASSIST = 1;

export interface NamedPlace {
  id: string;
  cityId?: string;
  name: string;
  nameJa?: string | null;
  category?: string;
  signature?: number;
}

export interface NameMatch {
  /** Higher is better: 100 the id, 10 + signature the whole name, else how
   *  well the weakest word matched plus the signature. */
  score: number;
  /** The id or the whole name (English or Japanese), simplified. */
  exact: boolean;
  /** Exact, or the query's words in the name are a run of its whole words,
   *  with any kind word the name doesn't spell out matching its category:
   *  enough to name this place, not only to list it ("Inari" is Fushimi
   *  Inari Taisha, "Kiyomizu Temple" Kiyomizu-dera; "Namba Shrine" is not
   *  Namba Yasaka Shrine, and a kind alone names nothing). */
  whole: boolean;
  /** Matched only by two characters or fewer inside its Japanese name. */
  shortInside: boolean;
  /** Every word that matched is a kind ("castle", "Taisha"), perhaps with a
   *  city: the query lists places of a kind, it names none of them. */
  kindOnly: boolean;
  /** Every romanised Japanese kind word typed is spelt in the name. */
  inName: boolean;
  /** Every word that is no kind word is a whole word (or run) of the name. */
  namesWhole: boolean;
  /** The words typed are the name's leading whole words (or all of them),
   *  and not kind words alone: "nara park" leads "Nara Park & the deer".
   *  The one place a query leads is the one it means. */
  leading: boolean;
  /** The English name holds every word typed as whole words (or runs),
   *  anywhere in it: "Hiroshima Peace Memorial Museum" holds "hiroshima
   *  museum". Another place holding them stops the one they lead from
   *  being picked alone. */
  holdsAll: boolean;
}

/** A city a query may name beside the place. */
export interface CityName {
  id: string;
  name: string;
  nameJa?: string | null;
}

/** How well one query word matches the English name's words. */
function wordFit(word: string, words: string[]): number {
  let best = 0;
  for (let i = 0; i < words.length && best < WHOLE; i++) {
    let run = "";
    for (let j = i; j < words.length; j++) {
      run += words[j];
      if (run === word) return WHOLE;
      if (run.startsWith(word)) {
        best = Math.max(best, i === 0 ? NAME_START : WORD_START);
        break;
      }
      if (!word.startsWith(run)) break;
    }
  }
  return best;
}

/** How well one query word matches the Japanese name: whole, its start, or
 *  anywhere in it. */
function jaFit(word: string, ja: string): number {
  if (!ja) return 0;
  return ja === word ? WHOLE : ja.startsWith(word) ? NAME_START : ja.includes(word) ? JA_INSIDE : 0;
}

/** How a place matches the query, or `null`. `ids: false` never matches an
 *  id ("Add a place": travellers don't type ids). */
export function nameMatch(p: NamedPlace, query: string, opts: { ids?: boolean } = {}): NameMatch | null {
  const q = query.trim().toLowerCase();
  if (opts.ids !== false && q && q === p.id.toLowerCase()) return { score: 100, exact: true, whole: true, shortInside: false, kindOnly: false, inName: true, namesWhole: true, leading: true, holdsAll: true };
  let best: NameMatch | null = null;
  let leading = false;
  let holdsAll = false;
  for (const words of wordReadings(query)) {
    const m = wordsMatch(p, words);
    best = better(best, m);
    leading ||= m?.leading ?? false;
    holdsAll ||= m?.holdsAll ?? false;
  }
  return best && { ...best, leading, holdsAll };
}

function wordsMatch(p: NamedPlace, words: string[]): NameMatch | null {
  if (!words.length) return null;
  const own = nameWords(p.name);
  const ja = p.nameJa ? simplifyName(p.nameJa) : "";
  const signature = p.signature ?? 0;
  const joined = words.join("");
  if (joined === own.join("") || joined === ja) return { score: 10 + signature, exact: true, whole: true, shortInside: false, kindOnly: false, inName: true, namesWhole: true, leading: true, holdsAll: true };
  let weakest = WHOLE;
  let shortInside = false;
  let namesWhole = true;
  let specificByKind = false;
  const spelt: string[] = [];
  for (const w of words) {
    const byWord = wordFit(w, own);
    const byJa = jaFit(w, ja);
    // 0 is no match; an inside match is below zero, so only a real match beats it.
    const text = byWord > 0 || byJa > 0 ? Math.max(byWord, byJa) : byJa;
    const kind = p.category && KIND_WORDS[w] === p.category ? WHOLE : 0;
    const fit = kind === WHOLE ? WHOLE : text;
    if (fit === 0) return null;
    if (text !== 0) spelt.push(w);
    if (KIND_WORDS[w] === undefined && text !== WHOLE) namesWhole = false;
    if (SPECIFIC_KINDS.has(w) && text === 0) specificByKind = true;
    if (fit === JA_INSIDE && [...w].length <= 2) shortInside = true;
    weakest = Math.min(weakest, fit);
  }
  // A kind word in the name ("Castle" in "Nijo Castle") doesn't tell it
  // from the other places of its kind: naming one needs another word.
  const kindOnly = words.every((w) => KIND_WORDS[w] !== undefined);
  const whole = !kindOnly && wordFit(spelt.join(""), own) === WHOLE;
  // The whole name, or a bracketed name inside it or the name without it
  // ("Tamamo Park (Takamatsu Castle)" is also "Takamatsu Castle"), leads
  // with the words typed; a Japanese name, or its bracketed part, with the
  // text typed ("伏見稲荷"), never a trailing part.
  const japanese = CJK.test(joined);
  const leads = (ws: string[]) => ws.some((_w, k) => ws.slice(0, k + 1).join("") === joined);
  // Two characters are enough with a kanji in them (伏見, 清水); kana alone
  // need three ("なら" is as much the city as anything that starts with it).
  const longEnough = [...joined].length >= (/\p{Script=Han}/u.test(joined) ? 2 : 3);
  const leadsJa = japanese && longEnough && namesOf(p.nameJa ?? "").some((n) => simplifyName(n).startsWith(joined));
  const leading = !kindOnly && (namesOf(p.name).some((n) => leads(nameWords(n))) || leadsJa);
  const holdsAll = words.every((w) => wordFit(w, own) === WHOLE) || (japanese && ja.includes(joined));
  return { score: weakest + signature - (specificByKind ? SPECIFIC_ASSIST : 0), exact: false, whole, shortInside, kindOnly, inName: !specificByKind, namesWhole, leading, holdsAll };
}

/** The city a query names at its start or end, and the words left: the
 *  longest name that leaves at least one word. */
function cityHint(words: string[], cities: CityName[]): { cityId: string; rest: string[] } | null {
  let best: { cityId: string; rest: string[]; size: number } | null = null;
  for (const c of cities) {
    for (const key of [simplifyName(c.name), c.nameJa ? simplifyName(c.nameJa) : ""]) {
      if (!key) continue;
      for (let n = 1; n < words.length; n++) {
        if (words.slice(0, n).join("") === key && (!best || n > best.size)) best = { cityId: c.id, rest: words.slice(n), size: n };
        if (words.slice(-n).join("") === key && (!best || n > best.size)) best = { cityId: c.id, rest: words.slice(0, -n), size: n };
      }
    }
  }
  return best && { cityId: best.cityId, rest: best.rest };
}

/** The query is a city's name and kind words only ("Kyoto Castle",
 *  "広島 神社"): it lists that city's places of the kind, it names none. */
export function cityAndKind(query: string, cities: CityName[]): boolean {
  return wordReadings(query).some((words) => {
    const hint = cityHint(words, cities);
    return hint !== null && hint.rest.every((w) => KIND_WORDS[w] !== undefined);
  });
}

/** Every place that matches, with how: by the whole query, or by the rest
 *  of it in the city the query names (the better of the two). A short
 *  inside match goes when another place matched better. */
export function matchAll<T extends NamedPlace>(places: T[], query: string, opts: { ids?: boolean; cities?: CityName[]; keepShortInside?: boolean } = {}): { p: T; m: NameMatch }[] {
  const hints = wordReadings(query).map((words) => cityHint(words, opts.cities ?? [])).filter((h) => h !== null);
  const out: { p: T; m: NameMatch }[] = [];
  for (const p of places) {
    let m = nameMatch(p, query, opts);
    for (const hint of hints) {
      if (p.cityId !== hint.cityId) continue;
      const inCity = wordsMatch(p, hint.rest);
      // What leads is the whole query, not the words left beside a city.
      m = better(m, inCity && { ...inCity, leading: false, holdsAll: false });
    }
    if (m) out.push({ p, m });
  }
  return opts.keepShortInside ? out : dropShortInside(out);
}

/** Without the short inside matches, when another place matched better. */
export function dropShortInside<T extends { m: NameMatch }>(matches: T[]): T[] {
  return matches.some((x) => !x.m.shortInside) ? matches.filter((x) => !x.m.shortInside) : matches;
}

/** The one match whose name starts with the words typed, when no other
 *  match's name holds every word typed: the place the words mean. */
export function soleLeader<T extends { m: NameMatch }>(matches: T[]): T | undefined {
  const leaders = matches.filter((x) => x.m.leading);
  if (leaders.length !== 1) return undefined;
  return matches.some((x) => x !== leaders[0] && x.m.holdsAll) ? undefined : leaders[0];
}

/** Kana and kanji. */
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

/** A name and the names inside it: what its brackets hold, and the name
 *  without them ("Tamamo Park (Takamatsu Castle)", "玉藻公園（高松城跡）"). */
function namesOf(name: string): string[] {
  if (!name) return [];
  const inside = [...name.matchAll(/[(（]([^)）]+)[)）]/g)].map((m) => m[1]);
  return inside.length ? [name, name.replace(/\s*[(（][^)）]*[)）]\s*/g, " ").trim(), ...inside] : [name];
}

/** At most this many places answer a store's search. */
export const SEARCH_LIMIT = 8;

/** A store's search: the matching places best first (see `nameMatch`),
 *  then by id, so the order never depends on how the list arrived.
 *  `cities`: the ones a query may name beside the place. */
export function findByName<T extends NamedPlace>(places: T[], query: string, cities: CityName[] = [], limit = SEARCH_LIMIT): T[] {
  // An id is that place alone.
  const id = query.trim().toLowerCase();
  const byId = places.find((p) => p.id.toLowerCase() === id);
  if (byId) return [byId];
  // Every match counts against a leader, the short inside ones too
  // (新薬師寺 holds 薬師); they are left out of the list itself.
  const all = matchAll(places, query, { cities, keepShortInside: true });
  const ranked = dropShortInside(all).sort((a, b) => b.m.score - a.m.score || (a.p.id < b.p.id ? -1 : a.p.id > b.p.id ? 1 : 0));
  // The one place whose name starts with the words typed comes first,
  // unless another place's name holds every word too.
  const leader = soleLeader(all);
  if (leader && !ranked.some((x) => x.m.exact)) ranked.unshift(...ranked.splice(ranked.indexOf(leader), 1));
  return ranked.slice(0, limit).map((x) => x.p);
}
