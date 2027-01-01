/** The journey's second trip holds a first route waiting for Accept: it must
 *  read as a real proposal, or the card and the chat's next steps never show. */
import { describe, expect, it } from "vitest";
import { parseProposal } from "../src/lib/bento-man/diff";
import { firstRouteAt } from "../src/lib/trips/after-route";
import { FIRST_ROUTE_MESSAGE, FIRST_ROUTE_TRIP_ID, journeyData } from "./fixture";

describe("the journey's first-route trip", () => {
  const data = journeyData("2027-01-01");
  const messages = data.tables.chat_messages.filter((m) => m.trip_id === FIRST_ROUTE_TRIP_ID);

  it("has a valid first route waiting, and no cities, days or bookings yet", () => {
    const route = messages.find((m) => m.id === FIRST_ROUTE_MESSAGE)!;
    const proposal = parseProposal(route.proposed_diff);
    expect(proposal?.route?.before).toEqual([]);
    expect(proposal?.days).toEqual([]);
    for (const table of ["trip_cities", "itinerary_days", "bookings", "gap_dismissals"]) {
      expect(data.tables[table].filter((r) => r.trip_id === FIRST_ROUTE_TRIP_ID)).toEqual([]);
    }
  });

  it("starts the chat's next steps once accepted", () => {
    const shown = messages.map((m) => ({ id: m.id as string, role: m.role as "user" | "assistant", proposal: parseProposal(m.proposed_diff), status: m.id === FIRST_ROUTE_MESSAGE ? "accepted" : null }));
    expect(firstRouteAt(shown)).toBe(FIRST_ROUTE_MESSAGE);
  });
});
