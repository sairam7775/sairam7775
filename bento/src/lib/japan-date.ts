/** Today's date in Japan, "YYYY-MM-DD": the day a trip is
 *  planned around, wherever the server or the traveller is. */
export function tokyoToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
