import type { ReadyMadeTrip } from "./types";

/** With Tokyo as the base, not a one-day trip on its own: the train is an
 *  hour and a half each way, and only a bed elsewhere takes it out of the
 *  day. */
export const tokyoNikko3: ReadyMadeTrip = {
  id: "tokyo-nikko-3",
  days: 3,
  route: [
    { cityId: "tokyo-city", nights: 2 },
    { cityId: "nikko", nights: 0 },
  ],
  dayTrips: [{ day: 2, cityId: "nikko" }],
  mustSee: [["tky-sensoji"], ["nko-toshogu"], ["tky-meiji-jingu"]],
};
