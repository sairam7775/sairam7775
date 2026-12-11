import type { ReadyMadeTrip } from "./types";

/** With Tokyo as the base, as in tokyo-hakone-3: the train each way comes
 *  out of the day only when the bed is elsewhere. */
export const tokyoFuji3: ReadyMadeTrip = {
  id: "tokyo-fuji-3",
  days: 3,
  route: [
    { cityId: "tokyo-city", nights: 2 },
    { cityId: "kawaguchiko", nights: 0 },
  ],
  dayTrips: [{ day: 2, cityId: "kawaguchiko" }],
  mustSee: [["tky-sensoji"], ["kwg-oishi-park"], ["tky-meiji-jingu"]],
};
