/** Adult IC fare by distance band, JPY, per operator.
 *
 *  Seed values (spec §10) — the shape is right, the numbers need verifying
 *  against each operator's published table before launch. Bands are
 *  [inclusive upper km, fare]; a ride past the last band is unpriced
 *  (null), never charged the last band. */
const BANDS: Record<string, [number, number][]> = {
  "jr-west": [
    [3, 150], [6, 190], [10, 200], [15, 240], [20, 330], [25, 420], [30, 510],
    [35, 590], [40, 680], [45, 770], [50, 860], [60, 990], [70, 1170],
    [80, 1340], [90, 1520], [100, 1690],
  ],
  kintetsu: [
    [3, 180], [6, 240], [10, 300], [14, 360], [18, 430], [22, 490], [26, 560],
    [30, 620], [35, 690], [40, 760], [45, 830], [50, 910],
  ],
  /** Keihan Line, from 1 October 2025 (keihan.co.jp, traffic/unchinkaitei_2025/
   *  pdf/sinsei_untin_2503.pdf, read 30 December 2026). A part km counts as a
   *  whole one. IC fares are the same. A ride that uses Sanjo – Demachiyanagi
   *  costs ¥60 more: see THROUGH_FARES. */
  keihan: [
    [3, 180], [7, 240], [12, 320], [17, 360], [22, 400], [28, 420], [34, 440],
    [40, 460], [46, 480], [52, 490], [54, 500],
  ],
  "kyoto-subway": [[3, 220], [7, 260], [11, 290], [15, 330], [20, 360]],
  // By the shortest way, whatever way is ridden: see THROUGH_FARES. ¥340 is
  // the top fare, with no upper limit; 60 km is past any ride on it.
  "nagoya-subway": [[3, 210], [7, 240], [11, 270], [15, 310], [60, 340]],
  "osaka-metro": [[3, 190], [7, 240], [13, 290], [19, 340], [25, 390]],
  nankai: [[3, 160], [6, 200], [10, 260], [15, 310], [20, 370], [30, 470], [40, 590], [50, 700]],
  /** Tokyo, IC fares checked on the operators' pages, October 2026. They
   *  include the barrier-free surcharge; a Metro–Toei change is charged as
   *  two runs (the ¥70 through discount is not modelled). */
  "tokyo-metro": [[6, 178], [11, 209], [19, 252], [27, 293], [40, 324]],
  "toei-subway": [[4, 178], [9, 220], [15, 272], [21, 325], [27, 377], [46, 430]],
  rinkai: [[3, 210], [6, 272], [9, 335], [13, 398]],
  /** JR East trunk lines (幹線), IC fares from 14 March 2026, when the
   *  cheaper Yamanote and Tokyo-area tables were folded into this one, so
   *  it covers every JR East ride in the Tokyo and Kanagawa seeds. JR
   *  East's own pages refuse automated reads, so: the ticket fares per band
   *  from jr-group.jp/higashinihon-fare/ ("2026年3月改定"), and the IC fare
   *  of each band (a few yen less) from published IC fares from Tokyo,
   *  tairayukiblog.hatenablog.jp (2026-01-11 and 2026-01-21, e.g. Yokohama
   *  528, Kamakura 1,034, Hiratsuka 1,221, Narita Airport 1,408, Kimitsu
   *  1,595, Yorii 1,782); each matches its ticket band. Read November 2026.
   *  Fractional km round up, as JR's do (bandFare's inclusive upper km).
   *  Not modelled, so a figure can be a little off:
   *  - JR East kept 12 special-fare sections after March 2026, not named in
   *    the sources found, so a pair such as Tokyo–Yokohama may differ
   *    (Tokyo–Odawara is one such fare);
   *  - in the Tokyo area JR charges by the shortest route, while Bento sums
   *    the km actually ridden;
   *  - limited express charges: the Narita Express carries its whole fare on
   *    its edges, so a JR ride onto it is priced as two tickets (slightly
   *    high).
   *  A ride past 100 km is unpriced. */
  "jr-east": [
    [3, 155], [6, 199], [10, 209], [15, 253], [20, 341], [25, 440], [30, 528],
    [35, 616], [40, 715], [45, 803], [50, 902], [60, 1034], [70, 1221],
    [80, 1408], [90, 1595], [100, 1782],
  ],
  /** Kanagawa (Yokohama and Kamakura), from the operators' own fare pages,
   *  November 2026. Each band table reproduces every station pair of the
   *  operator's published table, using ja.wikipedia's operating km.
   *  Minatomirai Line: IC fares (¥200 / ¥230 by ticket), 2023-03-18 table at
   *  mm21railway.co.jp/info/ticket.html; the ¥20 change discount with some
   *  Tokyu, Keikyu and Sotetsu stations is not modelled. Enoden: the one fare
   *  enoden.co.jp/train/fare/ publishes. JR East, Tokyu and Keikyu Bus have
   *  no table. The Blue Line and city bus rides carry exact fares on their
   *  edges in seed/kanagawa.ts. */
  minatomirai: [[3, 193], [5, 224]],
  /** Yui Rail (Okinawa Monorail), adult ticket by the km between stations,
   *  from the fare tables on yui-rail.co.jp's station pages (read 23 December
   *  2026): every pair between Naha Airport and Shuri checked. */
  "yui-rail": [[3, 250], [6, 290], [9, 320], [13, 360], [17, 390]],
  enoden: [[2, 200], [4, 220], [7, 260], [10, 310]],
  /** Hakone, from hakonenavi.jp, November 2026. Hakone Tozan Train between
   *  the three stations seeded (Hakone-Yumoto, Chokoku-no-Mori, Gora), from
   *  the Tozan fare table (hakone-tozan_fee_260730.pdf): ¥460 from Yumoto to
   *  either, ¥160 between the two. That table is not by distance, so this
   *  band holds only for those three. Odawara – Yumoto and the cable car
   *  carry exact fares on their edges in seed/hakone.ts. Hakone Ropeway: one
   *  flat adult fare of ¥2,000 for any section since 1 October 2025, so the
   *  two sections ridden together cost one fare. */
  "hakone-tozan": [[1, 160], [9, 460]],
  "hakone-ropeway": [[999, 2000]],
  /** Fujikyu Line, IC fares from the operator's own table
   *  (fujikyu-railway.jp/fare/, read December 2026). It is nearly by
   *  distance but not quite, so this band holds only between the stations
   *  seeded in seed/fuji.ts. The Fuji Excursion carries its own fares. */
  fujikyu: [[1.6, 173], [3.9, 224], [5.5, 305], [21.1, 977], [23.6, 1039], [25, 1100], [26.6, 1161]],
  /** Fukuoka City Subway, by distance: ¥210 to 3 km, ¥260 to 7 km, ¥300 to
   *  11 km (subway.city.fukuoka.lg.jp/fare/futuken/, read December 2026). IC
   *  fares are the same. Nothing seeded is farther apart than 11 km. */
  "fukuoka-subway": [[3, 210], [7, 260], [11, 300]],
  /** Nishitetsu's trains, from the table in force from 1 April 2026
   *  (nishitetsu.jp, 2026_unchin-kaitei-ninka): by whole km, a part km
   *  rounding up, as the bands' inclusive upper km do. Tenjin – Dazaifu,
   *  17.6 km, ¥480. */
  nishitetsu: [[3, 180], [6, 240], [9, 300], [13, 360], [17, 420], [21, 480]],
  /** Flat fares. */
  hiroden: [[999, 240]],
  "kyoto-bus": [[999, 230]],
  "hokutetsu-bus": [[999, 220]],
  /** Nagasaki's trams: ¥150 a ride, a change by IC card counted as one
   *  (japan-guide.com, e4410, read December 2026). With cash a change pays
   *  again: the tram edges' note says so. */
  "nagasaki-tram": [[999, 150]],
  /** Kumamoto's trams: ¥200 a ride (japan-guide.com, e4503, read December
   *  2026). */
  "kumamoto-tram": [[999, 200]],
  /** Kagoshima's trams: ¥200 a ride since 1 August 2026 (kotsu-city-
   *  kagoshima.jp, read December 2026). */
  "kagoshima-tram": [[999, 200]],
  /** Okayama's trams: ¥160 a ride in the central zone since 1 October 2025
   *  (okayama-kido.co.jp, read December 2026). Every seeded stop is in it. */
  "okayama-tram": [[999, 160]],
  /** Naoshima's town bus: ¥100 a ride (its timetable of 1 April 2025,
   *  town.naoshima.lg.jp, read December 2026). */
  "naoshima-bus": [[999, 100]],
  /** Matsuyama's trams (Iyotetsu): a flat ¥230 by IC card or app, ¥250 in
   *  cash (iyotetsu.co.jp, read December 2026). */
  "iyotetsu-tram": [[999, 230]],
  /** Sendai's Loople sightseeing bus: ¥300 a ride (loople-sendai.jp/about/,
   *  read December 2026). */
  "loople-sendai": [[999, 300]],
  /** Aomori's Nebutan shuttle bus: ¥300 a ride (Aomori city's timetable
   *  from 1 April 2026). */
  nebutan: [[999, 300]],
  /** Hakodate's city trams by distance, from 1 December 2025: ¥250 to 2 km,
   *  ¥270 to 4 km, ¥290 to 7 km, ¥300 beyond (city.hakodate.hokkaido.jp
   *  docs/2014012100946/ and its fare table CSV, read December 2026). The
   *  longest ride on the network is 9.3 km. */
  "hakodate-tram": [[2, 250], [4, 270], [7, 290], [10, 300]],
  /** Sapporo's subway by the km between the two stations: ¥210 to 3 km,
   *  ¥250 to 7, ¥290 to 11, ¥330 to 15, ¥360 to 19, ¥380 to 21
   *  (city.sapporo.jp/st/ fare page, read December 2026). The ¥250 zone
   *  from 3 to 5 km the page calls "maru-2" applies only after a bus, so a
   *  subway ride alone takes the same ¥250 to 7 km. */
  "sapporo-subway": [[3, 210], [7, 250], [11, 290], [15, 330], [19, 360], [21, 380]],
  "shinki-bus": [[999, 280]],
};

