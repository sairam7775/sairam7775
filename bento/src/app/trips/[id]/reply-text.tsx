import type { ReactNode } from "react";
import { formatReply, type Inline } from "@/lib/bento-man/format-reply";

/** One of Bento Man's replies, with its light markdown read
 *  (`lib/bento-man/format-reply.ts`): bold is `strong`, lists are real `ul`
 *  and `ol`, a heading is a bold line. Built from text nodes only, so HTML in
 *  a reply shows as the characters it is, and nothing is a link. Only for
 *  his replies: the traveller's own messages are shown as typed. */
export function ReplyText({ text }: { text: string }) {
  return (
    <div className="space-y-2 whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed">
      {formatReply(text).map((b, i) => {
        switch (b.kind) {
          case "heading":
            return <p key={i}><strong>{words(b.children)}</strong></p>;
          case "bullets":
            return (
              <ul key={i} className="list-disc space-y-1 pl-5 marker:text-ink-3">
                {b.items.map((item, j) => <li key={j}>{words(item)}</li>)}
              </ul>
            );
          case "numbers":
            return (
              <ol key={i} start={b.items[0].n} className="list-decimal space-y-1 pl-6 marker:text-ink-3">
                {b.items.map((item, j) => <li key={j} value={item.n}>{words(item.children)}</li>)}
              </ol>
            );
          default:
            return <p key={i}>{words(b.children)}</p>;
        }
      })}
    </div>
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
