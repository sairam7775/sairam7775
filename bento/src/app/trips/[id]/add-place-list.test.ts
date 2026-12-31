/** "Add a place" reads the day's places each time it opens: only the
 *  answer to this opening can be picked from. */
import { describe, expect, it } from "vitest";
import { answered, opened, type PlaceList } from "./add-place-list";

const gion = { id: "kyt-gion", name: "Gion", nameJa: null, category: "district", signature: 0.5, onDay: false };
const kodaiji = { id: "kyt-kodaiji", name: "Kodai-ji", nameJa: null, category: "temple", signature: 0.5, onDay: true };

describe("the places Add a place offers", () => {
  it("offers nothing to pick while a new opening's read is out", () => {
    const first = answered(opened(1), 1, { places: [gion] });
    expect(first.places).toEqual([gion]);
    const again = opened(2);
    expect(again.places).toBeNull();
    expect(again.error).toBeNull();
  });

  it("keeps no old places after a failed read", () => {
    let list: PlaceList = answered(opened(1), 1, { places: [gion] });
    list = answered(opened(2), 2, { error: "Couldn't read the places." });
    expect(list.places).toBeNull();
    expect(list.error).toBe("Couldn't read the places.");
  });

  it("leaves nothing to pick when this opening's read fails", () => {
    const showing: PlaceList = { opening: 6, places: [gion], error: null };
    expect(answered(showing, 6, { error: "Couldn't read the places." }).places).toBeNull();
  });

  it("drops an answer meant for an earlier opening", () => {
    const now = opened(3);
    expect(answered(now, 2, { places: [gion] })).toBe(now);
    expect(answered(now, 2, { error: "late" })).toBe(now);
  });

  it("shows a retry's places once it answers, and clears the old error", () => {
    const failed = answered(opened(4), 4, { error: "Couldn't read the places." });
    const retried = answered(opened(5), 5, { places: [gion, kodaiji] });
    expect(failed.error).not.toBeNull();
    expect(retried).toEqual({ opening: 5, places: [gion, kodaiji], error: null });
  });
});
