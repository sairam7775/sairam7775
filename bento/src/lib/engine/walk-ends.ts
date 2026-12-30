/** Walks that end somewhere else than they start. A place holds one position
 *  and one station, where it begins; every other stop is left from where it
 *  was entered.
 *
 *  In code, by place id, not on the place: a planning rule, like
 *  `BEFORE_HUB`. The map link, the hours, the daylight and the station a plan
 *  shows are the start's. */
export interface WalkEnd {
  station: string;
  /** Minutes on foot from the walk's end to that station. */
  walkMin: number;
  lat: number;
  lon: number;
}

export const WALK_ENDS = new Map<string, WalkEnd>([
  // Into Tsumago from the south, through the street to the bus stop. The
  // position and the minutes are ESTIMATED from the map.
  ["ksv-magome-tsumago-walk", { station: "tsumago-bus", walkMin: 7, lat: 35.5755, lon: 137.5962 }],
]);

/** A place as it is left: itself, or with its walk's end for its station and
 *  position. For whatever comes after a visit (the next stop, the last bus,
 *  the ride home), never for getting there. */
export function leavesFrom<T extends { id?: string }>(p: T): T {
  const end = p.id == null ? undefined : WALK_ENDS.get(p.id);
  return end ? { ...p, nearestStation: end.station, stationWalkMin: end.walkMin, lat: end.lat, lon: end.lon } : p;
}
