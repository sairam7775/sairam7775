/** The one reader of Bento's cities and places: city coverage from
 *  `city_coverage` (the traveller-safe view), places from `places_public`,
 *  and the train graph. Bento Man's trip store reads through it, and so
 *  does starting a ready-made trip, before there is a trip
 *  (`places/__tests__/catalogue.test.ts` runs the same tests on both).
 *  One per request: the cities are read once and shared. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { PLACE_COLUMNS, rowToPlace } from "@/lib/engine/load";
import { hubFor, type CityFacts } from "@/lib/engine/route";
import type { PlaceInput } from "@/lib/engine/types";
import { loadGraph } from "@/lib/transit/load";
import type { Graph } from "@/lib/transit/graph";
import { selectAll } from "@/lib/supabase/select-all";
import type { CoverageTier } from "@/lib/types";
import type { CityName } from "@/lib/places/name-search";
import type { TripStore } from "@/lib/bento-man/store";

export class SupabaseCatalogue implements Pick<TripStore, "cities" | "places" | "graph"> {
  private citiesCache: Promise<CityFacts[]> | null = null;
  private tierCache: Map<string, CoverageTier> | null = null;
  private jaNames: Map<string, string | null> | null = null;

  constructor(private readonly db: SupabaseClient) {}

  graph(): Promise<Graph> {
    return loadGraph();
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
        this.db.from("city_coverage").select("city_id, name, name_ja, coverage_tier, transit_note, verified_places", { count: "exact" }).order("city_id").range(from, to),
      ),
      this.graph(),
    ]);
    this.tierCache = new Map(data.map((c) => [c.city_id, c.coverage_tier as CoverageTier]));
    this.jaNames = new Map(data.map((c) => [c.city_id, c.name_ja ?? null]));
    return data.map((c) => ({
      id: c.city_id,
      name: c.name,
      tier: c.coverage_tier as CoverageTier,
      verifiedPlaces: Number(c.verified_places ?? 0),
      transitNote: c.transit_note ?? null,
      hubStation: hubFor(c.city_id, graph),
    }));
  }

  /** Every city's English and Japanese name, for a query that names the
   *  city beside a place (`places/name-search.ts`). */
  async cityNames(): Promise<CityName[]> {
    const cities = await this.cities();
    return cities.map((c) => ({ id: c.id, name: c.name, nameJa: this.jaNames?.get(c.id) ?? null }));
  }

  /** The city's coverage tier, "stub" for a city `city_coverage` doesn't list. */
  async tierOf(cityId: string): Promise<CoverageTier> {
    if (!this.tierCache) await this.cities();
    return this.tierCache!.get(cityId) ?? "stub";
  }

  async places(cityId: string): Promise<PlaceInput[]> {
    const [tier, data] = await Promise.all([
      this.tierOf(cityId),
      // Paged so the API's row limit can't silently drop places.
      selectAll((from, to) => this.db.from("places_public").select(PLACE_COLUMNS, { count: "exact" }).eq("city_id", cityId).order("id").range(from, to)),
    ]);
    return data.map((r) => rowToPlace(r, tier));
  }
}
