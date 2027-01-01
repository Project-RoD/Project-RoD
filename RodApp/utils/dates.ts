import type { Texts } from '../constants/texts';

export type Group = 'today' | 'thisWeek' | 'earlier';

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
// Rounded, because a day has 23 or 25 hours when the clock changes
const daysAgo = (date: Date, now: Date) => Math.round((+startOfDay(now) - +startOfDay(date)) / (24 * 60 * 60 * 1000));

export function groupOf(date: Date, now = new Date()): Group {
  const days = daysAgo(date, now);
  return days <= 0 ? 'today' : days < 7 ? 'thisWeek' : 'earlier';
}

const timeOf = (date: Date, { timeMark }: Texts['dates']) => (
  [date.getHours(), date.getMinutes()].map((n) => String(n).padStart(2, '0')).join(timeMark)
);

function dayText(date: Date, { months, dayInMonth }: Texts['dates'], now: Date): string {
  const month = months[date.getMonth()];
  // The day doesn't matter that much when it's long ago, but the year does
  return date.getFullYear() === now.getFullYear() ? dayInMonth(date.getDate(), month) : `${month} ${date.getFullYear()}`;
}

/** For a chat: the time today, the day this week, and the date before that. */
export function whenText(date: Date, texts: Texts['dates'], now = new Date()): string {
  const group = groupOf(date, now);
  if (group === 'today') return timeOf(date, texts);
  return group === 'thisWeek' ? texts.days[date.getDay()] : dayText(date, texts, now);
}

/** For the news: the time today, then "yesterday", and the date before that. */
export function publishedText(date: Date, texts: Texts['dates'], now = new Date()): string {
  const days = daysAgo(date, now);
  if (days <= 0) return `${texts.today} ${timeOf(date, texts)}`;
  return days === 1 ? texts.yesterday : texts.dayInMonth(date.getDate(), texts.months[date.getMonth()]);
}

/** At the top of Hjem, such as "Tirsdag 29. desember". */
export const longDate = (date: Date, { longDays, longMonths, dayInMonth, dayAndDate }: Texts['dates']) => (
  dayAndDate(longDays[date.getDay()], dayInMonth(date.getDate(), longMonths[date.getMonth()]))
);
