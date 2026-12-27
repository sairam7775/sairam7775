/** Everything that reads a trip's travel, on a date when a ride on the way is
 *  shut for the season (`NOT_RUNNING`). Real cities, with one of their rides
 *  shut for the test: no such ride is on live yet. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { Sheet } from "@/app/trips/[id]/swap-days";
import { MemoryStore } from "@/lib/bento-man/store.memory";
import type { ItemRow } from "@/lib/bento-man/store";
import { tripMoves } from "@/lib/bento-man/trip-view";
import { kyoto, owner } from "@/lib/engine/__fixtures__/kyoto";
import { routeBetweenCities } from "@/lib/engine/route";
import { planDay } from "@/lib/engine/schedule";
import { closedRideLine, NOT_RUNNING } from "@/lib/engine/timed-rides";
import { cityTrainMinutes } from "@/lib/engine/travel-day";
import { travelFromGraph } from "@/lib/engine/travel";
import { buildGraph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";
import { copy } from "@/copy";
import { readyMadeTrips } from "../ready-made";
import { startReadyMade } from "../ready-made/start";
import { closedDayLine } from "../ride-choice";
import { planSwap } from "../swap-days";
import { tripRides } from "../trip-rides";

const g = buildGraph(stations, edges);
const shut: string[] = [];
afterEach(() => { for (const k of shut.splice(0)) delete NOT_RUNNING[k]; });
/** Shuts the first ride between two cities, that way only; what is said of it. */
function shutRide(a: string, b: string): string {
  const l = routeBetweenCities(a, b, g)!.legs.find((x) => x.mode !== "walk")!;
  const k = `${l.from.id}>${l.to.id}`;
  shut.push(k);
  NOT_RUNNING[k] = "11-16..04-16";
  return closedRideLine({ mode: l.mode, fromName: l.from.name, toName: l.to.name, range: "11-16..04-16" });
}
const row = (placeId: string, sortOrder: number, startMin: number, patch: Partial<ItemRow> = {}): ItemRow => ({
  placeId, name: placeId, sortOrder, startMin, durationMin: 60, locked: false,
  reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null, ...patch,
});
const DAY = "2026-11-21";
const naraTrip = () => new MemoryStore({
  trip: { startDate: "2026-11-20", endDate: "2026-11-23" }, cities: [{ cityId: "kyoto-city", nights: 3 }],
  days: [{ date: DAY, cityId: "nara-city", items: [row("nar-todaiji", 0, 600), row("nar-kasuga", 1, 720)] }],
});

describe("a saved day trip", () => {
  it("says so above its stops, where a day trip has no travel card", async () => {
    const mem = naraTrip();
    const moveOf = async () => (await tripMoves(mem, await mem.state())).get(DAY) ?? null;
    expect(closedDayLine(await moveOf(), false)).toBeNull();
    const line = shutRide("kyoto-city", "nara-city");
    expect(closedDayLine(await moveOf(), false)).toBe(line);
    // The card of the ride there says it itself.
    expect(closedDayLine(await moveOf(), true)).toBeNull();
  });
  it("counts no train, no pass day and no money for it, and names the ride", async () => {
    for (const [a, b] of [["kyoto-city", "nara-city"], ["nara-city", "kyoto-city"]]) {
      const mem = naraTrip();
      expect((await tripRides(mem, await mem.state())).rides.length).toBeGreaterThan(0);
      const line = shutRide(a, b);
      const out = await tripRides(mem, await mem.state());
      expect(out.rides).toEqual([]);
      expect(out.days).toEqual([]);
      expect(out.uncertain).toEqual([line]);
      delete NOT_RUNNING[shut.pop()!];
    }
  });
});

