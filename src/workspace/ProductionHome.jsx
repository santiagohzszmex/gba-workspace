import { tr } from './i18n.mjs';
import React, { useState } from 'react';
import { ArrowRight, CalendarDays, CheckCircle2, ClipboardCheck, Compass, ListChecks, PenLine, Plus, RotateCcw, AlertTriangle, UserPlus } from 'lucide-react';
import { EDITION_SECTIONS, SECTION_GUIDE, homeFocus, homeProgress, homeSummary } from './homeModel.mjs';
import { nextStep } from './documentModel';
import { deadlineDate, deadlineInstant, deadlineStatus, deliveryGroup, mexicoParts, relativeDate } from './deadlines.mjs';
import { PRODUCTION_KINDS, productionKind, productionNoun } from './productionKinds.mjs';
import DeskBoard, { useWideDesk } from './DeskBoard.jsx';
import { arrangeDesk, keepHidden } from './deskLayout.mjs';
import './productionHome.css';

// Inicio de cada producción, con la misma claridad que Mi espacio:
// arriba una sola cosa (la que más urge para ti) con su acción; al lado, lo que viene con su fecha;
// abajo, el resto de tu lista sin repetir nada y, para quien coordina, cómo va la producción.

// Para lo ya entregado importa en qué etapa va, no el plazo de entrega.
const STAGE = { review: 'Espera la revisión del área', area_approved: 'Aprobada por el área · sigue QA', in_qa: 'En revisión de QA', qa_approved: 'Falta la aprobación final', published: 'Publicada' };
const MONTH = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const today = new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', weekday: 'long', day: 'numeric', month: 'long' });

const FOCUS = {
  fix: { icon: RotateCcw, label: 'Te pidieron cambios', action: 'Abrir y corregir' },
  late: { icon: AlertTriangle, label: 'Te toca · ya venció', action: 'Abrir entrega' },
  review: { icon: ClipboardCheck, label: 'Espera tu revisión', action: 'Revisar ahora' },
  soon: { icon: PenLine, label: 'Te toca pronto', action: 'Abrir entrega' },
  assign: { icon: UserPlus, label: 'Falta asignar', action: 'Asignar persona' },
  next: { icon: PenLine, label: 'Lo siguiente', action: 'Abrir entrega' }
};

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function DateTile({ value, tone }) {
  if (!value) return <span className="gw-home-date" data-empty="true" aria-hidden="true"><strong>—</strong><span>{tr("sin fecha")}</span></span>;
  const parts = mexicoParts(deadlineInstant(value));
  return <time className="gw-home-date" data-tone={tone || undefined} dateTime={deadlineInstant(value)} aria-hidden="true"><strong>{Number(parts.day)}</strong><span>{MONTH[Number(parts.month) - 1]}</span></time>;
}

function status(task, now) {
  if (deliveryGroup(task) === 'delivered') return { text: task.qa_blocked ? tr("QA detuvo la entrega") : STAGE[task.state] || tr("Entregada"), tone: '' };
  const s = deadlineStatus(task, now);
  return { text: s.key === 'none' ? tr("Sin fecha límite") : `${s.text} · ${s.label}`, tone: s.tone };
}

