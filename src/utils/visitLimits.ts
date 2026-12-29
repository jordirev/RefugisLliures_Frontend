import { addMonths, daysInMonth } from './dates';

export const MAX_NUM_VISITORS = 100;

export const MAX_VISIT_MONTHS_AHEAD = 12;

const madridDay = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' });

export function getTodayMadridDateString(now: Date = new Date()): string {
  const parts = madridDay.formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? String(now.getFullYear());
  const month = parts.find((p) => p.type === 'month')?.value ?? String(now.getMonth() + 1).padStart(2, '0');
  const day = parts.find((p) => p.type === 'day')?.value ?? String(now.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function getMaxVisitDateString(now: Date = new Date()): string {
  const today = getTodayMadridDateString(now);
  const month = addMonths(today.slice(0, 7), MAX_VISIT_MONTHS_AHEAD);
  const lastDay = daysInMonth(Number(month.slice(0, 4)), Number(month.slice(5)) - 1);
  return `${month}-${String(Math.min(Number(today.slice(8)), lastDay)).padStart(2, '0')}`;
}
