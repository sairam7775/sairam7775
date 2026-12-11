import type { ReadyMadeTrip } from "./types";

/** A night in Hakone on the way: the Shinkansen to Kyoto stops at Odawara,
 *  at the foot of it, so nothing is ridden twice. */
export const tokyoHakoneKyoto7: ReadyMadeTrip = {
  id: "tokyo-hakone-kyoto-7",
  days: 7,
  route: [
    { cityId: "tokyo-city", nights: 3 },
    { cityId: "hakone", nights: 1 },
    { cityId: "kyoto-city", nights: 2 },
  ],
  dayTrips: [],
  mustSee: [
    ["tky-sensoji"],
    ["tky-meiji-jingu", "tky-shibuya-crossing"],
    ["tky-tsukiji-outer", "tky-hamarikyu"],
    ["hkn-owakudani"],
    ["kyt-gion"],
    ["kyt-fushimi-inari", "kyt-nishiki-market"],
    ["kyt-arashiyama-bamboo"],
  ],
};
