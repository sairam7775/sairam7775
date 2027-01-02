/** JR rail passes Bento compares against a trip's own fares (Q7, docs
 *  `60-direction/rail-passes-and-cash.md`). One entry per pass, adult
 *  ordinary car only, each read on its official page on the date in
 *  `checkedOn`. A pass that can't be read on an official page is left out,
 *  never entered with a price from a blog or a reseller.
 *
 *  Left out on 5 December 2026: the JR Kansai Area Pass (1–4 days). JR
 *  West's pass list no longer has it (westjr.co.jp, JR-WEST RAIL PASS and
 *  Other Rail Passes pages) and its old page is gone (404).
 *
 *  Coverage is matched against `Ride.operator`, `Ride.line` and the ride's
 *  station ids from `seed/*.ts`. The JR Miyajima ferry's seed edge is
 *  operator "jr-west", so both JR passes below count it, but only its ¥200
 *  passage: the ¥300 fare to the island includes the ¥100 Miyajima visitor
 *  tax, paid on entering the island, pass or not (the ¥200 ferry back has
 *  none) (jr-miyajimaferry.co.jp/fare/: adult
 *  ¥200 one way, 宮島訪問税 ¥100 extra; the Japan Rail Pass scope page and
 *  the Kansai-Hiroshima pass page both say the tax is still paid; all read
 *  5 December 2026). `MIYAJIMA_FERRY_CAP` matches the edge's line exactly. */

const MIYAJIMA_FERRY_CAP = {
  line: "JR Miyajima Ferry",
  coveredJpy: 200,
  note: "JR Miyajima Ferry: the ¥100 Miyajima visitor tax is still paid with the pass.",
};

export interface PassCoverage {
  operators: string[];
  /** Both ends of a ride must be in this set; absent = anywhere on those operators. */
  stations?: string[];
  /** A ride whose line contains one of these is not covered (e.g. "Nozomi", "Mizuho"). */
  excludeLines?: string[];
  /** A ride whose line contains one of these is uncertain (rule not modelled, e.g. Tobu through trains). */
  uncertainLines?: string[];
  /** The most the pass can pay on an uncertain ride with one end outside
   *  `stations`, by the station at the other end: the fare of the part
   *  inside. Absent = the ride's whole fare. */
  partFares?: Record<string, number>;
  /** A covered ride whose line equals `line` counts at most `coveredJpy` per
   *  ride; `note` is shown only when a ride in the window is cut by it. For a part
   *  of the fare the pass doesn't pay, such as a tax. */
  lineCaps?: { line: string; coveredJpy: number; note: string }[];
}

export interface RailPass {
  id: string;
  /** Groups variants of one pass: "jr-pass", "kansai-hiroshima", … */
  family: string;
  name: string;
  /** What to ask for at a ticket office. */
  nameJa: string;
  /** Consecutive days. */
  days: number;
  /** Adult, ordinary car, yen. */
  priceJpy: number;
  coverage: PassCoverage;
  /** "YYYY-MM-DD": when the price and coverage were read on `source`. */
  checkedOn: string;
  /** The official page. */
  source: string;
  /** Who may buy it, in one plain line, from the official page. */
  eligibility: string;
  /** Plain lines the card shows: rules the check doesn't model. */
  rulesNotModelled: string[];
}

/** A price older than this (from `checkedOn`) turns any verdict into "check". */
export const PASS_RECHECK_DAYS = 365;

/** An estimated fare could be this much either way. */
export const ESTIMATE_MARGIN = 0.1;

// Japan Rail Pass: price from japanrailpass.net/en/purchase/price/ (online
// purchase, ordinary, adult: ¥50,000 / ¥80,000 / ¥100,000; an overseas agency
// charges ¥53,000 / ¥84,000 / ¥105,000). Coverage from /en/about_jrp/route/:
// all JR Group railways, Tokyo Monorail, JR-West Miyajima ferry; no seat on
// a Nozomi or Mizuho without a separate ticket. Eligibility from
// /en/about_jrp/riyou/. All read 5 December 2026.
const JR_PASS_SOURCE = "https://japanrailpass.net/en/purchase/price/";
const JR_PASS_COVERAGE: PassCoverage = {
  operators: ["jr-hokkaido", "jr-east", "jr-central", "jr-west", "jr-shikoku", "jr-kyushu", "tokyo-monorail"],
  excludeLines: ["Nozomi", "Mizuho"],
  lineCaps: [MIYAJIMA_FERRY_CAP],
};
const JR_PASS_ELIGIBILITY = "Visitors from overseas entering Japan as a Temporary Visitor (and some Japanese nationals living abroad), per the official page.";
const JR_PASS_RULES = [
  "Nozomi and Mizuho trains need a separate ticket on top of the pass.",
  "Private railways, and the non-JR part of a JR train running onto one, are extra.",
  "Price is for buying online from the official site; overseas agencies charge more.",
];