export function bandFare(operator: string, km: number): number | null {
  const bands = BANDS[operator];
  if (!bands) return null;
  // Operating km are published to 0.1 km; summing hops in floating point
  // can land just past a band edge (6.000000000000001), so round first.
  const rounded = Math.round(km * 10) / 10;
  for (const [maxKm, fare] of bands) {
    if (rounded <= maxKm) return fare;
  }
  // Past the end of the table: no price Bento can stand behind, so the
  // ride counts as unpriced rather than charged the last band.
  return null;
}

/** Published fares for one ticket between two stations, by operator, where
 *  a ride over seeded edges would otherwise be priced as two tickets: an
 *  edge's exact fare stands alone (graph.ts), so the local fare on from
 *  there would be added on top. A route applies one when a stretch of
 *  consecutive rides on that operator starts and ends at the pair.
 *
 *  JR West, Kobe past Sannomiya (Osaka – Sannomiya ¥420 and Kyoto –
 *  Sannomiya ¥1,110 are on their edges in seed/kobe.ts). Read December
 *  2026: Osaka – Motomachi ¥420 and Osaka – Kobe ¥460, JR West's special
 *  fare sections, cheaper than the distance table (navitime.co.jp, and JR
 *  West's list as given at manager-travels.com/post-9824); Kyoto –
 *  Motomachi ¥1,110 (navitime.co.jp, ekitan.com) and Kyoto – Kobe ¥1,110
 *  (that list); Shin-Osaka – Motomachi ¥660 (ekitan.com) and Shin-Osaka –
 *  Kobe ¥660 (navitime.co.jp). JR West's IC fares equal its ticket fares.
 *
 *  Hakone Tozan, Odawara – Gora ¥770, from the Tozan fare table
 *  (hakonenavi.jp, hakone-tozan_fee_260730.pdf), where the exact Odawara –
 *  Hakone-Yumoto fare and the band on from there would make ¥820.
 *
 *  Kamenoi Bus 36, Beppu – Yufuin ¥1,100 (busdoko-oita.jp), one ride that
 *  calls at the ropeway, where Beppu – ropeway ¥500 and ropeway – Yufuin
 *  ¥750 (NAVITIME) would make ¥1,250 (seed/beppu-yufuin.ts)
 *
 *  Keikyu to Haneda, IC fares (Ekitan, read 18 December 2026): Shinagawa –
 *  Haneda Terminal 1·2 ¥327, Sengakuji – Terminal 3 ¥327 and Sengakuji –
 *  Terminal 1·2 ¥363, where the edges' own fares (seed/tokyo.ts: ¥150,
 *  ¥327, ¥150) would add up to more. *
 *  JR Hokkaido's airport trains on to Otaru (Ekitan, read 18 December
 *  2026): Sapporo – Otaru ¥800, New Chitose – Minami-Otaru ¥1,820 and
 *  New Chitose – Otaru ¥2,040, where the edges' own fares (seed/sapporo.ts,
 *  seed/otaru.ts) would add up to ¥1,010, ¥2,030 and ¥2,240. */
