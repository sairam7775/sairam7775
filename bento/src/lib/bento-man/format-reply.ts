/** Reads the light markdown Bento Man's replies often come with into a small
 *  tree the chat draws as React elements (`reply-text.tsx`). Display only:
 *  the stored reply, and everything the model reads, stay as written.
 *
 *  Read: **bold** and __bold__; *emphasis* and _emphasis_ only when clearly
 *  paired around words on one line (an underscore only at a word's edge, so
 *  an address or a path keeps its underscores); lines starting "* ", "- " or
 *  "• " as a list and "1. " or "1) " as a numbered list keeping its numbers,
 *  nested by indentation up to three deep; blank lines between paragraphs;
 *  "# " headings as a bold line; a line of three or more *, - or _ as a
 *  rule; backticks dropped around their words; a link shown as its text
 *  alone, never its address; a backslash before a marker shows the marker
 *  itself. Anything else stays exactly as written, and the tree holds only
 *  text, so HTML in a reply is shown as the characters it is.
 *
 *  Linear in the reply's length: every closer is looked up in tables built
 *  in one pass each, never searched for from each opener. */

export type Inline = { kind: "text"; text: string } | { kind: "strong" | "em"; children: Inline[] };

export type ListItem = { children: Inline[]; sub?: ReplyList[] };

export type ReplyList = { kind: "bullets"; items: ListItem[] } | { kind: "numbers"; items: (ListItem & { n: number })[] };

export type ReplyBlock = { kind: "paragraph" | "heading"; children: Inline[] } | { kind: "rule" } | ReplyList;

type RawItem = { n: number; text: string; sub: RawList[] };
type RawList = { kind: "bullets" | "numbers"; items: RawItem[] };
type RawBlock = { kind: "paragraph" | "heading"; text: string } | { kind: "rule" } | RawList;

const BULLET = /^([ \t]*)[*\-•][ \t]+(\S.*)$/;
const NUMBERED = /^([ \t]*)(\d{1,9})[.)][ \t]+(\S.*)$/;
const RULE = /^[ \t]*([*\-_])(?:[ \t]*\1){2,}[ \t]*$/;
/** Lists nest this deep at most; deeper items join the deepest list. */
const MAX_DEPTH = 3;

/** A "# " to "###### " heading's words, without a closing run of #s; null
 *  for any other line. */
function headingOf(line: string): string | null {
  const m = /^[ \t]*#{1,6}[ \t]+/.exec(line);
  if (!m) return null;
  let words = line.slice(m[0].length).trimEnd();
  const closing = /[ \t]#+$/.exec(words);
  if (closing) words = words.slice(0, closing.index).trimEnd();
  else if (/^#+$/.test(words)) words = "";
  return words ? words : null;
}

/** Leading spaces, a tab counting four. */
function widthOf(indent: string): number {
  let w = 0;
  for (const ch of indent) w += ch === "\t" ? 4 : 1;
  return w;
}

function blocksOf(reply: string): RawBlock[] {
  const out: RawBlock[] = [];
  let para: { kind: "paragraph"; text: string } | null = null;
  // The open lists, outermost first, each with its marker's indent.
  let stack: { list: RawList; indent: number }[] = [];
  let blank = false;

  const addItem = (kind: RawList["kind"], indent: number, item: RawItem) => {
    while (stack.length > 1 && indent < stack[stack.length - 1].indent) stack.pop();
    const top = stack[stack.length - 1];
    if (top && indent > top.indent + 1 && stack.length < MAX_DEPTH) {
      // Indented past the item above: a list inside that item.
      const list: RawList = { kind, items: [item] };
      top.list.items[top.list.items.length - 1].sub.push(list);
      stack.push({ list, indent });
    } else if (top && top.list.kind === kind) {
      top.list.items.push(item);
    } else if (top && stack.length > 1) {
      // The other kind at a nested level: a second list in the same item.
      const list: RawList = { kind, items: [item] };
      const parent = stack[stack.length - 2].list;
      parent.items[parent.items.length - 1].sub.push(list);
      stack[stack.length - 1] = { list, indent: top.indent };
    } else {
      const list: RawList = { kind, items: [item] };
      out.push(list);
      stack = [{ list, indent }];
    }
  };

  for (const raw of reply.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      blank = true;
      continue;
    }
    const heading = headingOf(line);
    const rule = heading === null && RULE.test(line);
    const bullet = heading === null && !rule ? BULLET.exec(line) : null;
    let numbered = heading === null && !rule && !bullet ? NUMBERED.exec(line) : null;
    // Past 999 only inside a numbered list: "2027. A good year." is a sentence.
    if (numbered && numbered[2].length > 3 && stack[stack.length - 1]?.list.kind !== "numbers") numbered = null;
    if (heading !== null || rule) {
      out.push(heading !== null ? { kind: "heading", text: heading } : { kind: "rule" });
      para = null;
      stack = [];
    } else if (bullet) {
      // A blank line between items keeps one list.
      para = null;
      addItem("bullets", widthOf(bullet[1]), { n: 0, text: bullet[2], sub: [] });
    } else if (numbered) {
      para = null;
      addItem("numbers", widthOf(numbered[1]), { n: Number(numbered[2]), text: numbered[3], sub: [] });
    } else if (stack.length > 0 && !blank && /^[ \t]/.test(line)) {
      // An indented line straight under an item belongs to it.
      const list = stack[stack.length - 1].list;
      list.items[list.items.length - 1].text += `\n${line.trim()}`;
    } else if (para && !blank) {
      para.text += `\n${line}`;
    } else {
      stack = [];
      out.push((para = { kind: "paragraph", text: line }));
    }
    blank = false;
  }
  return out;
}

