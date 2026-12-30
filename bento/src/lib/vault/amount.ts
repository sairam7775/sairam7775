/** A booking's cost as typed. Bento writes amounts "12,500" and
 *  "12,500.50"; anything it can't read one way only is refused, so a cost is
 *  never dropped or changed without a word. "12.500" is one of those: twelve
 *  and a half in one country, twelve thousand five hundred in another. */

/** Past this it is a slip, and too big for the stored yen figure. */
const MAX = 999_999_999;

export type Amount = { ok: true; value: number | null } | { ok: false };

export function parseAmount(raw: string): Amount {
  // Full-width digits and commas, as a Japanese keyboard types them.
  const s = raw.normalize("NFKC").trim();
  if (!s) return { ok: true, value: null };
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(s)) return { ok: false };
  const value = Number(s.replaceAll(",", ""));
  return value <= MAX ? { ok: true, value } : { ok: false };
}
