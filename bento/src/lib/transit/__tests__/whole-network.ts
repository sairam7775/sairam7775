/** Time allowed for a test that routes every pair of cities twice, once
 *  on the whole network and once without the seed under test ("changes no
 *  journey between other cities"). The pairs grow with the square of the
 *  cities, and on CI's runners these took 5 to 7 seconds by December 2026,
 *  past Vitest's 5-second default. */
export const WHOLE_NETWORK_MS = 60_000;