function Focus({ focus, area, person, noun, now, counts, recommended, onPick, onSection, individual }) {
  if (!focus) {
    const go = recommended && recommended !== 'home' ? recommended : null;
    return <section className="gw-home-focus" data-calm="true" aria-labelledby="gw-home-focus">
      <div className="gw-home-focus-label"><CheckCircle2 size={17} aria-hidden="true" />{tr("Estás al día")}</div>
      <h2 id="gw-home-focus">{individual ? tr("¿Qué sigue para tu obra?") : tr("Nada te espera por ahora")}</h2>
      <p>{individual ? tr("Anota un paso para retomarla cuando vuelvas.") : counts.canWork ? `No tienes entregas ni revisiones pendientes en esta ${noun}.` : `En esta ${noun} puedes consultar lo que el equipo ya preparó.`}</p>
      {individual ? <div className="gw-home-focus-actions"><button type="button" onClick={individual.onAddWork}>{tr("Nuevo pendiente")}<ArrowRight size={16} aria-hidden="true" /></button></div>
        : go && <div className="gw-home-focus-actions"><button type="button" onClick={() => onSection(go)}>Ir a {EDITION_SECTIONS[go]}<ArrowRight size={16} aria-hidden="true" /></button></div>}
    </section>;
  }
  const { task, kind, section } = focus, meta = FOCUS[kind], Icon = meta.icon, s = status(task, now);
  const detail = individual ? task.notes : kind === 'review' ? tr("Revísala y apruébala, o pide cambios con indicaciones claras.")
    : kind === 'assign' ? tr("Elige quién la hace y confirma su fecha límite.")
    : nextStep(task, true);
  const who = kind === 'review' && person(task.responsible_id) ? `Entregó ${person(task.responsible_id)}` : null;
  const rest = counts.mine + counts.reviews + counts.unassigned - 1;
  return <section className="gw-home-focus" data-kind={kind} aria-labelledby="gw-home-focus">
    <div className="gw-home-focus-label"><Icon size={17} aria-hidden="true" />{individual ? tr("Siguiente paso") : meta.label}</div>
    <h2 id="gw-home-focus">{task.title || tr("Sin título")}</h2>
    <p className="gw-home-focus-meta">{[area(task), who, s.text].filter(Boolean).join(' · ')}</p>
    {detail && <p>{detail}</p>}
    <div className="gw-home-focus-actions">
      <button type="button" onClick={() => onPick(task, section)}>{individual ? tr("Abrir pendiente") : meta.action}<ArrowRight size={16} aria-hidden="true" /></button>
    </div>
    {!individual && rest > 0 && <p className="gw-home-focus-more">{rest === 1 ? 'Además, te espera 1 cosa más.' : `Además, te esperan ${rest} cosas más.`}</p>}
  </section>;
}

function Group({ id, icon: Icon, title, rows, total, more, onMore, detail, onOpen, now }) {
  if (!total) return null;
  return <section className="gw-home-group" aria-labelledby={`gw-home-${id}`}>
    <h3 id={`gw-home-${id}`}><Icon size={15} aria-hidden="true" />{title}<span>{total}</span></h3>
    {rows.length > 0 && <ul>{rows.map(task => {
      const s = status(task, now);
      return <li key={task.id}><button type="button" onClick={() => onOpen(task)}>
        <span className="gw-home-title">{task.title || tr("Sin título")}</span>
        <span className="gw-home-detail">{detail(task)}</span>
        <span className="gw-home-due" data-tone={s.tone || undefined}>{s.text}</span>
      </button></li>;
    })}</ul>}
    {total > rows.length && <button type="button" className="gw-home-more" onClick={onMore}>{more}<ArrowRight size={14} aria-hidden="true" /></button>}
  </section>;
}

// Widgets del inicio y su lugar al empezar. El acomodo vale para todas las producciones y se guarda en este dispositivo.
const STUDIO_DESK = {
  focus: { label: 'Lo que más urge', w: 14, h: 8, minW: 8, minH: 5 },
  upcoming: { label: 'Lo que viene', w: 10, h: 10, minW: 6, minH: 4 },
  pending: { label: 'Pendiente', w: 14, h: 11, minW: 6, minH: 4 },
  progress: { label: 'Cómo va la producción', w: 10, h: 9, minW: 6, minH: 4 }
};
const STUDIO_START = Object.keys(STUDIO_DESK).map(id => ({ id }));

function useStudioLayout(actorId) {
  const key = `gba-workspace-studio-home:${actorId || ''}`;
  const read = () => { try { const saved = JSON.parse(globalThis.localStorage?.getItem(key) || 'null'); return Array.isArray(saved) ? saved.filter(item => STUDIO_DESK[item?.id]) : null; } catch { return null; } };
  const [state, setState] = useState(() => ({ key, layout: read() }));
  const layout = state.key === key ? state.layout : read();
  return [layout, next => {
    setState({ key, layout: next });
    try { if (next) localStorage.setItem(key, JSON.stringify(next)); else localStorage.removeItem(key); } catch { /* Sin almacenamiento, vale mientras la ventana siga abierta. */ }
  }];
}