const THROUGH_FARES: Record<string, [string, string, number][]> = {
  "jr-west": [
    ["osaka", "motomachi", 420],
    ["osaka", "kobe", 460],
    ["kyoto", "motomachi", 1110],
    ["kyoto", "kobe", 1110],
    ["shin-osaka", "motomachi", 660],
    ["shin-osaka", "kobe", 660],
  ],
  // Sanjo – Demachiyanagi (the Oto Line) adds ¥60 to the band fare. Ekitan
  // agrees for Sanjo and Gion-Shijo (¥240), Shichijo and Tofukuji (¥300),
  // read 30 December 2026; Kiyomizu-Gojo (3.9 km) is worked out from the table.
  keihan: [
    ["sanjo", "demachiyanagi", 240],
    ["gion-shijo", "demachiyanagi", 240],
    ["kiyomizu-gojo", "demachiyanagi", 300],
    ["shichijo", "demachiyanagi", 300],
    ["tofukuji", "demachiyanagi", 300],
  ],
  "hakone-tozan": [["odawara", "gora", 770]],
  // Where Bento's ride is longer than the shortest way, which sets the fare.
  "nagoya-subway": [
    ["nagoya", "atsuta-jingu-nishi", 240],
    ["nagoya", "nagoyako", 270],
    ["motoyama", "atsuta-jingu-temmacho", 270],
    ["higashiyama-koen", "atsuta-jingu-temmacho", 270],
  ],
  "kamenoi-bus": [["beppu", "yufuin", 1100]],
  "jr-hokkaido": [
    ["sapporo", "otaru", 800],
    ["new-chitose-airport", "minami-otaru", 1820],
    ["new-chitose-airport", "otaru", 2040],
  ],
  // Izukyu's own fare table (izukyu.co.jp/fares/index.php, from 14 March
  // 2026, by ticket), for the stations further apart than one edge.
  izukyu: [
    ["ito", "izu-kogen", 750],
    ["ito", "kawazu", 1580],
    ["ito", "izukyu-shimoda", 1860],
    ["jogasaki-kaigan", "kawazu", 1070],
    ["jogasaki-kaigan", "izukyu-shimoda", 1480],
    ["izu-kogen", "izukyu-shimoda", 1380],
  ],
  keikyu: [
    ["shinagawa", "haneda-t1-t2", 327],
    ["sengakuji", "haneda-t3", 327],
    ["sengakuji", "haneda-t1-t2", 363],
  ],
};

