/** The one reader of Bento's cities and places: city coverage from
 *  `city_coverage` (the traveller-safe view), places from `places_public`,
 *  and the train graph. Bento Man's trip store reads through it, and so
 *  does starting a ready-made trip, before there is a trip
 *  (`places/__tests__/catalogue.test.ts` runs the same tests on both).
 *  One per request: the cities are read once and shared. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { PLACE_COLUMNS, rowToPlace } from "@/lib/engine/load";
import { withShelter } from "@/lib/engine/shelter";
import { hubFor, type CityFacts } from "@/lib/engine/route";
import type { PlaceInput } from "@/lib/engine/types";
import { loadGraph } from "@/lib/transit/load";
import type { Graph } from "@/lib/transit/graph";
import { selectAll } from "@/lib/supabase/select-all";
import type { CoverageTier } from "@/lib/types";
import type { TripStore } from "@/lib/bento-man/store";

/** The places' columns and their own shelter level (0059), which only a day
 *  planned under cover reads: beside PLACE_COLUMNS, so no other reader of
 *  places_public changes. */
export const CATALOGUE_PLACE_COLUMNS = `${PLACE_COLUMNS}, shelter`;

/** Postgres's undefined column (42703), as PostgREST passes it on, for
 *  shelter: the database is from before 0059. Any other failure is thrown
 *  as it was. */
const lacksShelter = (e: unknown) => e != null && typeof e === "object" &&
  (e as { code?: unknown }).code === "42703" && /\bshelter\b/.test(String((e as { message?: unknown }).message ?? ""));

/** Said once per server process, as a warning: expected while 0059 waits to
 *  be applied, and nothing breaks (every place has its category's level). */
let saidNoShelter = false;

export class SupabaseCatalogue implements Pick<TripStore, "cities" | "places" | "graph"> {
  private citiesCache: Promise<CityFacts[]> | null = null;
  private tierCache: Map<string, CoverageTier> | null = null;

  /** `graph`: where the train network comes from; the shared, cached
   *  `loadGraph` unless the caller reads it another way (the reminder cron
   *  reads it with its own client, `readGraphWith`). */
  constructor(private readonly db: SupabaseClient, private readonly graphSource: () => Promise<Graph> = loadGraph) {}

  graph(): Promise<Graph> {
    return this.graphSource();
  }

  cities(): Promise<CityFacts[]> {
    return this.citiesCache ??= this.loadCities().catch((error) => {
      this.citiesCache = null;
      throw error;
    });
  }

  private async loadCities(): Promise<CityFacts[]> {
    // Every city, past the API's row limit: whole-Japan coverage outgrows
    // one page. The graph (for each city's hub) is read alongside.
    const [data, graph] = await Promise.all([
      selectAll((from, to) =>
        this.db.from("city_coverage").select("city_id, name, coverage_tier, transit_note, verified_places", { count: "exact" }).order("city_id").range(from, to),
      ),
      this.graph(),
    ]);
    this.tierCache = new Map(data.map((c) => [c.city_id, c.coverage_tier as CoverageTier]));
    return data.map((c) => ({
      id: c.city_id,
      name: c.name,
      tier: c.coverage_tier as CoverageTier,
      verifiedPlaces: Number(c.verified_places ?? 0),
      transitNote: c.transit_note ?? null,
      hubStation: hubFor(c.city_id, graph),
    }));
  }

  /** The city's coverage tier, "stub" for a city `city_coverage` doesn't list. */
  async tierOf(cityId: string): Promise<CoverageTier> {
    if (!this.tierCache) await this.cities();
    return this.tierCache!.get(cityId) ?? "stub";
  }

  async places(cityId: string): Promise<PlaceInput[]> {
    // Paged so the API's row limit can't silently drop places.
    const read = (columns: string) =>
      selectAll((from, to) => this.db.from("places_public").select(columns, { count: "exact" }).eq("city_id", cityId).order("id").range(from, to));
    const [tier, data] = await Promise.all([
      this.tierOf(cityId),
      read(CATALOGUE_PLACE_COLUMNS).catch((e: unknown) => {
        // A database from before 0059 has no shelter: read the places
        // without it, so every place has its category's level.
        if (!lacksShelter(e)) throw e;
        if (!saidNoShelter) console.warn("places_public has no shelter yet (migration 0059): days planned under cover use each category's level.");
        saidNoShelter = true;
        return read(PLACE_COLUMNS);
      }),
    ]);
    // Only a place with its own carries it, so every other keeps its shape.
    return (data as unknown as ({ shelter?: unknown } & Record<string, unknown>)[]).map((r) => withShelter(rowToPlace(r, tier), r.shelter));
  }
}
