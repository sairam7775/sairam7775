/** Bento Man's replies often come with light markdown. `formatReply` reads a
 *  small, safe part of it into a tree the chat draws as React elements:
 *  bold, lists, paragraphs, and emphasis only when clearly paired. Anything
 *  else stays exactly as written, and nothing becomes HTML or a link. */
import { describe, expect, it } from "vitest";
import { formatInline, formatReply, type Inline, type ListItem, type ReplyBlock, type ReplyList } from "../format-reply";

const text = (t: string): Inline => ({ kind: "text", text: t });
const strong = (...children: Inline[]): Inline => ({ kind: "strong", children });
const em = (...children: Inline[]): Inline => ({ kind: "em", children });
const para = (...children: Inline[]): ReplyBlock => ({ kind: "paragraph", children });
const li = (...children: Inline[]): ListItem => ({ children });
const bullets = (...items: ListItem[]): ReplyList => ({ kind: "bullets", items });

/** The words a block tree holds, in order, with no markup. */
function words(blocks: ReplyBlock[]): string {
  const inline = (xs: Inline[]): string => xs.map((x) => (x.kind === "text" ? x.text : inline(x.children))).join("");
  const list = (l: ReplyList): string => l.items.map((i) => [inline(i.children), ...(i.sub ?? []).map(list)].join("\n")).join("\n");
  return blocks
    .map((b) => (b.kind === "rule" ? "" : b.kind === "bullets" || b.kind === "numbers" ? list(b) : inline(b.children)))
    .join("\n");
}

describe("formatReply: the replies seen on the live site", () => {
  it("draws the route breakdown as a list with bold city names", () => {
    const reply = "Here is the breakdown:\n\n*   **Tokyo (3 nights):** A mix of the old and the new, including the markets.\n*   **Kyoto (3 nights):** The heart of the trip ...";
    expect(formatReply(reply)).toEqual([
      para(text("Here is the breakdown:")),
      bullets(
        li(strong(text("Tokyo (3 nights):")), text(" A mix of the old and the new, including the markets.")),
        li(strong(text("Kyoto (3 nights):")), text(" The heart of the trip ...")),
      ),
    ]);
  });

  it("draws a question starting '* ' as a list item, words untouched", () => {
    const reply = "A couple of questions first:\n\n* Are there any things you definitely want to do (e.g., shrines, food) ...";
    expect(formatReply(reply)).toEqual([
      para(text("A couple of questions first:")),
      bullets(li(text("Are there any things you definitely want to do (e.g., shrines, food) ..."))),
    ]);
  });
});