/** Connecting discounts: a ride on one operator that hands over at `at` to
 *  a ride on another, between the listed stations on each side, takes `off`
 *  yen off each side's fare. Only where the operator publishes it.
 *
 *  Keikyu IC fare rules, article 6-4 (keikyu.co.jp/ride/ticket/pdf/
 *  ic_card_rule.pdf, read 18 December 2026): Keikyu's Shinagawa with the
 *  listed Toei stations, changing at Sengakuji, ¥10 off each side; Keikyu's
 *  Sengakuji with the listed JR East stations, changing at Shinagawa, ¥10
 *  off Keikyu's side only. Only the seeded stations of each list are here. */
interface DiscountSide { operator: string; stations: string[]; off: number }
const CONNECTING_DISCOUNTS: { at: string; a: DiscountSide; b: DiscountSide }[] = [
  {
    at: "sengakuji",
    a: { operator: "keikyu", stations: ["shinagawa"], off: 10 },
    b: { operator: "toei-subway", stations: ["daimon", "mita", "takanawadai", "gotanda", "shibakoen", "shirokane-takanawa"], off: 10 },
  },
  {
    at: "shinagawa",
    a: { operator: "keikyu", stations: ["sengakuji"], off: 10 },
    b: { operator: "jr-east", stations: ["takanawa-gateway", "tamachi", "osaki", "gotanda", "oimachi"], off: 0 },
  },
];

/** The yen off the first and the second of two tickets that meet at `at`,
 *  or null when no connecting discount covers them. A ticket is one
 *  operator's stretch: where it starts (or ends) away from `at`. */
export function connectingDiscount(first: { operator: string; from: string }, at: string, second: { operator: string; to: string }): [number, number] | null {
  for (const d of CONNECTING_DISCOUNTS) {
    if (d.at !== at) continue;
    for (const [x, y] of [[d.a, d.b], [d.b, d.a]]) {
      if (x.operator === first.operator && y.operator === second.operator && x.stations.includes(first.from) && y.stations.includes(second.to)) return [x.off, y.off];
    }
  }
  return null;
}

/** Through fares over two trains (JR's one base fare over a Shinkansen and
 *  the train on from it, with each train's own seat charge): [line A, from,
 *  change at, line B, to, published adult total in yen]. Matched on two
 *  independently priced rides on consecutive legs, either way round. The
 *  rides keep their own fares, so a pass covering one of them is weighed
 *  right (engine/passes.ts); the route takes the saving. Each entry names
 *  its source and the date read, and holds for an ordinary reserved seat in
 *  the regular season, or for unreserved seats where it says so. */
