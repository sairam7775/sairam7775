/** Every date from `from` to `to`, both included, as YYYY-MM-DD, for a
 *  closure of many days (`closedDates`). */
export function datesFrom(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = Date.parse(`${from}T00:00:00Z`); d <= Date.parse(`${to}T00:00:00Z`); d += 86_400_000) out.push(new Date(d).toISOString().slice(0, 10));
  return out;
}