describe("a move between two stays", () => {
  const moving = () => new MemoryStore({
    trip: { startDate: "2026-11-20", endDate: "2026-11-24" }, cities: [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 2 }],
    days: [{ date: "2026-11-22", cityId: "osaka-city", items: [row("osk-osaka-castle", 0, 600)] }],
  });
  it("isn't counted for a pass, and the day where they woke keeps its money", async () => {
    const mem = moving();
    const line = shutRide("osaka-city", "kyoto-city");
    const out = await tripRides(mem, await mem.state());
    expect(out.rides).toEqual([]);
    expect(out.uncertain).toContain(line);
    expect(out.days.map((d) => d.date)).toEqual(["2026-11-22"]);
  });
  it("counts nothing past the shut ride, on a day spent on the way", async () => {
    const mem = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-24" }, cities: [{ cityId: "osaka-city", nights: 2 }, { cityId: "hiroshima-city", nights: 2 }],
      days: [{ date: "2026-11-22", cityId: "himeji", items: [row("him-castle", 0, 660)] }],
    });
    const store = { cities: () => mem.cities(), graph: async () => g, places: (c: string) => mem.places(c) };
    const before = (await tripRides(store, await mem.state())).rides.map((r) => r.toStationId);
    expect(before).toEqual(expect.arrayContaining(["himeji", "hiroshima"]));
    const line = shutRide("osaka-city", "himeji");
    const out = await tripRides(store, await mem.state());
    expect(out).toEqual({ rides: [], uncertain: [line], days: [] });
  });
  it("takes no time from that day, since nobody rides it", async () => {
    const mem = moving();
    shutRide("osaka-city", "kyoto-city");
    const m = (await tripMoves(mem, await mem.state())).get("2026-11-22")!;
    expect(m).toMatchObject({ minutes: 0, beforeMin: 0 });
    expect(m.closedAfter).toBeDefined();
    expect(m.leaveByMin).toBeUndefined();
    expect(m.timedAfter).toBeUndefined();
  });
});

describe("a re-plan", () => {
  it("adds nothing when the day's only pin is a place Bento no longer has", () => {
    const d = planDay({
      date: "2026-11-21", cityId: "kyoto-city", places: kyoto, travel: travelFromGraph(g), bookedPlaceIds: [], dayStartMin: 600,
      traveller: { ...owner, excludes: [] }, locked: [{ placeId: "gone", startMin: 600, durationMin: 60 }],
      move: { fromCityId: "osaka-city", trainMin: 30, minutes: 60, beforeMin: 30, dayTrip: true, closed: { mode: "bus", fromName: "A", toName: "B", range: "11-16..04-16" } },
    } as never);
    expect(d.items).toEqual([]);
  });
});

describe("a ready-made trip", () => {
  it("isn't started on a date one of its rides is shut: it says which, and the day", async () => {
    const trip = readyMadeTrips.find((t) => t.id === "osaka-kyoto-nara-5")!;
    const catalogue = new MemoryStore({ tiers: Object.fromEntries(["kyoto-city", "osaka-city", "nara-city", "hiroshima-city"].map((c) => [c, "deep"])) as never });
    let made = 0;
    const deps = {
      tripCount: async () => 0,
      catalogue: { cities: () => catalogue.cities(), graph: async () => g, places: (c: string) => catalogue.places(c) },
      create: async (meta: object) => { made++; const store = new MemoryStore({ trip: { ...meta, id: "t" } as never }); return { id: "t", store }; },
      discard: async () => {},
    } as never;
    const now = new Date("2026-11-19T00:30:00Z");
    const start = (startDate: string) => startReadyMade(deps, { tripId: trip.id, startDate, people: 2 } as never, now);
    const line = shutRide("osaka-city", "kyoto-city");
    const r = await start("2026-11-24");
    expect(r.ok).toBe(false);
    expect((r as { error: string }).error).toContain(line);
    expect((r as { error: string }).error).toMatch(/\d+ Nov/);
    expect(made).toBe(0);
    // Trains that can't be read: said plainly, never thrown at the traveller.
    const broken = { ...(deps as object), catalogue: { cities: () => catalogue.cities(), graph: async () => { throw new Error("down"); }, places: (c: string) => catalogue.places(c) } } as never;
    expect(await startReadyMade(broken, { tripId: trip.id, startDate: "2027-06-08", people: 2 } as never, now)).toEqual({ ok: false, error: copy.readyMade.picker.errors.failed });
    expect(made).toBe(0);
  });
});

