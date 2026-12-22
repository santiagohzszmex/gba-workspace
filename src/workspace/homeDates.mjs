import { locale, tr } from './i18n.mjs';
import { calendarDate } from './calendarModel.mjs';

// Fechas y ratos como se dicen («1 h 28», «jueves», «jue 24»), para el inicio de los tres espacios. `day` es el número de día.
export const clockText = at => `${Math.floor(at / 60)}:${String(Math.round(at % 60)).padStart(2, '0')}`;
export function spanText(total) {
  const hours = Math.floor(total / 60), rest = Math.round(total % 60);
  return !hours ? tr('{n} min', { n: rest }) : rest ? `${hours} h ${String(rest).padStart(2, '0')}` : hours === 1 ? tr('1 hora') : tr('{n} horas', { n: hours });
}
export const formatDay = (day, options) => new Intl.DateTimeFormat(locale(), { ...options, timeZone: 'UTC' }).format(calendarDate(day)).replaceAll('.', '');
export const weekdayName = day => formatDay(day, { weekday: 'long' });
export const longDay = day => formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' });
export const dayMonth = day => formatDay(day, { day: 'numeric', month: 'long' });
export const shortDay = day => formatDay(day, { weekday: 'short' }).toLowerCase();
export const monthName = (day, style = 'long') => formatDay(day, { month: style });
export const dayOfMonth = day => calendarDate(day).getUTCDate();
// «hoy», «mañana», «jue 24» o, si es de otro mes, «sáb 10 abr».
export const nearDay = (day, today) => day === today ? tr('hoy') : day === today + 1 ? tr('mañana')
  : `${shortDay(day)} ${dayOfMonth(day)}${day - today > 20 || day < today ? ` ${monthName(day, 'short').toLowerCase()}` : ''}`;
