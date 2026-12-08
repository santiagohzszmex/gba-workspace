import { dayNumber, deadlineInstant } from './deadlines.mjs';

const dayMs = 86_400_000;
export const calendarDate = day => new Date(day * dayMs);
export const calendarDay = value => dayNumber(deadlineInstant(value));

export function calendarMonth(day, offset = 0) {
  const date = calendarDate(day);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1) / dayMs;
}

export function monthDays(month) {
  const first = month - (calendarDate(month).getUTCDay() + 6) % 7;
  const next = calendarMonth(month, 1);
  const length = Math.ceil((next - first) / 7) * 7;
  return Array.from({ length }, (_, index) => first + index);
}

export function indexCalendarDays(days, entries) {
  return new Map(days.map(day => [day, entries.filter(entry => entry.start <= day && day <= entry.end)]));
}

export function busiestCalendarDays(index, today, month) {
  const next = calendarMonth(month, 1);
  return [...index]
    .filter(([day]) => day >= Math.max(today, month) && day < next)
    .map(([day, entries]) => ({ day, count: entries.filter(entry => entry.start === day && entry.planned).length }))
    .filter(({ count }) => count > 1)
    .sort((a, b) => b.count - a.count || a.day - b.day)
    .slice(0, 3);
}
