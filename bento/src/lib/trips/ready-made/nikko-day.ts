import type { ReadyMadeTrip } from "./types";

export const nikkoDay: ReadyMadeTrip = {
  id: "nikko-day",
  days: 1,
  route: [{ cityId: "nikko", nights: 0 }],
  dayTrips: [{ day: 1, cityId: "nikko" }],
  mustSee: [["nko-toshogu", "nko-kegon"]],
};