describe("formatReply: blocks", () => {
  it("is nothing for an empty or blank reply", () => {
    expect(formatReply("")).toEqual([]);
    expect(formatReply("  \n\n \t\n")).toEqual([]);
  });

  it("keeps a plain reply as one paragraph, line breaks and all", () => {
    expect(formatReply("Gion is best after dark.\nGo around 7pm.")).toEqual([para(text("Gion is best after dark.\nGo around 7pm."))]);
  });

  it("splits paragraphs at blank lines, however many", () => {
    expect(formatReply("One.\n\n\n\nTwo.\r\n\r\nThree.")).toEqual([para(text("One.")), para(text("Two.")), para(text("Three."))]);
  });

  it("takes '* ', '- ' and '• ' bullets with any spaces before and after the marker", () => {
    expect(formatReply("* a\n-   b\n • c\n- d")).toEqual([bullets(li(text("a")), li(text("b")), li(text("c")), li(text("d")))]);
    // However far in a list starts, its first items are its top level.
    expect(formatReply("Intro\n   * a\n   * b\n\t- c")).toEqual([para(text("Intro")), bullets(li(text("a")), li(text("b")), li(text("c")))]);
  });

  it("puts bold inside a bullet", () => {
    expect(formatReply("- Visit **Fushimi Inari** early")).toEqual([
      bullets(li(text("Visit "), strong(text("Fushimi Inari")), text(" early"))),
    ]);
  });

  it("mixes bullets and paragraphs in order", () => {
    expect(formatReply("Intro line.\n* one\n* two\nAfter the list.\n\n- three")).toEqual([
      para(text("Intro line.")),
      bullets(li(text("one")), li(text("two"))),
      para(text("After the list.")),
      bullets(li(text("three"))),
    ]);
  });

  it("keeps one list across blank lines between its items", () => {
    expect(formatReply("* one\n\n* two")).toEqual([bullets(li(text("one")), li(text("two")))]);
  });

  it("joins an indented line under an item to that item", () => {
    expect(formatReply("1. Tokyo\n   Three nights.\n2. Kyoto")).toEqual([
      { kind: "numbers", items: [{ n: 1, children: [text("Tokyo\nThree nights.")] }, { n: 2, children: [text("Kyoto")] }] },
    ]);
  });

  it("ends a list at a line that isn't indented", () => {
    expect(formatReply("1. Nara\nThen home.")).toEqual([{ kind: "numbers", items: [{ n: 1, children: [text("Nara")] }] }, para(text("Then home."))]);
  });

  it("keeps a numbered list's own numbers, starting at 3, with '.' or ')'", () => {
    expect(formatReply("3. Nara\n4) Osaka\n7. Kobe")).toEqual([
      { kind: "numbers", items: [{ n: 3, children: [text("Nara")] }, { n: 4, children: [text("Osaka")] }, { n: 7, children: [text("Kobe")] }] },
    ]);
  });

  it("starts a new list when bullets turn to numbers", () => {
    expect(formatReply("- a\n1. b")).toEqual([
      bullets(li(text("a"))),
      { kind: "numbers", items: [{ n: 1, children: [text("b")] }] },
    ]);
  });

  it("makes a heading a bold line, not a bigger one", () => {
    expect(formatReply("## Day 1\nTemples.")).toEqual([{ kind: "heading", children: [text("Day 1")] }, para(text("Temples."))]);
    expect(formatReply("# Kyoto ##")).toEqual([{ kind: "heading", children: [text("Kyoto")] }]);
  });

  it("leaves a line that only looks like a marker as written", () => {
    expect(formatReply("*\n-\n#hashtag\n2027.")).toEqual([para(text("*\n-\n#hashtag\n2027."))]);
  });

  it("draws a rule line as a rule, never a bullet", () => {
    for (const rule of ["* * *", "---", "***", "  - - -", "___", "** **"]) {
      expect(formatReply(`Tokyo.\n${rule}\nKyoto.`)).toEqual([para(text("Tokyo.")), { kind: "rule" }, para(text("Kyoto."))]);
    }
  });

  it("nests an indented bullet under the item above it", () => {
    expect(formatReply("*   **Tokyo:** 3 nights\n    *   Senso-ji\n    *   Ueno\n*   **Kyoto:** 2 nights")).toEqual([
      bullets(
        { children: [strong(text("Tokyo:")), text(" 3 nights")], sub: [bullets(li(text("Senso-ji")), li(text("Ueno")))] },
        li(strong(text("Kyoto:")), text(" 2 nights")),
      ),
    ]);
  });

  it("keeps one numbered list around a nested bullet list", () => {
    expect(formatReply("1. **Tokyo**\n   * Senso-ji\n2. **Kyoto**")).toEqual([
      {
        kind: "numbers",
        items: [
          { n: 1, children: [strong(text("Tokyo"))], sub: [bullets(li(text("Senso-ji")))] },
          { n: 2, children: [strong(text("Kyoto"))] },
        ],
      },
    ]);
  });

  it("nests three deep and flattens anything deeper to the third level", () => {
    const blocks = formatReply("- a\n  - b\n    - c\n      - d\n- e");
    expect(blocks).toEqual([
      bullets({ children: [text("a")], sub: [bullets({ children: [text("b")], sub: [bullets(li(text("c")), li(text("d")))] })] }, li(text("e"))),
    ]);
  });

  it("puts a numbered list after a bullet list inside the same item", () => {
    expect(formatReply("- a\n  - b\n  1. c\n- d")).toEqual([
      bullets({ children: [text("a")], sub: [bullets(li(text("b"))), { kind: "numbers", items: [{ n: 1, children: [text("c")] }] }] }, li(text("d"))),
    ]);
  });

  it("joins an indented line to the nested item above it", () => {
    expect(formatReply("- a\n  - b\n    more")).toEqual([bullets({ children: [text("a")], sub: [bullets(li(text("b\nmore")))] })]);
  });

  it("keeps a numbered line past 999 in its list", () => {
    expect(formatReply("998. a\n999. b\n1000. c")).toEqual([
      { kind: "numbers", items: [{ n: 998, children: [text("a")] }, { n: 999, children: [text("b")] }, { n: 1000, children: [text("c")] }] },
    ]);
    // A year at the start of a line isn't a list.
    expect(formatReply("2027. A good year.")).toEqual([para(text("2027. A good year."))]);
  });
});