const TWO_TRAIN_FARES: [string, string, string, string, string, number][] = [
  // The Hayabusa and the Hakodate Liner, changing at Shin-Hakodate-Hokuto:
  // one base fare and the Hayabusa's reserved seat (the Liner has no
  // charge). Ekitan, read 18 December 2026 for travel that day, the same
  // both ways: Tokyo ¥24,530 (sf-2590/st-392 and back), Sendai ¥18,720
  // (sf-1021/st-392), Shin-Aomori ¥8,490 (sf-992/st-392).
  ["Hokkaido Shinkansen · Hayabusa (Tokyo–Shin-Hakodate-Hokuto)", "tokyo", "shin-hakodate-hokuto", "JR Hakodate Line · Hakodate Liner", "hakodate", 24_530],
  ["Hokkaido Shinkansen · Hayabusa (Sendai–Shin-Hakodate-Hokuto)", "sendai", "shin-hakodate-hokuto", "JR Hakodate Line · Hakodate Liner", "hakodate", 18_720],
  ["Hokkaido Shinkansen · Hayabusa (Shin-Aomori–Shin-Hakodate-Hokuto)", "shin-aomori", "shin-hakodate-hokuto", "JR Hakodate Line · Hakodate Liner", "hakodate", 8_490],
  // The Hayabusa and the Hokuto to Sapporo, changing at
  // Shin-Hakodate-Hokuto: one base fare and both reserved seats. Ekitan,
  // read 18 December 2026, the same both ways: Tokyo ¥30,120 (1,163.3 km;
  // sf-2590/st-200), Sendai ¥24,860 (sf-1021/st-200), Shin-Aomori ¥16,280
  // (sf-992/st-200).
  ["Hokkaido Shinkansen · Hayabusa (Tokyo–Shin-Hakodate-Hokuto)", "tokyo", "shin-hakodate-hokuto", "JR Limited Express Hokuto (Shin-Hakodate-Hokuto–Sapporo)", "sapporo", 30_120],
  ["Hokkaido Shinkansen · Hayabusa (Sendai–Shin-Hakodate-Hokuto)", "sendai", "shin-hakodate-hokuto", "JR Limited Express Hokuto (Shin-Hakodate-Hokuto–Sapporo)", "sapporo", 24_860],
  ["Hokkaido Shinkansen · Hayabusa (Shin-Aomori–Shin-Hakodate-Hokuto)", "shin-aomori", "shin-hakodate-hokuto", "JR Limited Express Hokuto (Shin-Hakodate-Hokuto–Sapporo)", "sapporo", 16_280],
  // New Chitose to Hakodate and Shin-Hakodate-Hokuto: the airport train to
  // Minami-Chitose and the Hokuto, ¥8,910 and ¥8,580 (Ekitan, sf-255).
  ["JR Rapid Airport (New Chitose–Minami-Chitose)", "new-chitose-airport", "minami-chitose", "JR Limited Express Hokuto (Minami-Chitose–Hakodate)", "hakodate", 8_910],
  ["JR Rapid Airport (New Chitose–Minami-Chitose)", "new-chitose-airport", "minami-chitose", "JR Limited Express Hokuto (Minami-Chitose–Shin-Hakodate-Hokuto)", "shin-hakodate-hokuto", 8_580],
  // To Toya and Noboribetsu (Ekitan, read 22 December 2026 for that day):
  // the airport train and the Hokuto through Minami-Chitose, ¥5,460 to Toya
  // (to Noboribetsu ¥3,500, the two fares added up, so no row); the
  // Hayabusa and the Hokuto through Shin-Hakodate-Hokuto: Tokyo – Toya
  // ¥27,570, Sendai – Toya ¥22,530 and – Noboribetsu ¥23,230, Shin-Aomori
  // – Toya ¥12,960 and – Noboribetsu ¥13,880. Tokyo – Noboribetsu: Ekitan
  // offered only flights at every time tried; ¥28,600 is Jorudan's
  // (Hayabusa 5 and Hokuto 11, one base fare and both seats), as the Codex
  // review read it on 22 December 2026 (Jorudan refuses automated reads).
  ["JR Rapid Airport (New Chitose–Minami-Chitose)", "new-chitose-airport", "minami-chitose", "JR Limited Express Hokuto (Minami-Chitose–Toya)", "toya", 5_460],
  ["Hokkaido Shinkansen · Hayabusa (Tokyo–Shin-Hakodate-Hokuto)", "tokyo", "shin-hakodate-hokuto", "JR Limited Express Hokuto (Toya–Shin-Hakodate-Hokuto)", "toya", 27_570],
  ["Hokkaido Shinkansen · Hayabusa (Tokyo–Shin-Hakodate-Hokuto)", "tokyo", "shin-hakodate-hokuto", "JR Limited Express Hokuto (Noboribetsu–Shin-Hakodate-Hokuto)", "noboribetsu", 28_600],
  ["Hokkaido Shinkansen · Hayabusa (Sendai–Shin-Hakodate-Hokuto)", "sendai", "shin-hakodate-hokuto", "JR Limited Express Hokuto (Toya–Shin-Hakodate-Hokuto)", "toya", 22_530],
  ["Hokkaido Shinkansen · Hayabusa (Sendai–Shin-Hakodate-Hokuto)", "sendai", "shin-hakodate-hokuto", "JR Limited Express Hokuto (Noboribetsu–Shin-Hakodate-Hokuto)", "noboribetsu", 23_230],
  ["Hokkaido Shinkansen · Hayabusa (Shin-Aomori–Shin-Hakodate-Hokuto)", "shin-aomori", "shin-hakodate-hokuto", "JR Limited Express Hokuto (Toya–Shin-Hakodate-Hokuto)", "toya", 12_960],
  ["Hokkaido Shinkansen · Hayabusa (Shin-Aomori–Shin-Hakodate-Hokuto)", "shin-aomori", "shin-hakodate-hokuto", "JR Limited Express Hokuto (Noboribetsu–Shin-Hakodate-Hokuto)", "noboribetsu", 13_880],
  // Asahikawa and Furano (Ekitan, read 22 December 2026): the Kamui or
  // Lilac to Takikawa and the Nemuro Line local on to Furano, ¥4,760 (the
  // two tickets ¥5,080); the airport train and the Lilac, New Chitose –
  // Asahikawa ¥6,340.
  ["JR Limited Express Lilac or Kamui (Sapporo–Takikawa)", "sapporo", "takikawa", "JR Nemuro Line · Local (Takikawa–Furano)", "furano", 4_760],
  ["JR Rapid Airport", "new-chitose-airport", "sapporo", "JR Limited Express Lilac or Kamui (Sapporo–Asahikawa)", "asahikawa", 6_340],
  // Through Nagoya: the Nozomi and the JR train on, one base fare and both
  // UNRESERVED charges (one charge to Maibara, both trains being
  // Shinkansen), the same both ways. Takayama: jr-group.jp/hida-ryokin
  // (Tokyo, Shin-Osaka), Ekitan (Kyoto, Hiroshima) and Yahoo (Shin-Kobe,
  // Himeji), December 2026; Shinagawa is in Tokyo's fare zone. The rest:
  // Ekitan (ekitan.com/transit/fare/), read 26 December 2026 for 20 January
  // 2027: Matsumoto st-3726 and Nagano st-3646 from sf-5198 (Kyoto),
  // sf-5429 (Shin-Osaka), sf-5435 (Shin-Kobe), sf-5884 (Himeji) and
  // sf-6858 (Hiroshima); all three, with Takayama st-4325, from sf-6489
  // (Okayama) and sf-7930 (Hakata); Maibara st-5971 from sf-2590 (Tokyo) and sf-2236
  // (Shinagawa).
  ["Tokaido Shinkansen · Nozomi", "tokyo", "nagoya", "Hida", "takayama", 15_290],
  ["Tokaido Shinkansen · Nozomi", "shinagawa", "nagoya", "Hida", "takayama", 15_290],
  ["Tokaido Shinkansen · Nozomi", "kyoto", "nagoya", "Hida", "takayama", 10_450],
  ["Tokaido Shinkansen · Nozomi", "shin-osaka", "nagoya", "Hida", "takayama", 11_110],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "shin-kobe", "nagoya", "Hida", "takayama", 12_530],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "himeji", "nagoya", "Hida", "takayama", 13_080],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "hiroshima", "nagoya", "Hida", "takayama", 17_500],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "okayama", "nagoya", "Hida", "takayama", 15_280],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "hakata", "nagoya", "Hida", "takayama", 21_240],
  ["Tokaido Shinkansen · Nozomi", "kyoto", "nagoya", "JR Chuo Line · Shinano", "matsumoto", 10_470],
  ["Tokaido Shinkansen · Nozomi", "shin-osaka", "nagoya", "JR Chuo Line · Shinano", "matsumoto", 11_130],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "shin-kobe", "nagoya", "JR Chuo Line · Shinano", "matsumoto", 12_550],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "himeji", "nagoya", "JR Chuo Line · Shinano", "matsumoto", 13_320],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "hiroshima", "nagoya", "JR Chuo Line · Shinano", "matsumoto", 17_520],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "okayama", "nagoya", "JR Chuo Line · Shinano", "matsumoto", 15_300],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "hakata", "nagoya", "JR Chuo Line · Shinano", "matsumoto", 21_590],
  ["Tokaido Shinkansen · Nozomi", "kyoto", "nagoya", "JR Chuo Line · Shinano", "nagano", 11_620],
  ["Tokaido Shinkansen · Nozomi", "shin-osaka", "nagoya", "JR Chuo Line · Shinano", "nagano", 12_500],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "shin-kobe", "nagoya", "JR Chuo Line · Shinano", "nagano", 13_590],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "himeji", "nagoya", "JR Chuo Line · Shinano", "nagano", 14_470],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "hiroshima", "nagoya", "JR Chuo Line · Shinano", "nagano", 18_450],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "okayama", "nagoya", "JR Chuo Line · Shinano", "nagano", 16_450],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "hakata", "nagoya", "JR Chuo Line · Shinano", "nagano", 22_190],
  // Nakatsugawa, for the Kiso Valley: st-4436 from the same stations, read
  // 27 December 2026 for 20 January 2027. No row for Kyoto (¥7,800),
  // Shin-Osaka (¥8,570) or Shin-Kobe (¥10,100): two tickets meeting at
  // Nagoya cost ¥90 less than the one.
  ["Tokaido Shinkansen · Nozomi", "tokyo", "nagoya", "JR Chuo Line · Shinano", "nakatsugawa", 12_530],
  ["Tokaido Shinkansen · Nozomi", "shinagawa", "nagoya", "JR Chuo Line · Shinano", "nakatsugawa", 12_530],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "himeji", "nagoya", "JR Chuo Line · Shinano", "nakatsugawa", 10_650],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "okayama", "nagoya", "JR Chuo Line · Shinano", "nakatsugawa", 12_850],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "hiroshima", "nagoya", "JR Chuo Line · Shinano", "nakatsugawa", 15_950],
  ["Tokaido–Sanyo Shinkansen · Nozomi", "hakata", "nagoya", "JR Chuo Line · Shinano", "nakatsugawa", 19_580],
  ["Tokaido Shinkansen · Nozomi", "tokyo", "nagoya", "Tokaido Shinkansen · Hikari (Nagoya–Maibara)", "maibara", 12_100],
  ["Tokaido Shinkansen · Nozomi", "shinagawa", "nagoya", "Tokaido Shinkansen · Hikari (Nagoya–Maibara)", "maibara", 12_100],
  // Kintetsu's one limited express ticket for two trains, counted by the
  // whole distance (Ekitan sf-5198/st-3853 and back, read 27 December 2026).
  ["Kintetsu Limited Express (Kyoto–Yamato-Yagi)", "kyoto", "yamato-yagi", "Kintetsu Limited Express (Yamato-Yagi–Ise)", "ise-shi", 4_070],
  // Kyoto and Osaka to Kanazawa and Toyama, changing at Tsuruga: reserved,
  // regular season (jr-group.jp/thunderbird-ryokin/ and /tsurugi-ryokin/,
  // read 27 December 2026).
  ["Thunderbird", "kyoto", "tsuruga", "Hokuriku Shinkansen", "kanazawa", 7_720],
  ["Thunderbird", "osaka", "tsuruga", "Hokuriku Shinkansen", "kanazawa", 9_410],
  ["Thunderbird", "kyoto", "tsuruga", "Hokuriku Shinkansen (Toyama–Tsuruga)", "toyama", 8_820],
  ["Thunderbird", "osaka", "tsuruga", "Hokuriku Shinkansen (Toyama–Tsuruga)", "toyama", 10_290],
  // Tokyo to Naganohara-Kusatsuguchi, for Kusatsu Onsen: the Shinkansen to
  // Takasaki, unreserved, and the Agatsuma Line's local on one base fare
  // (¥3,190 and ¥2,510; Ekitan sf-2590/st-2676, read 1 January 2027).
  ["Joetsu / Hokuriku Shinkansen (Tokyo–Takasaki)", "tokyo", "takasaki", "JR Agatsuma Line · Local (Takasaki–Naganohara-Kusatsuguchi)", "naganohara-kusatsuguchi", 5_700],
  // On to Ito by JR's Ito Line on one JR ticket (seed/izu.ts), by the Kodama
  // via Atami: Ekitan's route totals in its normal-ticket columns (the fare
  // for the whole distance and the Kodama's unreserved charge to Atami; read
  // 3 January 2027): Nagoya – Ito ¥8,260 (¥4,860 + ¥3,400, sf-4455/st-1588),
  // Kyoto ¥11,790 (¥7,170 + ¥4,620, sf-5198/st-1588) and Shin-Osaka ¥12,340
  // (¥7,720 + ¥4,620, sf-5429/st-1588); Odawara – Ito ¥720 from Izukyu's fare
  // table (izukyu.co.jp/fares/, "小田原 720"); Ito – Mishima ¥610 (Ekitan
  // sf-1588/st-3063). From Tokyo no row is needed: Tokyo – Atami alone
  // (¥1,980 + ¥1,760, sf-2590/st-1506) and ¥350 on make JR's one ticket,
  // ¥4,090.
  ["Tokaido Shinkansen · Kodama (Nagoya–Atami)", "nagoya", "atami", "JR Ito Line / Izukyu Line · Local", "ito", 8_260],
  ["Tokaido Shinkansen · Kodama (Kyoto–Atami)", "kyoto", "atami", "JR Ito Line / Izukyu Line · Local", "ito", 11_790],
  ["Tokaido Shinkansen · Kodama (Shin-Osaka–Atami)", "shin-osaka", "atami", "JR Ito Line / Izukyu Line · Local", "ito", 12_340],
  ["JR Tokaido Line · Local (Odawara–Atami)", "odawara", "atami", "JR Ito Line / Izukyu Line · Local", "ito", 720],
  ["JR Ito Line / Izukyu Line · Local", "ito", "atami", "JR Tokaido Line · Local (Atami–Mishima)", "mishima", 610],
];

