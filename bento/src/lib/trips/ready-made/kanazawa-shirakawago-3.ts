import type { ReadyMadeTrip } from "./types";

/** Kanazawa as the base, as Tokyo is in tokyo-fuji-3: no train goes to
 *  Shirakawa-go, so it is the bus there and back in a day. */
export const kanazawaShirakawago3: ReadyMadeTrip = {
  id: "kanazawa-shirakawago-3",
  days: 3,
  route: [
    { cityId: "kanazawa", nights: 2 },
    { cityId: "shirakawa-go", nights: 0 },
  ],
  dayTrips: [{ day: 2, cityId: "shirakawa-go" }],
  mustSee: [["kzw-higashi-chaya"], ["sgo-viewpoint", "sgo-ogimachi"], ["kzw-kenrokuen"]],
};