const NONE = 0x7fffffff;
const isSpace = (ch: string | undefined) => ch === undefined || /\s/.test(ch);
const isWordChar = (ch: string | undefined) => ch !== undefined && /[\p{L}\p{N}]/u.test(ch);
/** What a backslash shows bare. */
const ESCAPABLE = new Set("\\`*_#[]().-+!|");
/** An underscore opens only after a space or one of these, and closes only
 *  before a space or one of those: never inside an address or a path. */
const OPENS_BEFORE = new Set("([\"'“‘");
const CLOSES_BEFORE = new Set(".,;:!?)]\"'”’-");
const underscoreOpens = (before: string | undefined) => isSpace(before) || OPENS_BEFORE.has(before!);
const underscoreCloses = (after: string | undefined) => isSpace(after) || CLOSES_BEFORE.has(after!);

/** The lookup tables for one block's text, each built in one pass. */
class Tables {
  readonly n: number;
  /** 1 at a backslash that escapes the next character, 2 at that character. */
  readonly escape: Uint8Array;
  /** At the first character of a run of *, _ or `: its length; else 0. */
  readonly runLen: Int32Array;
  /** At an opening run of backticks: where its closing run starts. */
  readonly codeClose: Int32Array;
  /** The next [, ] or line break at or after each index. */
  readonly nextBracket: Int32Array;
  /** At an "(": its matching ")" with no space between. */
  readonly parenClose: Int32Array;
  /** The next line break at or after each index. */
  readonly nextBreak: Int32Array;
  /** Letters and digits before each index. */
  readonly wordChars: Int32Array;
  /** Per delimiter, where the next closer of two (bold) or one (emphasis) begins. */
  readonly boldClose: Record<"*" | "_", Int32Array>;
  readonly emClose: Record<"*" | "_", Int32Array>;

  constructor(readonly s: string) {
    const n = (this.n = s.length);
    this.escape = new Uint8Array(n + 1);
    this.runLen = new Int32Array(n + 1);
    this.codeClose = new Int32Array(n + 1).fill(NONE);
    this.nextBracket = new Int32Array(n + 1).fill(NONE);
    this.parenClose = new Int32Array(n + 1).fill(NONE);
    this.nextBreak = new Int32Array(n + 1).fill(NONE);
    this.wordChars = new Int32Array(n + 1);
    this.boldClose = { "*": new Int32Array(n + 1).fill(NONE), "_": new Int32Array(n + 1).fill(NONE) };
    this.emClose = { "*": new Int32Array(n + 1).fill(NONE), "_": new Int32Array(n + 1).fill(NONE) };

    const esc = this.escape;
    for (let i = 0; i < n; i++) {
      if (s[i] === "\\" && esc[i] === 0 && i + 1 < n && ESCAPABLE.has(s[i + 1])) {
        esc[i] = 1;
        esc[i + 1] = 2;
      }
    }
    // An escaped character is never a marker.
    const marker = (i: number) => (esc[i] === 2 ? "" : s[i]);
    const parens: number[] = [];
    for (let i = 0; i < n; i++) {
      const ch = marker(i);
      this.wordChars[i + 1] = this.wordChars[i] + (isWordChar(s[i]) ? 1 : 0);
      if ((ch === "*" || ch === "_" || ch === "`") && marker(i - 1) !== ch) {
        let j = i;
        while (marker(j) === ch) j++;
        this.runLen[i] = j - i;
      }
      if (ch === "(") parens.push(i);
      else if (ch === ")") {
        const open = parens.pop();
        if (open !== undefined) this.parenClose[open] = i;
      } else if (isSpace(s[i])) parens.length = 0;
    }

    // Right to left: the next of each thing at or after every index.
    let bracket = NONE;
    let lineBreak = NONE;
    const bold = { "*": NONE, "_": NONE };
    const em = { "*": NONE, "_": NONE };
    let codeRuns = new Map<number, number>();
    for (let i = n - 1; i >= 0; i--) {
      const ch = marker(i);
      if (ch === "[" || ch === "]" || ch === "\n") bracket = i;
      if (ch === "\n") {
        lineBreak = i;
        codeRuns = new Map();
      }
      const len = this.runLen[i];
      if (len > 0 && ch === "`") {
        // Paired with the next run of the same length on the same line.
        this.codeClose[i] = codeRuns.get(len) ?? NONE;
        codeRuns.set(len, i);
      } else if (len > 0) {
        const d = ch as "*" | "_";
        const before = s[i - 1];
        const after = s[i + len];
        const closes = !isSpace(before) && (d === "*" || underscoreCloses(after));
        // Two or more: the last two close a bold (so "***x***" ends cleanly).
        if (len >= 2 && closes) bold[d] = i + len - 2;
        if (len === 1 && closes && !isWordChar(after)) em[d] = i;
      }
      this.nextBracket[i] = bracket;
      this.nextBreak[i] = lineBreak;
      this.boldClose["*"][i] = bold["*"];
      this.boldClose["_"][i] = bold["_"];
      this.emClose["*"][i] = em["*"];
      this.emClose["_"][i] = em["_"];
    }
  }