/** One JR ticket over three trains: [line A, from, change, line B, change,
 *  line C, to, total, kind], either way round. For the Hikari from the west
 *  to Mishima and JR's locals back through Atami on to Ito (seed/izu.ts),
 *  which Ekitan prices as one ticket: the fare for the whole distance and
 *  the Hikari's unreserved charge to Mishima (normal-ticket columns, read 3
 *  January 2027). Nagoya – Ito ¥4,860 + ¥3,400 = ¥8,260 and Kyoto – Ito
 *  ¥7,170 + ¥4,180 = ¥11,350 are totals Ekitan prints for these stations
 *  with that same charge (sf-4455/st-1588, sf-5198/st-1588). Shin-Osaka –
 *  Ito is ¥7,720 (sf-5429/st-1588) + the Hikari's ¥4,620 to Mishima
 *  (sf-5429/st-3063) = ¥12,340, a sum of two of its pages, not a total it
 *  prints for this way (its ¥11,900 on the Ito page is a Hikari only as far
 *  as Shizuoka, with the ¥4,180 charge), so an estimate. Taken before the
 *  two-train fares, and a ride in one never joins a pair. */
const THREE_TRAIN_FARES: readonly (readonly [string, string, string, string, string, string, string, number, "exact" | "estimate"])[] = [
  ["Tokaido Shinkansen · Hikari (Nagoya–Mishima)", "nagoya", "mishima", "JR Tokaido Line · Local (Atami–Mishima)", "atami", "JR Ito Line / Izukyu Line · Local", "ito", 8_260, "exact"],
  ["Tokaido Shinkansen · Hikari (Kyoto–Mishima)", "kyoto", "mishima", "JR Tokaido Line · Local (Atami–Mishima)", "atami", "JR Ito Line / Izukyu Line · Local", "ito", 11_350, "exact"],
  ["Tokaido Shinkansen · Hikari (Shin-Osaka–Mishima)", "shin-osaka", "mishima", "JR Tokaido Line · Local (Atami–Mishima)", "atami", "JR Ito Line / Izukyu Line · Local", "ito", 12_340, "estimate"],
];

