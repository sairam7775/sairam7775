import type { ReadyMadeTrip } from "./types";

/** A week in Kansai with a night on the mountain between Osaka and Kyoto:
 *  the temple stay is the point of Koyasan, so it is a stay, not a day
 *  trip. */
export const osakaKoyasanKyoto7: ReadyMadeTrip = {
  id: "osaka-koyasan-kyoto-7",
  days: 7,
  route: [
    { cityId: "osaka-city", nights: 2 },
    { cityId: "koyasan", nights: 1 },
    { cityId: "kyoto-city", nights: 3 },
    { cityId: "nara-city", nights: 0 },
  ],
  dayTrips: [{ day: 6, cityId: "nara-city" }],
  mustSee: [
    ["osk-dotonbori"],
    ["osk-osaka-castle"],
    ["koy-okunoin"],
    ["kyt-gion"],
    ["kyt-kiyomizu", "kyt-nishiki-market"],
    ["nra-todaiji", "nra-kasuga-taisha"],
    ["kyt-arashiyama-bamboo"],
  ],
};