function jrPass(days: 7 | 14 | 21, priceJpy: number): RailPass {
  return {
    id: `jr-pass-${days}`,
    family: "jr-pass",
    name: `Japan Rail Pass, ${days} days`,
    nameJa: "ジャパン・レール・パス",
    days,
    priceJpy,
    coverage: JR_PASS_COVERAGE,
    checkedOn: "2026-12-05",
    source: JR_PASS_SOURCE,
    eligibility: JR_PASS_ELIGIBILITY,
    rulesNotModelled: JR_PASS_RULES,
  };
}

export const RAIL_PASSES: RailPass[] = [
  jrPass(7, 50_000),
  jrPass(14, 80_000),
  jrPass(21, 100_000),
  // westjr.co.jp/travel-information/en/tickets-passes/jrwest-rail-pass/kansai_hiroshima/,
  // read 5 December 2026: 5 days, ¥17,000 adult. Valid: the Sanyo Shinkansen
  // Shin-Osaka–Hiroshima (all trains), JR-West limited expresses (Haruka …),
  // rapid and local trains in the area, the JR West Miyajima ferry. Not valid:
  // the Tokaido Shinkansen. Stations: every JR-West station in the seed, all
  // inside the area (Kyoto, Osaka, Kansai Airport, Nara, Himeji, Okayama,
  // Hiroshima, Miyajima). Okayama is one of the page's four areas, on the
  // covered Shinkansen; Fukuyama is on it too, between Okayama and
  // Hiroshima. Onomichi is left out: the page doesn't say the local line
  // past Fukuyama is in the area. Kibitsu is left out: the page doesn't name the Kibi
  // Line and its area map wasn't read, so a ride there is never claimed.
  // Hikone and Maibara: the page's area map draws the line Kyoto – Maibara
  // (read 17 December 2026).
  {
    id: "kansai-hiroshima-5",
    family: "kansai-hiroshima",
    name: "Kansai-Hiroshima Area Pass, 5 days",
    nameJa: "関西・広島エリアパス",
    days: 5,
    priceJpy: 17_000,
    coverage: {
      operators: ["jr-west"],
      stations: [
        "bentencho", "fukuyama", "himeji", "hiroshima", "horyuji", "inari", "kansai-airport", "kyoto", "miyajima-pier", "hikone", "maibara",
        "miyajimaguchi", "nara", "nijo", "okayama", "osaka", "osakajokoen", "saga-arashiyama", "shin-osaka", "tennoji", "tofukuji", "uji",
      ],
      excludeLines: ["Tokaido Shinkansen"],
      // Bento's Kyoto through trains run Kyoto–Shin-Osaka on the Tokaido
      // Shinkansen (not covered) and on into the Sanyo Shinkansen (covered):
      // one fare, partly covered.
      uncertainLines: ["Tokaido–Sanyo Shinkansen"],
      // From Tokyo or Nagoya the pass starts at Shin-Osaka; towards Hakata
      // it ends at Hiroshima. The seeds' own fares for those parts. From
      // Kyoto the whole fare counts: the local train to Shin-Osaka is
      // covered, so all of it can be saved.
      partFares: { himeji: 3220, okayama: 5610, hiroshima: 9890, kyoto: 10_770 },
      lineCaps: [MIYAJIMA_FERRY_CAP],
    },
    checkedOn: "2026-12-05",
    source: "https://www.westjr.co.jp/travel-information/en/tickets-passes/jrwest-rail-pass/kansai_hiroshima/",
    eligibility: "Holders of a foreign passport entering Japan as a Temporary Visitor; Japanese nationals can't use it.",
    rulesNotModelled: [
      "A Shinkansen from Kyoto runs on the Tokaido Shinkansen as far as Shin-Osaka, which the pass doesn't cover.",
      "Reserve seats before boarding; paid seats such as the A-Seat are extra.",
    ],
  },
  // jreast.co.jp/en/multi/pass/tokyowidepass.html, read 5 December 2026: 3
  // consecutive days, ¥16,000 adult. JR East lines, Tokyo Monorail, the Rinkai
  // Line and Fujikyu (and Izu Kyuko, Joshin, the New Shuttle: none in the seed),
  // JR–Tobu through limited expresses; not the Tokaido Shinkansen. Eligibility
  // from /en/multi/pass/purchase.html (no Temporary Visitor requirement for
  // this pass). Stations: every JR East, Tokyo Monorail, Rinkai and Fujikyu station in
  // the seed, all inside the area (Tokyo, Kanagawa, Narita, Utsunomiya, Nikko,
  // Kawaguchiko), except Kawagoe (seed/kawagoe.ts): JR East's pass page refused
  // an automated read on 1 January 2027 and no other official page confirmed
  // the area, so it is left out and no saving is shown for it. Add it once the
  // pass's area map is read. Kusatsu Onsen (seed/kusatsu.ts) is left out the
  // same way: Gunma prefecture's access guide (visit-gunma.jp/en/
  // plan-your-trip/access-guide/how-to-get-to-kusatsu/, updated 28 March
  // 2024, read 1 January 2027) says the Kusatsu-Shima is covered by this
  // pass and the JR EAST Pass, and that the JR EAST Pass, not this one,
  // covers JR Bus Kanto's bus up. Unconfirmed from JR, whose pass pages
  // refuse automated reads, so no saving is shown for Takasaki,
  // Naganohara-Kusatsuguchi or the bus. The Izukyu Line (seed/izu.ts): the
  // page read on 5 December 2026 names Izu Kyuko, so its local trains
  // between its own stations (Ito to Izukyu-Shimoda) count. Nothing read
  // says how far the JR approach is covered, so Atami and JR's Ito Line
  // aren't claimed, and the Odoriko, one fare from Tokyo, is left out
  // (`excludeLines`): counting it would claim the JR part. (Izukyu's own
  // site only advertises the pass.)
  {
    id: "tokyo-wide-3",
    family: "tokyo-wide",
    name: "JR TOKYO Wide Pass, 3 days",
    nameJa: "JR TOKYO Wide Pass",
    days: 3,
    priceJpy: 16_000,
    coverage: {
      operators: ["jr-east", "tokyo-monorail", "rinkai", "fujikyu", "izukyu"],
      stations: [
        "akihabara", "asagaya", "asakusabashi", "ebisu", "fuji-q-highland", "fujisan", "fujisawa", "gotanda", "hamamatsucho", "haneda-t1-t2", "haneda-t3",
        "harajuku", "higashi-nakano", "ichigaya", "iidabashi", "ikebukuro", "ishikawacho", "jr-nikko", "kamakura", "kanda",
        "kannai", "kawaguchiko", "kichijoji", "kinshicho", "kita-kamakura", "koenji", "kokusai-tenjijo", "komagome", "meguro", "mejiro",
        "mitaka", "nakano", "narita-t1", "narita-t2-t3", "negishi", "nippori", "nishi-nippori", "nishi-ogikubo", "ochanomizu",
        "ofuna", "ogikubo", "oimachi", "okachimachi", "okubo", "osaki", "otsuka", "otsuki", "ryogoku", "sakuragicho", "sendagaya",
        "shibuya", "shimbashi", "shimoyoshida", "shin-kiba", "shin-okubo", "shinagawa", "shinagawa-seaside", "shinanomachi", "shinjuku",
        "shinonome", "sugamo", "suidobashi", "tabata", "takadanobaba", "takanawa-gateway", "tamachi", "tennozu-isle",
        "tokyo", "tokyo-teleport", "ueno", "uguisudani", "utsunomiya", "yokohama", "yotsuya", "yoyogi", "yurakucho",
        "ito", "jogasaki-kaigan", "izu-kogen", "kawazu", "izukyu-shimoda",
      ],
      excludeLines: ["Tokaido Shinkansen", "Odoriko"],
    },
    checkedOn: "2026-12-05",
    source: "https://www.jreast.co.jp/en/multi/pass/tokyowidepass.html",
    eligibility: "Holders of a passport issued by a country other than Japan.",
    rulesNotModelled: [
      "Tobu's own limited expresses from Asakusa aren't covered; JR trains running through to Tobu-Nikko are.",
      "Green Car seats and some Fujikyu trains are extra.",
    ],
  },
];
