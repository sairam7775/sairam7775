import type { ReactNode } from "react";
import { formatInline, formatReply, type Inline, type ReplyList } from "@/lib/bento-man/format-reply";

/** One of Bento Man's replies, with its light markdown read
 *  (`lib/bento-man/format-reply.ts`): bold is `strong`, lists are real `ul`
 *  and `ol` (nested inside their item), a heading is a bold line, a rule a
 *  thin line. Built from text nodes only, so HTML in a reply shows as the
 *  characters it is, and nothing is a link. Only for his replies: the
 *  traveller's own messages are shown as typed. */
export function ReplyText({ text }: { text: string }) {
  return (
    <div className="space-y-2 whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed">
      {formatReply(text).map((b, i) => {
        switch (b.kind) {
          case "heading":
            return <p key={i}><strong>{words(b.children)}</strong></p>;
          case "rule":
            return <hr key={i} className="border-rule" />;
          case "bullets":
          case "numbers":
            return <List key={i} list={b} />;
          default:
            return <p key={i}>{words(b.children)}</p>;
        }
      })}
    </div>
  );
}

/** A short model-written line (a city's reason on a route proposal): its
 *  bold and emphasis only, inline, never a list or a link. */
export function ReplyInline({ text }: { text: string }) {
  return <>{words(formatInline(text))}</>;
}

function List({ list, nested = false }: { list: ReplyList; nested?: boolean }) {
  const items = list.items.map((item, j) => (
    <li key={j} value={list.kind === "numbers" ? list.items[j].n : undefined}>
      {words(item.children)}
      {item.sub?.map((sub, k) => <List key={k} list={sub} nested />)}
    </li>
  ));
  // A nested list sits a little below its item's words, indented less.
  const gap = nested ? "mt-1 " : "";
  return list.kind === "numbers" ? (
    <ol start={list.items[0].n} className={`${gap}list-decimal space-y-1 ${nested ? "pl-5" : "pl-6"} marker:text-ink-3`}>{items}</ol>
  ) : (
    <ul className={`${gap}${nested ? "list-[circle] pl-4" : "list-disc pl-5"} space-y-1 marker:text-ink-3`}>{items}</ul>
  );
}

/** Neighbouring text is joined first, so the page holds the words as one
 *  run, as a screen reader and a copy should get them. */
function words(xs: Inline[]): ReactNode {
  const out: ReactNode[] = [];
  xs.forEach((x, i) => {
    const last = out.length - 1;
    if (x.kind === "text") {
      if (typeof out[last] === "string") out[last] += x.text;
      else out.push(x.text);
    } else {
      out.push(x.kind === "strong" ? <strong key={i}>{words(x.children)}</strong> : <em key={i}>{words(x.children)}</em>);
    }
  });
  return out;
}