describe("formatReply: inline", () => {
  it("reads **bold** and __bold__", () => {
    expect(formatReply("a **b** c __d__ e")).toEqual([para(text("a "), strong(text("b")), text(" c "), strong(text("d")), text(" e"))]);
  });

  it("reads *emphasis* and _emphasis_ clearly paired around words", () => {
    expect(formatReply("a *quiet* morning, _very_ early")).toEqual([para(text("a "), em(text("quiet")), text(" morning, "), em(text("very")), text(" early"))]);
  });

  it("nests emphasis inside bold", () => {
    expect(formatReply("**the *real* one**")).toEqual([para(strong(text("the "), em(text("real")), text(" one")))]);
  });

  it("drops backticks and keeps the words, untouched inside", () => {
    expect(formatReply("Say `sumimasen` or `**hi**`.")).toEqual([para(text("Say "), text("sumimasen"), text(" or "), text("**hi**"), text("."))]);
  });

  it("shows a link's text only, never its address", () => {
    const blocks = formatReply("See [the JR site](https://www.jreast.co.jp/) for times.");
    expect(blocks).toEqual([para(text("See "), text("the JR site"), text(" for times."))]);
    expect(words(blocks)).not.toContain("http");
  });

  it("shows a javascript: link's text only, parentheses in the address and all", () => {
    const blocks = formatReply("Tap [here](javascript:alert(1)) now.");
    expect(words(blocks)).toBe("Tap here now.");
  });
});

describe("formatReply: escapes, links and addresses", () => {
  it("shows an escaped marker as the bare character, never as formatting", () => {
    expect(words(formatReply("5 \\* 3 and \\*not em\\*"))).toBe("5 * 3 and *not em*");
    expect(formatReply("\\*not em\\* and \\_nor this\\_").every((b) => b.kind === "paragraph" && b.children.every((c) => c.kind === "text"))).toBe(true);
    expect(words(formatReply("\\# not a heading\n\\* not a bullet\n\\`not code\\` \\[not a link](x)"))).toBe("# not a heading\n* not a bullet\n`not code` [not a link](x)");
    expect(formatReply("\\# not a heading\n\\* not a bullet")).toHaveLength(1);
    expect(formatReply("**bold \\* star**")).toEqual([para(strong(text("bold * star")))]);
    expect(formatReply("*real\\* thing*")).toEqual([para(em(text("real* thing")))]);
  });

  it("never drops the words after a link", () => {
    expect(words(formatReply("see [the guide](x) first"))).toBe("see the guide first");
    expect(words(formatReply("Tokyo [3 nights](approx) then Kyoto"))).toBe("Tokyo 3 nights then Kyoto");
  });

  it("leaves underscores inside an address or a path alone", () => {
    for (const s of ["www.jnto.go.jp/_eng_/", "see https://example.jp/_a_b_/c_d_ now", "C:/_data_/x", "folder/_notes_.txt", "the folder (_data_/raw)"]) {
      expect(formatReply(s)).toEqual([para(text(s))]);
    }
  });
});

