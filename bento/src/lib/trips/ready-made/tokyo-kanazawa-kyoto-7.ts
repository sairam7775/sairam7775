import type { ReadyMadeTrip } from "./types";

/** West by the Sea of Japan side: the Shinkansen to Kanazawa, then on to
 *  Kyoto by way of Tsuruga, so nothing is ridden twice. */
export const tokyoKanazawaKyoto7: ReadyMadeTrip = {
  id: "tokyo-kanazawa-kyoto-7",
  days: 7,
  route: [
    { cityId: "tokyo-city", nights: 2 },
    { cityId: "kanazawa", nights: 2 },
    { cityId: "kyoto-city", nights: 2 },
  ],
  dayTrips: [],
  mustSee: [
    ["tky-sensoji"],
    ["tky-meiji-jingu", "tky-shibuya-crossing"],
    ["kzw-higashi-chaya"],
    ["kzw-kenrokuen", "kzw-nagamachi"],
    ["kyt-gion"],
    ["kyt-fushimi-inari", "kyt-nishiki-market"],
    ["kyt-arashiyama-bamboo"],
  ],
};
