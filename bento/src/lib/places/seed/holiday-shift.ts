/** 2027's public holidays, substitute days included (the Cabinet Office's
 *  list, cao.go.jp syukujitsu.csv, read 24 December 2026). 2028's come out
 *  in February 2027: add them then, or the dates below stop at 2027. */
export const HOLIDAYS_2027 = [
  "2027-01-01", "2027-01-11", "2027-02-11", "2027-02-23", "2027-03-21", "2027-03-22", "2027-04-29", "2027-05-03", "2027-05-04", "2027-05-05",
  "2027-07-19", "2027-08-11", "2027-09-20", "2027-09-23", "2027-10-11", "2027-11-03", "2027-11-23",
];

const HOLIDAYS = new Set(HOLIDAYS_2027);
const weekdayOf = (date: string): number => new Date(`${date}T00:00:00Z`).getUTCDay();
const dayAfter = (date: string): string => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** The dates a place shuts instead when its closing day is a public holiday
 *  and it opens: the first weekday after it that isn't a holiday, for
 *  `closedDates`. Their pages say 翌平日 (the next weekday) or only 翌日 (the
 *  next day); the calendars published for 2027 shut on that weekday either
 *  way (6 May after Golden Week, not the 4th or 5th). A place whose own
 *  calendar says otherwise has its dates written out instead. The holiday
 *  itself stays closed by `closedWeekdays`: Bento never sends anyone to a
 *  shut door, though it misses that opening. */
export function afterHoliday(closedWeekdays: number[]): string[] {
  const out = new Set<string>();
  for (const holiday of HOLIDAYS_2027) {
    if (!closedWeekdays.includes(weekdayOf(holiday))) continue;
    let d = dayAfter(holiday);
    while (HOLIDAYS.has(d) || weekdayOf(d) === 0 || weekdayOf(d) === 6) d = dayAfter(d);
    out.add(d);
  }
  return [...out].sort();
}

/** Every given weekday (0 = Sunday) of 2027 in the given months (1 =
 *  January), for a rule such as "every Tuesday in January". */
export function weekdaysIn2027(weekday: number, months: number[]): string[] {
  const out: string[] = [];
  for (let d = "2027-01-01"; d.startsWith("2027"); d = dayAfter(d)) {
    if (weekdayOf(d) === weekday && months.includes(Number(d.slice(5, 7)))) out.push(d);
  }
  return out;
}

/** The nth given weekday of each month of 2027 (the third Monday: 3, 1). */
export function nthWeekdayIn2027(n: number, weekday: number): string[] {
  return Array.from({ length: 12 }, (_, m) => weekdaysIn2027(weekday, [m + 1])[n - 1]);
}

/** Each date and the day after it. */
export function andDayAfter(dates: string[]): string[] {
  return [...new Set(dates.flatMap((d) => [d, dayAfter(d)]))].sort();
}

/** The dates that aren't 2027 public holidays: a place open on a holiday
 *  that falls on its closing day, and not shut the next day instead. */
export function exceptHolidays(dates: string[]): string[] {
  return dates.filter((d) => !HOLIDAYS.has(d));
}

/** The dates, a holiday among them moved to the day after it: a place open
 *  on the holiday and shut the next day (翌日) instead. */
export function holidaysToNextDay(dates: string[]): string[] {
  return [...new Set(dates.map((d) => (HOLIDAYS.has(d) ? dayAfter(d) : d)))].sort();
}
