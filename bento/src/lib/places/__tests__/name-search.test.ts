import { describe, expect, it } from "vitest";
import { findByName, nameRank, simplifyName, WORDS_APART } from "../name-search";

describe("simplifyName", () => {
  it("drops accents, macrons, case, width and punctuation", () => {
    expect(simplifyName("Tōdai-ji")).toBe("todaiji");
    expect(simplifyName("ŌSAKA Castle")).toBe("osakacastle");
    expect(simplifyName("Ｋｙｏｔｏ　Ｔｏｗｅｒ")).toBe("kyototower");
    expect(simplifyName("St. Mary's")).toBe("stmarys");
  });

  it("keeps a kana's voicing mark, so ガ is never カ", () => {
    expect(simplifyName("ｶﾞｲﾄﾞ")).toBe("ガイド");
    expect(simplifyName("ガイド")).not.toBe(simplifyName("カイト"));
    expect(nameRank({ id: "x", name: "Guide", nameJa: "ガイド" }, "カイト")).toBeNull();
  });
});

describe("nameRank", () => {
  const p = { id: "nmb-yasaka", name: "Namba Yasaka Shrine", nameJa: "難波八阪神社" };
  it("ranks words apart last, behind the query held whole", () => {
    expect(nameRank(p, "Namba Shrine")).toBe(WORDS_APART);
    expect(nameRank(p, "Yasaka Shrine")).toBeLessThan(WORDS_APART);
    expect(nameRank(p, "nmb-yasaka")).toBe(0);
  });
});

describe("findByName", () => {
  it("finds nothing for an empty query and keeps to the limit", () => {
    const list = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, name: `Place ${i}`, signature: 0.5 }));
    expect(findByName(list, "   ")).toEqual([]);
    expect(findByName(list, "place").map((x) => x.id)).toEqual(["p0", "p1", "p10", "p11", "p2", "p3", "p4", "p5"]);
    expect(findByName(list, "place", 3)).toHaveLength(3);
  });
});
