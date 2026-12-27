/** Rides that can't be taken at any hour. The graph says how long a ride
 *  takes, never when it runs: true enough for a train every ten minutes, not
 *  for a flight once a day or the last boat to an island. For those, this
 *  says when they leave, and works out when a journey really gets there.
 *
 *  In code, not on the edges: like `FIRST_ARRIVAL_MIN` it is a planning rule,
 *  and the network's tables hold no times. A ride not listed here is taken to
 *  run whenever it is reached.
 *
 *  Times: flights from Ekitan's timetables (December 2026 and January 2027);
 *  the boats from Yaeyama Kanko Ferry's operation page, October to
 *  February (all read 25 December 2026: the sources are in seed/okinawa-flights.ts and seed/yaeyama.ts). Recheck after 31
 *  January 2027, and the boats in April. The Kerama boats: seed/kerama.ts, read 26
 *  December 2026, winter times; recheck them in March.
 *
 *  Only what nothing else covers: a last airport bus isn't here, since a taxi
 *  does the same trip (its note says when the last one goes). */
import type { Route } from "@/lib/transit/types";
import { AIRPORT_BEFORE_MIN, changeCost } from "@/lib/transit/graph";

/** Minutes after midnight: every departure, where there are few, or only the
 *  last, where there are plenty before it. */
type Departures = { times: number[] } | { last: number };

const at = (...hhmm: string[]) => hhmm.map((t) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]));
const few = (...hhmm: string[]): Departures => ({ times: at(...hhmm) });
const last = (hhmm: string): Departures => ({ last: at(hhmm)[0] });

/** By the two stations the ride runs between, "from>to". */
export const DEPARTURES: Record<string, Departures> = {
  "new-chitose-airport>naha-airport": few("11:30"),
  "naha-airport>new-chitose-airport": few("12:15"),
  "fukuoka-airport>ishigaki-airport": few("12:00"),
  "ishigaki-airport>fukuoka-airport": few("15:20"),
  "kansai-airport>miyako-airport": few("7:40"),
  "miyako-airport>kansai-airport": few("19:45"),
  "haneda-t1-t2>miyako-airport": few("7:50", "10:45", "12:00"),
  "miyako-airport>haneda-t1-t2": few("12:00", "14:55", "16:20"),
  "haneda-t1-t2>ishigaki-airport": few("6:25", "8:10", "11:40", "14:35"),
  "ishigaki-airport>haneda-t1-t2": few("10:50", "12:25", "15:55", "19:30"),
  "kansai-airport>ishigaki-airport": few("7:10", "9:55", "16:10"),
  "ishigaki-airport>kansai-airport": few("10:50", "19:50", "20:00"),
  "miyako-airport>ishigaki-airport": few("8:50", "11:35", "17:45"),
  "ishigaki-airport>miyako-airport": few("8:30", "14:50", "19:05"),
  "haneda-t1-t2>naha-airport": last("20:35"),
  "naha-airport>haneda-t1-t2": last("21:15"),
  "kansai-airport>naha-airport": few("6:55", "7:40", "8:20", "8:45", "9:10", "11:35", "14:55"),
  "naha-airport>kansai-airport": few("7:20", "12:05", "12:20", "18:40", "18:55", "19:35", "20:20"),
  "fukuoka-airport>naha-airport": last("20:45"),
  "naha-airport>fukuoka-airport": last("19:45"),
  "naha-airport>ishigaki-airport": last("19:25"),
  "ishigaki-airport>naha-airport": last("19:05"),
  "naha-airport>miyako-airport": last("18:10"),
  "miyako-airport>naha-airport": last("20:05"),
  // The boats are Yaeyama Kanko Ferry's; Anei Kanko's only add to them.
  "ishigaki-port>taketomi-port": few("7:30", "8:30", "9:30", "10:30", "11:30", "13:30", "14:30", "15:30", "16:00", "17:30"),
  "taketomi-port>ishigaki-port": few("7:50", "8:50", "9:50", "10:50", "11:50", "13:50", "14:50", "15:50", "16:20", "17:50"),
  "ishigaki-port>ohara-port": few("7:30", "9:00", "10:30", "14:00", "15:30", "16:10"),
  "ohara-port>ishigaki-port": few("8:30", "10:00", "11:30", "15:00", "16:30", "17:10"),
  // Queen Zamami leaves Zamami at 16:20, but at 16:00 on 10 January and 20
  // February 2027: 16:00 here, so no date's plan misses it.
  "tomari-north>zamami-port": few("9:00", "15:00"),
  "zamami-port>tomari-north": few("10:00", "16:00"),
  "tomari-north>tokashiki-port": few("9:00", "16:00"),
  "tokashiki-port>tomari-north": few("10:00", "17:00"),
  // The Nagano Electric Railway's limited expresses, seven a day (timetable
  // of 13 March 2021, still the current one: seed/yudanaka.ts). The slower
  // trains between them aren't listed, since the ride is timed as the
  // express: by day a traveller may get there sooner than Bento says. The
  // last three from Nagano and the last back are slower, 54 to 77 minutes,
  // listed so nobody is told the last train has gone.
  "nagaden-nagano>yudanaka": few("9:53", "11:33", "12:44", "14:27", "15:32", "16:46", "19:40", "19:58", "20:40", "22:14"),
  "yudanaka>nagaden-nagano": few("9:54", "10:50", "12:31", "13:50", "15:34", "16:45", "17:51", "20:40", "21:17"),
};

