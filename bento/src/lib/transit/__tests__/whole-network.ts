import { CITY_HUBS } from "@/lib/engine/route";

/** Time allowed for a test that routes every pair of cities twice, once
 *  on the whole network and once without the seed under test ("changes no
 *  journey between other cities"). The pairs grow with the square of the
 *  cities, and on CI's runners these took 5 to 7 seconds by December 2026,
 *  past Vitest's 5-second default. With 45 cities (23 Dec 2026, after
 *  Noboribetsu and Lake Toya) one takes about 14 seconds locally, and on CI,
 *  with the files running side by side, three passed 60 seconds (main at
 *  e17ca79). Raised to 180 seconds, then to 300 on 3 January 2027: on a slow
 *  runner two different ones took just over 180 (Kobe's, then Inuyama's, in
 *  two runs of #353; the same tests took 60 to 116 on main that day) with
 *  nothing wrong in the routes. The lasting fix is a cheaper comparison
 *  (only the pairs whose route could touch the seed's stations). They
 *  compare the fastest ways: with the cheaper way looked for as well (#207)
 *  each took about three times as long and four ran out of time. That way is
 *  checked once for the whole country, in nearly-as-fast.test.ts. */
export const WHOLE_NETWORK_MS = 300_000;

/** Every city but Okinawa's, which only flights join to the rest: leaving
 *  out a seed one of those flights lands in leaves out the flights too, so
 *  every journey to Okinawa would count as changed. Those are checked in
 *  okinawa-flights.test.ts. */
export const OKINAWA = ["naha", "motobu", "ishigaki", "taketomi", "iriomote", "miyakojima", "zamami", "tokashiki"];
export const MAINLAND = Object.keys(CITY_HUBS).filter((id) => !OKINAWA.includes(id));
