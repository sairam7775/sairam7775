/** A real calendar date written YYYY-MM-DD (2027-02-30 is refused). Shared
 *  by the seed export, which refuses one, and the reader of stored dates,
 *  which drops one. */
export function isCalendarDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