describe("the swap sheet, with hours to keep", () => {
  const byId = new Map(kyoto.map((p) => [p.id, p]));
  const input = (days: object[]) => ({
    a: "2026-11-21", b: "2026-11-22", trip: { startDate: "2026-11-20", endDate: "2026-11-24" }, route: [{ cityId: "osaka-city", nights: 4 }],
    days, places: byId, traveller: { ...owner, excludes: [] }, usualStartMin: 540, travel: travelFromGraph(g), trainMinutes: cityTrainMinutes(g), bookings: [], cityName: (c: string) => c,
  }) as never;
  it("moves no stop's time on a date nobody can get there, and says nothing else of its hours", () => {
    const line = shutRide("osaka-city", "kyoto-city");
    const items = [row("kyt-sanjusangendo", 0, 660), row("kyt-tofukuji", 1, 930)];
    const r = planSwap(input([{ date: "2026-11-21", cityId: "kyoto-city", items }, { date: "2026-11-22", cityId: "kyoto-city", items: [row("kyt-kinkakuji", 0, 700)] }]));
    if ("error" in r) throw new Error(r.error);
    expect(r.sides[0].items.map((i) => i.startMin)).toEqual([660, 930]);
    expect(r.sides[0].after).toEqual([line]);
    expect(r.sides[0].overBy).toBe(0);
  });
  it("doesn't tell a stop's closing time there, or a day trip's ride", () => {
    const line = shutRide("osaka-city", "kyoto-city");
    // Shut by the time of its stop, on the new date only.
    const early = new Map(byId).set("kyt-tofukuji", { ...byId.get("kyt-tofukuji")!, datedHours: [{ date: "2026-11-22", opens: "09:00", closes: "11:00" }] });
    const r = planSwap({ ...(input([{ date: "2026-11-21", cityId: "kyoto-city", items: [row("kyt-tofukuji", 0, 900)] }]) as object), places: early, b: "2026-11-22" } as never);
    if ("error" in r) throw new Error(r.error);
    expect(r.sides[0].after).toEqual([line]);
    expect(r.sides[0].why.join()).not.toContain("11:00");
  });
  it("keeps the warning on a side with no stops", () => {
    // Kyoto to Osaka on the 22nd: the empty day is the one they move on.
    const line = shutRide("kyoto-city", "osaka-city");
    const r = planSwap({ ...(input([{ date: "2026-11-22", cityId: "osaka-city", items: [] }, { date: "2026-11-23", cityId: "osaka-city", items: [row("kyt-tofukuji", 0, 660)] }]) as object), a: "2026-11-23", b: "2026-11-22", route: [{ cityId: "kyoto-city", nights: 2 }, { cityId: "osaka-city", nights: 2 }] } as never);
    if ("error" in r) throw new Error(r.error);
    expect(r.free).toBe(false);
    const back = planSwap({ ...(input([{ date: "2026-11-23", cityId: "osaka-city", items: [] }, { date: "2026-11-22", cityId: "osaka-city", items: [row("kyt-tofukuji", 0, 660)] }]) as object), a: "2026-11-23", b: "2026-11-22", route: [{ cityId: "kyoto-city", nights: 2 }, { cityId: "osaka-city", nights: 2 }] } as never);
    if ("error" in back) throw new Error(back.error);
    expect(back.sides[0].items).toEqual([]);
    expect(back.sides[0].after).toEqual([line]);
    expect(back.free).toBe(false);
  });
});

describe("the swap sheet as shown", () => {
  const day = { date: "2026-11-22", dateWord: "Sun 22 Nov", cityName: "Osaka", planned: false, why: [], after: [] as string[] };
  const html = (after: string[]) => renderToStaticMarkup(createElement(Sheet, { sheet: { days: [{ ...day, after }, { ...day, date: "2026-11-23", dateWord: "Mon 23 Nov" }], free: false, bookings: [] } as never }));
  it("shows a warning on a day with nothing planned", () => {
    expect(html(["The bus doesn't run"])).toContain("The bus doesn&#x27;t run");
    expect(html(["The bus doesn't run"])).toContain(copy.day.swap.nothingPlanned);
    // It is the other date's: said under its name, not this day's heading.
    const [head, rest] = html(["The bus doesn't run"]).split(copy.day.swap.afterLabel("Mon 23 Nov"));
    expect(head).toContain("Sun 22 Nov");
    expect(rest).toContain("The bus doesn&#x27;t run");
    expect(html([]).match(/<ul/g)).toBeNull();
  });
});

describe("the swap sheet", () => {
  it("never says two days swap freely when one can't be reached", () => {
    const byId = new Map(kyoto.map((p) => [p.id, p]));
    const base = {
      a: "2026-11-21", b: "2026-11-22", trip: { startDate: "2026-11-20", endDate: "2026-11-24" }, route: [{ cityId: "osaka-city", nights: 4 }],
      days: [{ date: "2026-11-21", cityId: "kyoto-city", items: [row("kyt-sanjusangendo", 0, 660)] }, { date: "2026-11-22", cityId: "kyoto-city", items: [row("kyt-tofukuji", 0, 660)] }],
      places: byId, traveller: { ...owner, excludes: [] }, usualStartMin: 540, travel: travelFromGraph(g), bookings: [], cityName: (c: string) => c,
    };
    const line = shutRide("osaka-city", "kyoto-city");
    const r = planSwap({ ...base, trainMinutes: cityTrainMinutes(g) } as never);
    if ("error" in r) throw new Error(r.error);
    expect(r.free).toBe(false);
    for (const side of r.sides) {
      expect(side.after).toContain(line);
      expect(side.after).not.toContain(copy.day.swap.fits);
      expect(side.items[0].startMin).toBe(660);
    }
  });
});
