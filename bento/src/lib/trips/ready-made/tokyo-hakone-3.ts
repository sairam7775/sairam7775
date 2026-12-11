import type { ReadyMadeTrip } from "./types";

/** With Tokyo as the base, not a one-day trip on its own: the train
 *  each way comes out of the day only when the bed is elsewhere. */
export const tokyoHakone3: ReadyMadeTrip = {
  id: "tokyo-hakone-3",
  days: 3,
  route: [
    { cityId: "tokyo-city", nights: 2 },
    { cityId: "hakone", nights: 0 },
  ],
  dayTrips: [{ day: 2, cityId: "hakone" }],
  mustSee: [["tky-sensoji"], ["hkn-owakudani"], ["tky-meiji-jingu"]],
};
