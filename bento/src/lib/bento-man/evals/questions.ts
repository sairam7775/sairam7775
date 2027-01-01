/** The eval's question counter (a secondary signal; see scenarios.ts). */
/** How many questions a reply asks the traveller: its sentences that end
 *  in a question mark (Japanese: ？ or ending か。), leaving out a question
 *  inside quotes (「」 too) or a link, and a "Why …?" he answers himself in
 *  the next sentence of the same paragraph ("Why Fushimi Inari first? At
 *  6am it is quiet."). A floor, never a scenario's only check: what the
 *  questions say is read by a person. */
export function questionsIn(text: string): number {
  const bare = text
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/"[^"\n]*"|“[^”\n]*”|「[^」\n]*」/g, " ");
  let n = 0;
  for (const paragraph of bare.split(/\n+/)) {
    const sentences = paragraph.match(/[^.!?？。]+(?:[.!?？。]+|$)/g)?.map((x) => x.trim()).filter(Boolean) ?? [];
    sentences.forEach((x, i) => {
      const asks = /[?？]$/.test(x) || /か。$/.test(x);
      if (!asks) return;
      const next = sentences[i + 1];
      const answered = /^(?:why|how come)\b/i.test(x) && next !== undefined && !/[?？]$|か。$/.test(next);
      if (!answered) n++;
    });
  }
  return n;
}