/** The through fare for three trains in a row, either way round, and
 *  whether it is exact; null when none is listed. */
export function threeTrainFare(
  lineA: string, from: string, at1: string, lineB: string, at2: string, lineC: string, to: string,
): { totalJpy: number; kind: "exact" | "estimate" } | null {
  return matchThreeTrainFare(THREE_TRAIN_FARES, lineA, from, at1, lineB, at2, lineC, to);
}

/** `threeTrainFare`'s lookup in a given table (exported for its tests). */
export function matchThreeTrainFare(
  table: readonly (readonly [string, string, string, string, string, string, string, number, "exact" | "estimate"])[],
  lineA: string, from: string, at1: string, lineB: string, at2: string, lineC: string, to: string,
): { totalJpy: number; kind: "exact" | "estimate" } | null {
  for (const [la, f, x1, lb, x2, lc, t, totalJpy, kind] of table) {
    if (la === lineA && f === from && x1 === at1 && lb === lineB && x2 === at2 && lc === lineC && t === to) return { totalJpy, kind };
    if (lc === lineA && t === from && x2 === at1 && lb === lineB && x1 === at2 && la === lineC && f === to) return { totalJpy, kind };
  }
  return null;
}

/** The table's rows, for checks. */
export const threeTrainFareRows = () => THREE_TRAIN_FARES;

