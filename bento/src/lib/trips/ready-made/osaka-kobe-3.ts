import type { ReadyMadeTrip } from "./types";

/** With Osaka as the base, as Tokyo is in tokyo-fuji-3. */
export const osakaKobe3: ReadyMadeTrip = {
  id: "osaka-kobe-3",
  days: 3,
  route: [
    { cityId: "osaka-city", nights: 2 },
    { cityId: "kobe", nights: 0 },
  ],
  dayTrips: [{ day: 2, cityId: "kobe" }],
  mustSee: [["osk-dotonbori"], ["kob-kitano", "kob-meriken-park"], ["osk-osaka-castle"]],
};
