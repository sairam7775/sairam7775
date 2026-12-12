import type { ReadyMadeTrip } from "./types";

/** Kyushu from Fukuoka: three nights there with a day in Dazaifu, two in
 *  Nagasaki, one in Kumamoto. Ends in Kumamoto, 38 minutes from Hakata by
 *  the Shinkansen for a flight home from Fukuoka. */
export const kyushu7: ReadyMadeTrip = {
  id: "kyushu-7",
  days: 7,
  route: [
    { cityId: "fukuoka-city", nights: 3 },
    { cityId: "dazaifu", nights: 0 },
    { cityId: "nagasaki-city", nights: 2 },
    { cityId: "kumamoto-city", nights: 1 },
  ],
  dayTrips: [{ day: 2, cityId: "dazaifu" }],
  mustSee: [
    ["fuk-kushida"],
    ["daz-tenmangu"],
    ["fuk-ohori-park"],
    ["ngs-dejima"],
    ["ngs-atomic-bomb-museum", "ngs-glover"],
    ["kmm-castle"],
    ["kmm-suizenji"],
  ],
};
