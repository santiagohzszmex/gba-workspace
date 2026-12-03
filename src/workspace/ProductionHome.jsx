import React from 'react';
import { ArrowRight, CalendarDays, ClipboardCheck, PenLine, UserPlus } from 'lucide-react';
import { EDITION_SECTIONS, SECTION_GUIDE, homeSummary } from './homeModel.mjs';
import { nextStep } from './documentModel';
import { deadlineStatus, deliveryGroup } from './deadlines.mjs';

// Para lo ya entregado importa en qué etapa va, no el plazo de entrega.
const STAGE = { review: 'Espera la revisión del área', area_approved: 'Aprobada por el área · sigue QA', in_qa: 'En revisión de QA', qa_approved: 'Falta la aprobación final', published: 'Publicada' };
import { PRODUCTION_KINDS, productionKind, productionNoun } from './productionKinds.mjs';
import './productionHome.css';

function TaskRow({ task, detail, onOpen, now }) {
  const status = deadlineStatus(task, now), delivered = deliveryGroup(task) === 'delivered';
  return <li><button type="button" onClick={onOpen}>
    <span className="gw-home-title">{task.title || 'Sin título'}</span>
    {detail && <span className="gw-home-detail">{detail}</span>}
    {delivered ? <span className="gw-home-due">{task.qa_blocked ? 'QA detuvo la entrega' : STAGE[task.state] || 'Entregada'}</span> : <span className="gw-home-due" data-tone={status.tone || undefined}>{status.key === 'none' ? 'Sin fecha' : `${status.text} · ${status.label}`}</span>}
  </button></li>;
}

function HomeCard({ id, icon: Icon, title, summary, empty, more, onMore, children }) {
  return <section className="gw-home-card" aria-labelledby={`gw-home-${id}`}>
    <h2 id={`gw-home-${id}`}><Icon size={16} aria-hidden="true" />{title} <span>{summary.total}</span></h2>
    {summary.total ? <ul>{children}</ul> : <p className="gw-home-empty">{empty}</p>}
    {summary.total > summary.rows.length && onMore && <button type="button" className="gw-home-more" onClick={onMore}>{more} ({summary.total})<ArrowRight size={14} aria-hidden="true" /></button>}
  </section>;
}

export default function ProductionHome({ project, data, actorId, sections, recommended, onSection, onPick, now }) {
  const summary = homeSummary(data, project.id, actorId);
  const area = task => (data.areas || []).find(item => item.id === task.area_id)?.name;
  const noun = productionNoun(project);
  const has = id => sections.includes(id);
  const guide = sections.filter(id => id !== 'home');
  return <section className="gw-wk gw-home" aria-label={`Inicio de la ${noun}`}>
    <div className="gw-wk-head"><div><h1>{project.title}</h1><p>{PRODUCTION_KINDS[productionKind(project)]} · Aquí ves lo que te toca y dónde encontrar cada cosa.</p></div>
      {recommended && recommended !== 'home' && has(recommended) && <button type="button" className="gw-home-start" onClick={() => onSection(recommended)}>Ir a {EDITION_SECTIONS[recommended]}<ArrowRight size={15} aria-hidden="true" /></button>}
    </div>
    <div className="gw-home-grid">
      {has('work') && <HomeCard id="mine" icon={PenLine} title="Lo que te toca" summary={summary.mine} empty={`No tienes entregas pendientes en esta ${noun}.`} more="Ver todo en Mi trabajo" onMore={() => onSection('work')}>
        {summary.mine.rows.map(task => <TaskRow key={task.id} task={task} now={now} detail={nextStep(task, true)} onOpen={() => onPick(task, 'work')} />)}
      </HomeCard>}
      {has('reviews') && <HomeCard id="reviews" icon={ClipboardCheck} title="Espera tu revisión" summary={summary.reviews} empty="Nada espera tu revisión por ahora." more="Ver todo en Revisión" onMore={() => onSection('reviews')}>
        {summary.reviews.rows.map(task => <TaskRow key={task.id} task={task} now={now} detail={area(task)} onOpen={() => onPick(task, 'reviews')} />)}
      </HomeCard>}
      {has('assignments') && <HomeCard id="unassigned" icon={UserPlus} title="Sin persona asignada" summary={summary.unassigned} empty="Todos los trabajos tienen a alguien asignado." more="Ver todo en Asignaciones" onMore={() => onSection('assignments')}>
        {summary.unassigned.rows.map(task => <TaskRow key={task.id} task={task} now={now} detail={area(task)} onOpen={() => onPick(task, 'assignments')} />)}
      </HomeCard>}
      <HomeCard id="upcoming" icon={CalendarDays} title="Fechas límite" summary={summary.upcoming} empty="No hay fechas límite pendientes." more="Ver el calendario" onMore={() => onSection('calendar')}>
        {summary.upcoming.rows.map(task => <TaskRow key={task.id} task={task} now={now} detail={area(task)} onOpen={() => onPick(task)} />)}
      </HomeCard>
    </div>
    <section className="gw-home-guide" aria-labelledby="gw-home-guide">
      <h2 id="gw-home-guide">Dónde está cada cosa</h2>
      <ul>{guide.map(id => <li key={id}><button type="button" onClick={() => onSection(id)}>
        <strong>{EDITION_SECTIONS[id]}{id === recommended && <small>Empieza aquí</small>}</strong><span>{SECTION_GUIDE[id]}</span>
      </button></li>)}</ul>
    </section>
  </section>;
}
