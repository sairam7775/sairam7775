/** Reads the light markdown Bento Man's replies often come with into a small
 *  tree the chat draws as React elements (`reply-text.tsx`). Display only:
 *  the stored reply, and everything the model reads, stay as written.
 *
 *  Read: **bold** and __bold__; *emphasis* and _emphasis_ only when clearly
 *  paired around words on one line; lines starting "* ", "- " or "• " as a
 *  list; "1. " or "1) " as a numbered list keeping its numbers; blank lines
 *  between paragraphs; "# " headings as a bold line; backticks dropped
 *  around their words; a link shown as its text alone, never its address.
 *  Anything else stays exactly as written, and the tree holds only text, so
 *  HTML in a reply is shown as the characters it is.
 *
 *  Linear in the reply's length: every closer is looked up in tables built
 *  in one pass each, never searched for from each opener. */

export type Inline = { kind: "text"; text: string } | { kind: "strong" | "em"; children: Inline[] };

export type ReplyBlock =
  | { kind: "paragraph" | "heading"; children: Inline[] }
  | { kind: "bullets"; items: Inline[][] }
  | { kind: "numbers"; items: { n: number; children: Inline[] }[] };

type RawBlock =
  | { kind: "paragraph" | "heading"; text: string }
  | { kind: "bullets"; items: string[] }
  | { kind: "numbers"; items: { n: number; text: string }[] };

const BULLET = /^[ \t]*[*\-•][ \t]+(\S.*)$/;
const NUMBERED = /^[ \t]*(\d{1,3})[.)][ \t]+(\S.*)$/;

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

function blocksOf(reply: string): RawBlock[] {
  const out: RawBlock[] = [];
  let open: RawBlock | null = null;
  let blank = false;
  for (const raw of reply.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      blank = true;
      continue;
    }
    const heading = headingOf(line);
    const bullet = heading === null ? BULLET.exec(line) : null;
    const numbered = heading === null && !bullet ? NUMBERED.exec(line) : null;
    if (heading !== null) {
      out.push({ kind: "heading", text: heading });
      open = null;
    } else if (bullet) {
      // A blank line between items keeps one list.
      if (open?.kind === "bullets") open.items.push(bullet[1]);
      else out.push((open = { kind: "bullets", items: [bullet[1]] }));
    } else if (numbered) {
      const item = { n: Number(numbered[1]), text: numbered[2] };
      if (open?.kind === "numbers") open.items.push(item);
      else out.push((open = { kind: "numbers", items: [item] }));
    } else if (open?.kind === "bullets" && !blank && /^[ \t]/.test(line)) {
      // An indented line straight under an item belongs to it.
      const last = open.items.length - 1;
      open.items[last] = `${open.items[last]}\n${line.trim()}`;
    } else if (open?.kind === "numbers" && !blank && /^[ \t]/.test(line)) {
      open.items[open.items.length - 1].text += `\n${line.trim()}`;
    } else if (open?.kind === "paragraph" && !blank) {
      open.text += `\n${line}`;
    } else {
      out.push((open = { kind: "paragraph", text: line }));
    }
    blank = false;
  }
  return out;
}

const NONE = 0x7fffffff;
const isSpace = (ch: string | undefined) => ch === undefined || /\s/.test(ch);
const isWordChar = (ch: string | undefined) => ch !== undefined && /[\p{L}\p{N}]/u.test(ch);

/** The lookup tables for one block's text, each built in one pass. */
class Tables {
  readonly n: number;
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
    this.runLen = new Int32Array(n + 1);
    this.codeClose = new Int32Array(n + 1).fill(NONE);
    this.nextBracket = new Int32Array(n + 1).fill(NONE);
    this.parenClose = new Int32Array(n + 1).fill(NONE);
    this.nextBreak = new Int32Array(n + 1).fill(NONE);
    this.wordChars = new Int32Array(n + 1);
    this.boldClose = { "*": new Int32Array(n + 1).fill(NONE), "_": new Int32Array(n + 1).fill(NONE) };
    this.emClose = { "*": new Int32Array(n + 1).fill(NONE), "_": new Int32Array(n + 1).fill(NONE) };

    const parens: number[] = [];
    for (let i = 0; i < n; i++) {
      const ch = s[i];
      this.wordChars[i + 1] = this.wordChars[i] + (isWordChar(ch) ? 1 : 0);
      if ((ch === "*" || ch === "_" || ch === "`") && s[i - 1] !== ch) {
        let j = i;
        while (s[j] === ch) j++;
        this.runLen[i] = j - i;
      }
      if (ch === "(") parens.push(i);
      else if (ch === ")") {
        const open = parens.pop();
        if (open !== undefined) this.parenClose[open] = i;
      } else if (isSpace(ch)) parens.length = 0;
    }

    // Right to left: the next of each thing at or after every index.
    let bracket = NONE;
    let lineBreak = NONE;
    const bold = { "*": NONE, "_": NONE };
    const em = { "*": NONE, "_": NONE };
    let codeRuns = new Map<number, number>();
    for (let i = n - 1; i >= 0; i--) {
      const ch = s[i];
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
        const closes = !isSpace(before) && (d === "*" || !isWordChar(after));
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
    if (ch === "[") {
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
      const mayOpen = ch === "*" || !isWordChar(before);
      if (len >= 2 && mayOpen && !isSpace(s[i + 2])) {
        const close = t.boldClose[ch][i + 2];
        if (close !== NONE && close + 2 <= end && t.hasWords(i + 2, close)) {
          flush();
          out.push({ kind: "strong", children: inline(t, i + 2, close) });
          i = close + 2;
          continue;
        }
      }
      if (len === 1 && !isWordChar(before) && !isSpace(s[i + 1])) {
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

/** The reply as blocks of text, bold and emphasis; [] for a blank one. */
export function formatReply(reply: string): ReplyBlock[] {
  return blocksOf(reply).map((b): ReplyBlock => {
    switch (b.kind) {
      case "bullets":
        return { kind: "bullets", items: b.items.map(inlineOf) };
      case "numbers":
        return { kind: "numbers", items: b.items.map((x) => ({ n: x.n, children: inlineOf(x.text) })) };
      default:
        return { kind: b.kind, children: inlineOf(b.text) };
    }
  });
}
