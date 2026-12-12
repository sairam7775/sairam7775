import type { ReadyMadeTrip } from "./types";

/** With Fukuoka as the base, as Osaka is in osaka-kobe-3: Hakata's old
 *  town first, Dazaifu on the middle day, the park and the castle last. */
export const fukuokaDazaifu3: ReadyMadeTrip = {
  id: "fukuoka-dazaifu-3",
  days: 3,
  route: [
    { cityId: "fukuoka-city", nights: 2 },
    { cityId: "dazaifu", nights: 0 },
  ],
  dayTrips: [{ day: 2, cityId: "dazaifu" }],
  mustSee: [["fuk-kushida"], ["daz-tenmangu"], ["fuk-ohori-park"]],
};
