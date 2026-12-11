import type { ReadyMadeTrip } from "./types";

/** Through the mountains from Tokyo to Kyoto: the Hida to Takayama, then
 *  the bus to Kanazawa by way of Shirakawa-go, and on by Tsuruga, so
 *  nothing is ridden twice. Day 6 is planned as a day in Shirakawa-go: the
 *  bus on to Kanazawa that evening comes out of the day. */
export const tokyoTakayamaKyoto10: ReadyMadeTrip = {
  id: "tokyo-takayama-kyoto-10",
  days: 10,
  route: [
    { cityId: "tokyo-city", nights: 3 },
    { cityId: "takayama", nights: 2 },
    { cityId: "shirakawa-go", nights: 0 },
    { cityId: "kanazawa", nights: 2 },
    { cityId: "kyoto-city", nights: 2 },
  ],
  dayTrips: [{ day: 6, cityId: "shirakawa-go" }],
  mustSee: [
    ["tky-sensoji"],
    ["tky-meiji-jingu", "tky-shibuya-crossing"],
    ["tky-tsukiji-outer", "tky-hamarikyu"],
    ["tkm-old-town"],
    ["tkm-miyagawa-market", "tkm-hida-no-sato"],
    ["sgo-viewpoint", "sgo-ogimachi"],
    ["kzw-kenrokuen", "kzw-nagamachi"],
    ["kyt-gion"],
    ["kyt-fushimi-inari", "kyt-nishiki-market"],
    ["kyt-arashiyama-bamboo"],
  ],
};