export default function ProductionHome({ project, data, actorId, sections, recommended, onSection, onPick, now = new Date(), individual, children }) {
  const summary = homeSummary(data, project.id, actorId);
  const has = id => sections.includes(id);
  const visible = { mine: has('work') ? summary.mine : { total: 0, rows: [] }, reviews: has('reviews') ? summary.reviews : { total: 0, rows: [] }, unassigned: has('assignments') ? summary.unassigned : { total: 0, rows: [] }, upcoming: summary.upcoming };
  const focus = homeFocus(visible, now);
  const without = list => list.rows.filter(task => task.id !== focus?.task.id);
  const area = task => (data.areas || []).find(item => item.id === task.area_id)?.name;
  const person = id => (data.members || []).find(member => member.user_id === id)?.display_name;
  const noun = individual ? 'obra' : productionNoun(project);
  const coordinates = has('team') || has('assignments');
  const progress = coordinates ? homeProgress(data, project.id, now) : null;
  const guide = sections.filter(id => id !== 'home');
  const upcoming = without(summary.upcoming).slice(0, 5);
  const shownInAgenda = individual ? new Set(upcoming.map(task => task.id)) : new Set();
  const alsoPending = without(visible.mine).filter(task => !shownInAgenda.has(task.id));
  const remaining = visible.mine.total - (focus?.section === 'work' ? 1 : 0) - shownInAgenda.size;
  const lists = [
    { id: 'mine', icon: PenLine, title: individual ? tr("Por hacer") : tr("Te toca"), rows: alsoPending, total: remaining, more: `Ver todo en Mi trabajo`, section: 'work', detail: task => individual ? task.notes : nextStep(task, true) },
    { id: 'reviews', icon: ClipboardCheck, title: tr("Espera tu revisión"), rows: without(visible.reviews), total: visible.reviews.total - (focus?.section === 'reviews' ? 1 : 0), more: tr("Ver todo en Revisión"), section: 'reviews', detail: task => [area(task), person(task.responsible_id) && `entregó ${person(task.responsible_id)}`].filter(Boolean).join(' · ') },
    { id: 'unassigned', icon: UserPlus, title: tr("Sin persona asignada"), rows: without(visible.unassigned), total: visible.unassigned.total - (focus?.section === 'assignments' ? 1 : 0), more: tr("Ver todo en Asignaciones"), section: 'assignments', detail: task => area(task) || tr("Sin área") }
  ].filter(list => list.total > 0);
  const ends = project.ends_at ? `Cierra ${deadlineDate(project.ends_at)} (${relativeDate(project.ends_at, now)})` : null;

  const wide = useWideDesk();
  const [layout, saveLayout] = useStudioLayout(actorId);
  const desk = { ...STUDIO_DESK, progress: { ...STUDIO_DESK.progress, label: `Cómo va la ${noun}` } };
  const available = Object.keys(desk).filter(id => id === 'pending' ? lists.length > 0 : id === 'progress' ? progress?.total > 0 : true);
  const widgets = {
    focus: () => <Focus focus={focus} area={area} person={person} noun={noun} now={now} recommended={recommended} onPick={onPick} onSection={onSection} individual={individual}
        counts={{ canWork: has('work') || has('reviews') || has('assignments'), mine: visible.mine.total, reviews: visible.reviews.total, unassigned: visible.unassigned.total }} />,
    upcoming: () => <section className="gw-home-card gw-home-agenda" aria-labelledby="gw-home-upcoming">
      <div className="gw-home-card-head"><h2 id="gw-home-upcoming"><CalendarDays size={17} aria-hidden="true" />{tr("Lo que viene")}</h2>
        {has('calendar') && <button type="button" className="gw-home-link" onClick={() => onSection('calendar')}>{tr("Calendario")}<ArrowRight size={14} aria-hidden="true" /></button>}</div>
      {upcoming.length ? <ul>{upcoming.map(task => {
        const s = deadlineStatus(task, now), mine = task.responsible_id === actorId;
        return <li key={task.id}><button type="button" onClick={() => onPick(task)}>
          <DateTile value={task.due_at} tone={s.tone} />
          <span className="gw-home-agenda-copy"><strong>{task.title || tr("Sin título")}{mine && !individual && <small>{tr("Tú")}</small>}</strong>
            <span data-tone={s.tone || undefined}>{[relativeDate(task.due_at, now).replace(/^./, c => c.toUpperCase()), area(task)].filter(Boolean).join(' · ')}</span></span>
        </button></li>;
      })}</ul> : <p className="gw-home-empty">{summary.upcoming.total ? tr("No hay más fechas límite pendientes.") : tr("No hay fechas límite pendientes.")}</p>}
    </section>,
    pending: () => <section className="gw-home-card" aria-labelledby="gw-home-list">
      <div className="gw-home-card-head"><h2 id="gw-home-list"><ListChecks size={17} aria-hidden="true" />{focus ? tr("También pendiente") : tr("Pendiente")}</h2></div>
      {lists.map(list => <Group key={list.id} {...list} now={now} onOpen={task => onPick(task, list.section)} onMore={() => onSection(list.section)} />)}
    </section>,
    progress: () => <section className="gw-home-card gw-home-progress" aria-labelledby="gw-home-progress">
      <div className="gw-home-card-head"><h2 id="gw-home-progress"><Compass size={17} aria-hidden="true" />Cómo va la {noun}</h2>
        {has('team') && <button type="button" className="gw-home-link" onClick={() => onSection('team')}>{tr("Equipo")}<ArrowRight size={14} aria-hidden="true" /></button>}</div>
      <p className="gw-home-progress-total"><strong>{progress.delivered}</strong> de {plural(progress.total, 'entrega', 'entregas')} ya se entregaron</p>
      <div className="gw-home-bar" role="img" aria-label={`${progress.delivered} de ${progress.total} entregadas`}><span style={{ width: `${Math.round(progress.delivered / progress.total * 100)}%` }} /></div>
      <ul className="gw-home-facts">
        <li><strong>{progress.inReview}</strong>en revisión</li>
        <li><strong>{progress.published}</strong>{progress.published === 1 ? 'publicada' : 'publicadas'}</li>
        <li data-tone={progress.late ? 'late' : undefined}><strong>{progress.late}</strong>{progress.late === 1 ? 'vencida' : 'vencidas'}</li>
        <li data-tone={progress.unassigned ? 'soon' : undefined}><strong>{progress.unassigned}</strong>sin asignar</li>
      </ul>
    </section>
  };

  return <section className="gw-wk gw-home" aria-label={`Inicio de la ${noun}`}>
    <div className="gw-wk-head gw-home-head"><div><h1>{project.title}</h1>
      <p>{[individual?.label || PRODUCTION_KINDS[productionKind(project)], today.format(now).replace(/^./, c => c.toUpperCase()), ends].filter(Boolean).join(' · ')}</p></div>
      {(individual || has('assignments')) && <button type="button" className="gw-home-start" onClick={individual?.onAddWork ?? (() => onSection('assignments'))}><Plus size={15} aria-hidden="true" />{individual ? tr("Nuevo pendiente") : tr("Nuevo trabajo")}</button>}
    </div>

    {wide ? <DeskBoard layout={arrangeDesk(layout, desk, available, STUDIO_START)} rules={desk} available={available} render={widgets}
      onChange={next => saveLayout(keepHidden(next, layout, available, STUDIO_START))} onReset={() => saveLayout(null)} />
      : <div className="gw-home-top">{widgets.focus()}{widgets.upcoming()}</div>}

    {children}
    {!wide && (lists.length > 0 || progress?.total > 0) && <div className="gw-home-bottom" data-single={!progress?.total || !lists.length ? 'true' : undefined}>
      {lists.length > 0 && widgets.pending()}
      {progress?.total > 0 && widgets.progress()}
    </div>}

    {!individual && guide.length > 0 && <details className="gw-home-guide" open={!focus && !summary.upcoming.total}>
      <summary>¿Dónde está cada cosa en esta {noun}?</summary>
      <ul>{guide.map(id => <li key={id}><button type="button" onClick={() => onSection(id)}>
        <strong>{EDITION_SECTIONS[id]}{id === recommended && <small>{tr("Empieza aquí")}</small>}</strong><span>{SECTION_GUIDE[id]}</span>
      </button></li>)}</ul>
    </details>}
  </section>;
}
