/** Shelter: how much of a place is under cover, so a day the traveller
 *  says will be rainy can be planned indoors (`planDayUnderCover`). Bento
 *  has no forecast: rain is only ever what the traveller said.
 *
 *  - indoor: fully under cover (museums, aquariums, department stores,
 *    covered markets and arcades, observation decks)
 *  - partly: mixed (a temple's halls and its grounds, a castle's keep and
 *    its park, a ropeway with an open summit)
 *  - outdoor: in the open air (gardens, parks, mountain viewpoints, hikes,
 *    beaches, open streets)
 *
 *  Every place has a level from its category (the table below, the one
 *  record of the defaults); a place whose category gets it wrong carries
 *  its own (`PlaceSeed.shelter`, `places.shelter`, 0059). */

export const SHELTER_LEVELS = ["indoor", "partly", "outdoor"] as const;
export type Shelter = (typeof SHELTER_LEVELS)[number];

/** The default level of each category `seed/types.ts` lists, and of the two
 *  older ones seeds still use (palace, history). */
export const CATEGORY_SHELTER: Readonly<Record<string, Shelter>> = {
  museum: "indoor",
  aquarium: "indoor",
  shopping: "indoor",
  food: "indoor",
  performance: "indoor",
  onsen: "indoor",
  temple: "partly",
  castle: "partly",
  market: "partly",
  palace: "partly",
  history: "partly",
  shrine: "outdoor",
  garden: "outdoor",
  park: "outdoor",
  nature: "outdoor",
  hike: "outdoor",
  viewpoint: "outdoor",
  street: "outdoor",
  district: "outdoor",
  memorial: "outdoor",
  sport: "outdoor",
  island: "outdoor",
};

/** A category the table doesn't know: never called under cover. */
const UNKNOWN: Shelter = "outdoor";

/** How much of a visit is in the open, for the score on a day planned under
 *  cover: a stop partly in the open costs half. */
export const SHELTER_EXPOSURE: Readonly<Record<Shelter, number>> = { indoor: 0, partly: 0.5, outdoor: 1 };

/** The place's level: its own when it has one, else its category's. */
export function shelterOf(p: { category: string; shelter?: Shelter | null }): Shelter {
  return p.shelter ?? CATEGORY_SHELTER[p.category] ?? UNKNOWN;
}

/** `places.shelter` as stored (0059 checks it): anything but one of the
 *  three levels reads as none, so the category's default applies. */
export function readShelter(v: unknown): Shelter | undefined {
  return SHELTER_LEVELS.find((s) => s === v);
}

/** The place with its own shelter level put on, when it has one: a place
 *  without keeps the shape it had before 0059. */
export function withShelter<P extends { shelter?: Shelter }>(p: P, stored: unknown): P {
  const shelter = readShelter(stored);
  return shelter ? { ...p, shelter } : p;
}