  hasWords(from: number, to: number): boolean {
    return this.wordChars[to] - this.wordChars[from] > 0;
  }
}

function inline(t: Tables, start: number, end: number): Inline[] {
  const s = t.s;
  const out: Inline[] = [];
  let text = "";
  const flush = () => {
    if (text) out.push({ kind: "text", text });
    text = "";
  };
  let i = start;
  while (i < end) {
    const ch = s[i];
    if (t.escape[i] === 1 && i + 1 < end) {
      // A backslash before a marker: the marker itself, never formatting.
      text += s[i + 1];
      i += 2;
      continue;
    }
    if (ch === "`" && t.runLen[i] > 0) {
      const len = t.runLen[i];
      const close = t.codeClose[i];
      if (close !== NONE && close + len <= end && close > i + len) {
        flush();
        out.push({ kind: "text", text: s.slice(i + len, close) });
        i = close + len;
      } else {
        text += s.slice(i, Math.min(i + len, end));
        i += len;
      }
      continue;
    }
    if (ch === "[" && t.escape[i] === 0) {
      const close = t.nextBracket[i + 1];
      const paren = close < end ? t.parenClose[close + 1] : NONE;
      if (close !== NONE && s[close] === "]" && close > i + 1 && s[close + 1] === "(" && paren !== NONE && paren < end && paren > close + 2) {
        // The words alone: a reply never links to an address the model chose.
        flush();
        out.push(...inline(t, i + 1, close));
        i = paren + 1;
        continue;
      }
    }
    if ((ch === "*" || ch === "_") && t.runLen[i] > 0) {
      const len = Math.min(t.runLen[i], end - i);
      const before = s[i - 1];
      if (len >= 2 && (ch === "*" || underscoreOpens(before)) && !isSpace(s[i + 2])) {
        const close = t.boldClose[ch][i + 2];
        if (close !== NONE && close + 2 <= end && t.hasWords(i + 2, close)) {
          flush();
          out.push({ kind: "strong", children: inline(t, i + 2, close) });
          i = close + 2;
          continue;
        }
      }
      if (len === 1 && (ch === "*" ? !isWordChar(before) : underscoreOpens(before)) && !isSpace(s[i + 1])) {
        const close = t.emClose[ch][i + 1];
        if (close !== NONE && close < end && close < t.nextBreak[i] && t.hasWords(i + 1, close)) {
          flush();
          out.push({ kind: "em", children: inline(t, i + 1, close) });
          i = close + 1;
          continue;
        }
      }
      // Not a pair: the whole run stays as written.
      text += s.slice(i, i + len);
      i += len;
      continue;
    }
    text += ch;
    i++;
  }
  flush();
  return out;
}

function inlineOf(text: string): Inline[] {
  return inline(new Tables(text), 0, text.length);
}

function listOf(l: RawList): ReplyList {
  const item = (x: RawItem): ListItem => (x.sub.length > 0 ? { children: inlineOf(x.text), sub: x.sub.map(listOf) } : { children: inlineOf(x.text) });
  return l.kind === "bullets" ? { kind: "bullets", items: l.items.map(item) } : { kind: "numbers", items: l.items.map((x) => ({ n: x.n, ...item(x) })) };
}

/** The reply as blocks of text, bold and emphasis; [] for a blank one. */
export function formatReply(reply: string): ReplyBlock[] {
  return blocksOf(reply).map((b): ReplyBlock => {
    if (b.kind === "rule") return b;
    if (b.kind === "paragraph" || b.kind === "heading") return { kind: b.kind, children: inlineOf(b.text) };
    return listOf(b as RawList);
  });
}

/** One line's bold and emphasis (and the rest of the inline reading), with
 *  no lists, headings or paragraphs: for a short model-written line such as
 *  a city's reason on a proposal card. */
export function formatInline(line: string): Inline[] {
  return inlineOf(line);
}
