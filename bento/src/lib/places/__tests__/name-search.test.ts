import { describe, expect, it } from "vitest";
import { findByName, nameMatch, nameWords, simplifyName } from "../name-search";

describe("simplifyName", () => {
  it("drops accents, macrons, case, width, apostrophes and punctuation", () => {
    expect(simplifyName("Tōdai-ji")).toBe("todaiji");
    expect(simplifyName("ŌSAKA Castle")).toBe("osakacastle");
    expect(simplifyName("Ｋｙｏｔｏ　Ｔｏｗｅｒ")).toBe("kyototower");
    expect(simplifyName("St. Mary's")).toBe("stmarys");
  });

  it("keeps a kana's voicing mark, so ガ is never カ", () => {
    expect(simplifyName("ｶﾞｲﾄﾞ")).toBe("ガイド");
    expect(simplifyName("ガイド")).not.toBe(simplifyName("カイト"));
    expect(nameMatch({ id: "x", name: "Guide", nameJa: "ガイド" }, "カイト")).toBeNull();
  });
});

describe("nameWords", () => {
  it("splits at spaces, hyphens and punctuation, never at an apostrophe", () => {
    expect(nameWords("Philosopher's Path")).toEqual(["philosophers", "path"]);
    expect(nameWords("Kinkaku-ji (Golden Pavilion)")).toEqual(["kinkaku", "ji", "golden", "pavilion"]);
    expect(nameWords("Sensō-ji")).toEqual(["senso", "ji"]);
  });
});

describe("nameMatch", () => {
  const yasaka = { id: "nmb-yasaka", name: "Namba Yasaka Shrine", nameJa: "難波八阪神社", category: "shrine", signature: 0.5 };
  it("says whether the query names the place or only lists it", () => {
    expect(nameMatch(yasaka, "Namba Shrine")).toMatchObject({ exact: false, whole: false });
    expect(nameMatch(yasaka, "Yasaka Shrine")).toMatchObject({ exact: false, whole: true });
    expect(nameMatch(yasaka, "shrine")).toMatchObject({ exact: false, whole: false, kindOnly: true });
    expect(nameMatch(yasaka, "Yasaka-Shrine")).toMatchObject({ exact: false, whole: true, kindOnly: false });
    expect(nameMatch(yasaka, "神社")).toMatchObject({ exact: false, whole: false });
    expect(nameMatch(yasaka, "難波八阪神社")).toMatchObject({ exact: true, whole: true });
    expect(nameMatch(yasaka, "nmb-yasaka")).toMatchObject({ exact: true, score: 100 });
  });

  it("matches an id only whole, and never when ids are off", () => {
    expect(nameMatch(yasaka, "nmb")).toBeNull();
    expect(nameMatch(yasaka, "nmb-yasaka", { ids: false })).toBeNull();
  });

  it("a whole word beats a name's start, which beats another word's start, before signature", () => {
    const score = (name: string, q: string) => nameMatch({ id: "x", name, signature: 0 }, q)!.score;
    expect(score("Gion Corner", "gion")).toBeGreaterThan(score("Gionmachi", "gion"));
    expect(score("Gionmachi", "gion")).toBeGreaterThan(score("Old Gionmachi", "gion"));
  });
});

describe("findByName", () => {
  it("finds nothing for an empty query and keeps to the limit", () => {
    const list = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, name: `Place ${i}`, signature: 0.5 }));
    expect(findByName(list, "   ")).toEqual([]);
    expect(findByName(list, "place").map((x) => x.id)).toEqual(["p0", "p1", "p10", "p11", "p2", "p3", "p4", "p5"]);
    expect(findByName(list, "place", [], 3)).toHaveLength(3);
  });
});
