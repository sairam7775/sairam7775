import type { ReadyMadeTrip } from "./types";

export const hakoneDay: ReadyMadeTrip = {
  id: "hakone-day",
  days: 1,
  route: [{ cityId: "hakone", nights: 0 }],
  dayTrips: [{ day: 1, cityId: "hakone" }],
  mustSee: [["hkn-owakudani", "hkn-lake-ashi-cruise"]],
};