/** The published through fare for line A from `from` to `at` then line B
 *  on to `to`, either way round; null when none is listed. */
export function twoTrainFare(lineA: string, from: string, at: string, lineB: string, to: string): number | null {
  return matchTwoTrainFare(TWO_TRAIN_FARES, lineA, from, at, lineB, to);
}

/** The table's rows, for checks. */
export const twoTrainFareRows = (): readonly (readonly [string, string, string, string, string, number])[] => TWO_TRAIN_FARES;

/** True when no ride can join two through fares: every row naming a line
 *  changes trains at the same station. Two through fares sharing a ride
 *  would meet at its two ends, so they could only come from rows naming
 *  one line with two change stations. The pass check weighs each pair on
 *  its own, which is right only while pairs never compete; a test holds
 *  the real table to this. */
export function twoTrainFaresChainFree(table: readonly (readonly [string, string, string, string, string, number])[]): boolean {
  const changeAt = new Map<string, string>();
  for (const [la, , at, lb] of table) {
    for (const line of [la, lb]) {
      if ((changeAt.get(line) ?? at) !== at) return false;
      changeAt.set(line, at);
    }
  }
  return true;
}

/** `twoTrainFare`'s lookup in a given table (exported for its tests). */
export function matchTwoTrainFare(
  table: readonly (readonly [string, string, string, string, string, number])[],
  lineA: string, from: string, at: string, lineB: string, to: string,
): number | null {
  for (const [la, f, x, lb, t, total] of table) {
    if (x !== at) continue;
    if (la === lineA && f === from && lb === lineB && t === to) return total;
    if (lb === lineA && t === from && la === lineB && f === to) return total;
  }
  return null;
}

/** Every listed pair, for checks: [operator, a, b, fare]. A through fare
 *  must never join a Shinkansen to another train: a rail pass can cover the
 *  one and not the other (the Japan Rail Pass and the Nozomi), and one
 *  fare run is covered all or nothing. */
export const throughFarePairs = (): [string, string, string, number][] =>
  Object.entries(THROUGH_FARES).flatMap(([op, list]) => list.map(([a, b, f]) => [op, a, b, f] as [string, string, string, number]));

/** The published fare for one ticket between two stations on one
 *  operator, either way, or null when none is listed. */
export function throughFare(operator: string, a: string, b: string): number | null {
  const hit = THROUGH_FARES[operator]?.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
  return hit ? hit[2] : null;
}

export function knownOperators(): string[] {
  return Object.keys(BANDS);
}
