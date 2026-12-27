import React from 'react';
import { Check } from 'lucide-react';
import { tr } from './i18n.mjs';
import { Tile } from './HomeKit.jsx';
import { shortDay, weekdayName } from './homeDates.mjs';
import { SUBJECT_COLORS } from './personalModel.mjs';
import { midSentence } from './activityWords.mjs';
import { habitsTotal, habitsView } from './personalHabits.mjs';
import { pop } from './motion.mjs';
import './personalHabits.css';

// Mi espacio · Actividades de la semana: se marcan con un toque, hoy o un día que ya pasó.
export const timesText = (done, goal) => tr('{done} de {goal}', { done, goal });

// `tall`: los siete días a todo lo alto de la tarjeta, cuando sólo hay una actividad.
export function WeekMarks({ row, busy, onMark, tall = false }) {
  return <div className="hb-week" data-tall={tall || undefined} role="group" aria-label={tr('{name}, esta semana', { name: row.area.name })}>{row.days.map(item => <button type="button" key={item.day}
    aria-pressed={item.state === 'done'} data-today={item.today || undefined} data-planned={item.planned || undefined} data-skip={item.state === 'skipped' || undefined} disabled={busy || item.future}
    aria-label={tr('{name}, {day}', { name: row.area.name, day: item.today ? tr('hoy') : weekdayName(item.day) })} onClick={event => { pop(event.currentTarget); onMark(row.area, item.day, item.state === 'done' ? null : 'done'); }}>
    {item.state === 'done' ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : <span>{shortDay(item.day)[0].toUpperCase()}</span>}</button>)}</div>;
}

export function HabitsCard({ form, tint, areas, checkins, today, busy, onMark, onOpen }) {
  const rows = habitsView(areas, checkins, today), total = habitsTotal(rows);
  const next = rows.find(row => row.days.some(item => item.today && item.planned && !item.state));
  const only = rows.length === 1 ? rows[0] : null;
  const list = form === 's' || only ? null : <ul className="hb-rows">{rows.map(row => <li key={row.area.id}><span><b>{row.area.name}</b><small>{timesText(row.done, row.goal)}</small></span><WeekMarks row={row} busy={busy} onMark={onMark} /></li>)}</ul>;
  return <Tile {...(tint || { tone: SUBJECT_COLORS.tierra.ink })} title={only ? only.area.name : tr('Actividades')} big={total.done} say={total.goal === 1 ? tr('de 1 vez esta semana') : tr('de {n} veces esta semana', { n: total.goal })} list={list} onOpen={onOpen}
    foot={total.done >= total.goal ? tr('Semana completa') : next && tr('Hoy toca {name}', { name: midSentence(next.area) })}>
    {only ? <WeekMarks row={only} busy={busy} onMark={onMark} tall /> : <div className="hb-pips" aria-hidden="true">{rows.slice(0, 5).map(row => <p key={row.area.id}><span>{row.area.name}</span>{Array.from({ length: row.goal }, (_, i) => <i key={i} data-on={i < row.done || undefined} />)}</p>)}</div>}</Tile>;
}

// «¿Cuándo?»: días y hora fijos, o cuántas veces por semana. En lo personal, además, puede no llevar la cuenta.
export function HabitWhen({ fixed, weekly, name, canFix = true, canSkip = false, onFixed, onWeekly, children }) {
  return <div className="hb-when">
    {canFix && <div className="hb-switch" role="group" aria-label={tr('¿Cuándo?')}>{[[false, tr('Cuando pueda')], [true, tr('Días y hora fijos')]].map(([value, label]) => <button type="button" key={label} aria-pressed={fixed === value} onClick={() => onFixed(value)}>{label}</button>)}</div>}
    {fixed && canFix ? children : <div className="hb-times"><span>{tr('Veces por semana')}</span><div role="group" aria-label={name ? tr('{name}: veces por semana', { name }) : tr('Veces por semana')}>
      {canSkip && <button type="button" data-skip aria-pressed={!weekly} onClick={() => onWeekly(null)}>{tr('Sin contar')}</button>}
      {[1, 2, 3, 4, 5, 6, 7].map(times => <button type="button" key={times} aria-pressed={weekly === times} onClick={() => onWeekly(times)}>{times}</button>)}</div></div>}
  </div>;
}
