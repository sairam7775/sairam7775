/** A booked arrival on the trip's first day: the day can't start before the
 *  traveller is in the city. Pure: the arrival (`arrivalBooking`, vault)
 *  and the date's move in, minutes out. */
import type { BookedArrival, TravelMove } from "./types";

/** After a flight lands: leaving the plane, passport control and bags for a
 *  flight from abroad, and the train or bus into the city to leave bags
 *  where they stay. A booking names cities, never an airport, so the ride
 *  from the airport can't be read from the train data: this is a planning
 *  allowance, set long on purpose (Kansai Airport to Kyoto, or Narita to
 *  Tokyo, with passport control, takes about this). An owner's figure to
 *  confirm. */
export const AFTER_LANDING_MIN = 150;

/** After a booked train, bus or boat gets into the first city: from its
 *  station to where they stay, to leave bags. A planning allowance, like
 *  the move's (`MOVE_ALLOWANCE_MIN`, which covers both ends of a move). */
export const AFTER_RIDE_IN_MIN = 45;

export const arrivalAllowance = (kind: BookedArrival["kind"]): number => (kind === "flight" ? AFTER_LANDING_MIN : AFTER_RIDE_IN_MIN);

/** The earliest the day's sightseeing can start, after the booked arrival:
 *  it gets in, the allowance, the train on from the city it lands in, and on
 *  a day trip that date the train there
 *  (a day trip's timed rides aren't followed from it). Null with no
 *  arrival, or one with no time: nothing is assumed. */
/** A booked arrival with a time, as the saved day's readers take it: when
 *  it gets in, and the earliest a stop can start after it. */
export interface ArrivalFloor { kind: BookedArrival["kind"]; atMin: number; floorMin: number }

export function arrivalFloor(arrival: BookedArrival | undefined, move: TravelMove | undefined): ArrivalFloor | null {
  const floorMin = bookedArrivalMin(arrival, move);
  return floorMin == null ? null : { kind: arrival!.kind, atMin: arrival!.atMin!, floorMin };
}

export function bookedArrivalMin(arrival: BookedArrival | undefined, move: TravelMove | undefined): number | null {
  if (arrival?.atMin == null) return null;
  return arrival.atMin + arrivalAllowance(arrival.kind) + (arrival.onward?.min ?? 0) + (move ? move.beforeMin ?? move.minutes : 0);
}
