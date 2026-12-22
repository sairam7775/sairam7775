/** Time allowed for a test that routes every pair of cities twice, once
 *  on the whole network and once without the seed under test ("changes no
 *  journey between other cities"). The pairs grow with the square of the
 *  cities, and on CI's runners these took 5 to 7 seconds by December 2026,
 *  past Vitest's 5-second default. With 45 cities (23 Dec 2026, after
 *  Noboribetsu and Lake Toya) one takes about 14 seconds locally, and on CI,
 *  with the files running side by side, three passed 60 seconds (main at
 *  e17ca79). Raised to 180 seconds; the lasting fix is a cheaper comparison
 *  (only the pairs whose route could touch the seed's stations). */
export const WHOLE_NETWORK_MS = 180_000;