/** A date's own departures, where a notice changes them. */
const DEPARTURES_ON: Record<string, Record<string, Departures>> = {
  // Tokashiki's marathon. The fast boat's last back is 16:00 that day, but
  // the slow ferry leaves at 17:00, so the way back keeps its usual times.
  "2027-02-06": { "tomari-north>tokashiki-port": few("9:00", "15:00") },
};

/** How long before it leaves a traveller must be at the quay. Tokashiki's
 *  village asks for the ticket to be bought 30 minutes before (its FAQ);
 *  Zamami's only says to be aboard 10 minutes before, so 30 is cautious.
 *  A boat not listed is taken to be boarded as it leaves. */
const BOARD_BEFORE_MIN: Record<string, number> = {
  "tomari-north>zamami-port": 30,
  "zamami-port>tomari-north": 30,
  "tomari-north>tokashiki-port": 30,
  "tokashiki-port>tomari-north": 30,
};

/** One such ride in a journey. */
export interface TimedRide {
  fromName: string;
  toName: string;
  /** From setting out to being ready to board, a flight's time at the
   *  airport included. */
  readyMin: number;
  /** The part of `readyMin` spent boarding a boat. Unlike an airport's time
   *  it isn't in the route's minutes, so it counts as waiting. */
  boardMin?: number;
  /** Every departure, or only the last (`everyRide` false). */
  leaves: number[];
  everyRide: boolean;
}

/** The rides of a route that can't be taken at any hour, in order.
 *  `beforeMin`: what comes before it sets out; `date`: the day it is made,
 *  for one with its own times. */
export function timedRidesOf(route: Route | null, beforeMin = 0, date?: string): TimedRide[] {
  if (!route) return [];
  const out: TimedRide[] = [];
  // Changes are in the route's minutes and in no leg's: each is counted
  // where it happens (the router's rule: none on or off a walk or a flight).
  const changes = route.legs.map((l, i) => {
    const from = route.legs[i - 1];
    const ground = (x?: { mode: string }) => x != null && x.mode !== "walk" && x.mode !== "flight";
    return ground(from) && ground(l) && from.line !== l.line ? changeCost(l.from.id, from.line, l.line) : 0;
  });
  let min = beforeMin;
  for (const [i, l] of route.legs.entries()) {
    min += changes[i];
    const key = `${l.from.id}>${l.to.id}`;
    const d = (date ? DEPARTURES_ON[date]?.[key] : undefined) ?? DEPARTURES[key];
    const boardMin = BOARD_BEFORE_MIN[key];
    if (d) out.push({ fromName: l.from.name, toName: l.to.name, readyMin: min + (l.airportMinutes ? AIRPORT_BEFORE_MIN : 0) + (boardMin ?? 0), ...(boardMin ? { boardMin } : {}), leaves: "times" in d ? d.times : [d.last], everyRide: "times" in d });
    min += l.minutes + (l.airportMinutes ?? 0);
  }
  return out;
}

/** A ride that has gone by the time the traveller is there. */
export interface MissedRide {
  fromName: string;
  toName: string;
  /** When the last of the day leaves. */
  leavesMin: number;
  /** The latest they could set out and still catch it. */
  setOutBy: number;
}

/** Following a journey's timed rides from when it sets out: the minutes spent
 *  waiting for them, or the first one missed. */
export function followRides(setOut: number, rides: TimedRide[] | undefined): { waitMin: number; missed: MissedRide | null } {
  let waitMin = 0;
  for (const r of rides ?? []) {
    const ready = setOut + waitMin + r.readyMin;
    const end = r.leaves[r.leaves.length - 1];
    if (ready > end) return { waitMin, missed: { fromName: r.fromName, toName: r.toName, leavesMin: end, setOutBy: setOutBy(rides)! } };
    if (r.everyRide) waitMin += r.leaves.find((t) => t >= ready)! - ready + (r.boardMin ?? 0);
  }
  return { waitMin, missed: null };
}

/** When each of a journey's timed rides leaves, setting out then: null from
 *  the first one missed, and for a frequent one (taken as it comes). */
export function ridesTaken(setOut: number, rides: TimedRide[]): (number | null)[] {
  let waitMin = 0;
  let missed = false;
  return rides.map((r) => {
    const ready = setOut + waitMin + r.readyMin;
    const leaves = missed ? undefined : r.leaves.find((t) => t >= ready);
    if (leaves == null) missed = true;
    if (leaves == null || !r.everyRide) return null;
    waitMin += leaves - ready + (r.boardMin ?? 0);
    return leaves;
  });
}

/** The latest a journey can set out and still make every one of its timed
 *  rides; undefined when it has none. */
export function setOutBy(rides: TimedRide[] | undefined): number | undefined {
  if (!rides?.length) return undefined;
  // Backwards: what the later rides need of the earlier ones.
  let by = Infinity;
  for (const r of [...rides].reverse()) {
    const ends = r.leaves.filter((t) => t - r.readyMin + (r.boardMin ?? 0) <= by);
    by = Math.min(by, (ends.length ? ends[ends.length - 1] : r.leaves[0]) - r.readyMin);
  }
  return by;
}