describe("formatInline: one line, bold and emphasis only", () => {
  it("reads bold and emphasis", () => {
    expect(formatInline("The **food** city, *quietly* good")).toEqual([text("The "), strong(text("food")), text(" city, "), em(text("quietly")), text(" good")]);
  });

  it("reads no lists, headings or paragraphs, and keeps the line's words", () => {
    expect(formatInline("* a list? # no\n\n- never")).toEqual([text("* a list? # no\n\n- never")]);
  });
});

describe("formatReply: left exactly as written", () => {
  const untouched = [
    "5 * 3 = 15",
    "2 ** 3 is 8",
    "a_b_c and snake_case_name",
    "Entry is ¥1,000*",
    "Prices may change*",
    "* ",
    "A lone * here",
    "Tickets* and notes*",
    "**Tokyo (3 nig",
    "an *open emphasis",
    "<script>alert(1)</script>",
    "<b>bold</b> &amp; more",
    "[1] a footnote mark",
    "[text]()",
    "```",
    "a__b__ c",
    "__a__b",
    "*a*b",
    "2 ** 3 vs 3**2",
    "_snake_case",
    "note*see below*",
    "*first line\nsecond line*",
    "a *-* b and **,**",
    "`a\nb`",
  ];
  for (const s of untouched) {
    it(JSON.stringify(s), () => {
      const blocks = formatReply(s);
      expect(words(blocks)).toBe(s.trim());
      // No formatting was read from it.
      expect(blocks.every((b) => b.kind === "paragraph" && b.children.every((c) => c.kind === "text"))).toBe(true);
    });
  }

  it("keeps a closed bold and shows the unclosed one after it as written", () => {
    expect(formatReply("**bold** but **not this")).toEqual([para(strong(text("bold")), text(" but **not this"))]);
  });

  it("shows an unclosed bold as written while it streams, then bold once it closes", () => {
    const full = "Stay in **Gion (2 nights)** for the lanes.";
    // At every cut, no word is lost or added: the stars show until the pair closes.
    for (let i = 0; i <= full.length; i++) {
      const part = full.slice(0, i);
      const closed = part.includes("**Gion (2 nights)**");
      expect(words(formatReply(part))).toBe((closed ? part.replaceAll("**", "") : part).trimEnd());
    }
    expect(formatReply("Stay in **Gion (2 nig")).toEqual([para(text("Stay in **Gion (2 nig"))]);
    expect(formatReply(full)).toEqual([para(text("Stay in "), strong(text("Gion (2 nights)")), text(" for the lanes."))]);
  });
});

describe("formatReply: speed", () => {
  // Every closer is found from tables built in one pass, so the parser is
  // linear; a naive search from each unclosed opener would be quadratic and
  // take minutes on these.
  const timed = (s: string) => {
    const started = performance.now();
    const blocks = formatReply(s);
    return { blocks, ms: performance.now() - started };
  };

  it("reads a long reply full of openers that never close, quickly and as written", () => {
    for (const hostile of ["**a _b *c [e](f(g ".repeat(25_000), "[a](".repeat(100_000)]) {
      const { blocks, ms } = timed(hostile);
      expect(words(blocks)).toBe(hostile.trimEnd());
      expect(ms).toBeLessThan(500);
    }
  });

  it("reads a long formatted reply quickly", () => {
    const long = ("* **Tokyo (3 nights):** A mix of the old and the new.\n".repeat(2_000) + "\n").repeat(5);
    const { blocks, ms } = timed(long);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].kind === "bullets" && blocks[0].items.length).toBe(10_000);
    expect(ms).toBeLessThan(500);
  });
});
