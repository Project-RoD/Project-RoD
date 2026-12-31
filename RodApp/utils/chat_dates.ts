import type { Texts } from '../constants/texts';

export type Group = 'today' | 'thisWeek' | 'earlier';

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
// Rounded, because a day has 23 or 25 hours when the clock changes
const daysAgo = (date: Date, now: Date) => Math.round((+startOfDay(now) - +startOfDay(date)) / (24 * 60 * 60 * 1000));

export function groupOf(date: Date, now = new Date()): Group {
  const days = daysAgo(date, now);
  return days <= 0 ? 'today' : days < 7 ? 'thisWeek' : 'earlier';
}

/** Short: the time today, the day this week, and the date before that. */
export function whenText(date: Date, { days, months }: Texts['dates'], now = new Date()): string {
  const group = groupOf(date, now);
  if (group === 'today') return [date.getHours(), date.getMinutes()].map((n) => String(n).padStart(2, '0')).join('.');
  if (group === 'thisWeek') return days[date.getDay()];
  const month = months[date.getMonth()];
  // The day doesn't matter that much when it's long ago, but the year does
  return date.getFullYear() === now.getFullYear() ? `${date.getDate()}. ${month}` : `${month} ${date.getFullYear()}`;
}
