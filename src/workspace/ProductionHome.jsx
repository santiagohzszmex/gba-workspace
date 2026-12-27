import React, { useState } from 'react';
import SaveNotice from './SaveNotice';
import { ArrowRight, Palette, Plus, Send } from 'lucide-react';
import { calendarDay } from './calendarModel.mjs';
import { EDITION_SECTIONS, SECTION_GUIDE } from './homeModel.mjs';
import { nextStep } from './documentModel';
import { initials } from './artistModel.mjs';
import { STAGES, dueDay, studioOpening, studioPeople, studioPieces, studioRelease, submittedAt, toRemind } from './studioDay.mjs';
import { dayMonth, dayOfMonth, longDay, nearDay, shortDay } from './homeDates.mjs';
import { countWord, tr } from './i18n.mjs';
import { normalizePhone } from './phoneHome.mjs';
import { arrangeDesk, isNewcomer, keepHidden } from './deskLayout.mjs';
import HomeDesk, { GOLD, HomeOpen, MiniWeek, Tile } from './HomeKit.jsx';
import { useMentis } from './mentisContext.mjs';
import { SUBJECT_COLORS } from './personalModel.mjs';
import './studioDay.css';

// Inicio de cada producción de estudio: una frase dice qué te espera y el tablero enseña dónde va cada pieza y quién la tiene.
// Quien coordina ve además a la gente; quien sólo entrega, lo que viene. Las reglas están en studioDay.mjs.

const upper = text => text.replace(/^./, letter => letter.toUpperCase());
const titleOf = task => task.title || tr('Sin título');
const lateText = over => !over ? tr('Venció hoy') : over === 1 ? tr('1 día tarde') : tr('{n} días tarde', { n: over });

// Lo que dice la barra de cada pieza: cuánto lleva contigo, cuánto va tarde, para cuándo es o a quién espera.
function pieceText({ task, stage, turn, late, waited, over, due }, today) {
  if (turn === 'review') return waited == null ? tr('Te toca') : !waited ? tr('Llegó hoy') : waited === 1 ? tr('1 día contigo') : tr('{n} días contigo', { n: waited });
  if (turn === 'assign') return tr('Falta asignarla');
  if (task.qa_blocked) return tr('QA la detuvo');
  if (task.state === 'blocked') return tr('Está detenida');
  if (stage) return [null, tr('Espera al área'), task.state === 'area_approved' ? tr('Lista para QA') : tr('Espera a QA'), task.final_approved_by ? tr('Lista para publicar') : tr('Espera a Dirección'), tr('Publicada')][stage];
  if (late) return lateText(over);
  if (task.state === 'changes_requested') return tr('Con correcciones');
  return due == null ? tr('Sin fecha') : tr('Para {day}', { day: nearDay(due, today) });
}

// El color de cada tarjeta cuando es chica: los pigmentos de Grana.
const TONES = { board: SUBJECT_COLORS.carmin.ink, people: SUBJECT_COLORS.anil.ink, release: SUBJECT_COLORS.jade.ink, late: SUBJECT_COLORS.tierra.ink };
const Blocks = ({ person }) => ['review', 'late', 'doing'].flatMap(kind => Array.from({ length: Math.min(6, person[kind]) }, (_, index) => <i key={kind + index} data-k={kind} />));

const Face = ({ name, me }) => <span className="gs-av" aria-hidden="true">{me ? tr('TÚ') : initials(name)}</span>;

function BoardCard({ form, tint, pieces, person, today, actorId, onOpen }) {
  const [filter, setFilter] = useState('all'), [all, setAll] = useState(false);
  const mine = pieces.filter(piece => piece.turn), late = pieces.filter(piece => piece.late), reviews = mine.filter(piece => piece.turn === 'review');
  const heading = reviews.length && reviews.length === mine.length ? tr('Te toca revisar') : tr('Te toca');
  // Cada renglón es una pieza: qué tan lleno está dice en qué etapa va.
  const tile = { ...(tint || { tone: TONES.board }), title: heading, big: mine.length, say: pieces.length === 1 ? tr('de 1 pieza') : tr('de {n} piezas', { n: pieces.length }),
    foot: late.length > 0 && (late.length === 1 ? tr('1 va tarde') : tr('{n} van tarde', { n: late.length })) };
  if (form === 's') return <Tile {...tile}>
    <div className="gs-lines" aria-hidden="true">{pieces.slice(0, 9).map(piece => <i key={piece.task.id} data-k={piece.late ? 'late' : piece.turn ? 'mine' : undefined} style={{ '--n': `${(piece.stage + 1) * 20}%` }} />)}</div></Tile>;
  if (form === 'm') {
    // Todas las que siguen en camino, las tuyas primero.
    const list = pieces.filter(piece => piece.stage < 4 || piece.turn);
    return <Tile {...tile} list={list.length ? <ul className="gs-list">{list.slice(0, 12).map(piece => <li key={piece.task.id}><button type="button" className="gs-item" onClick={() => onOpen(piece)}>
        <span><b>{titleOf(piece.task)}</b><small>{tr(STAGES[piece.stage])}</small></span><time data-late={piece.late || undefined}>{pieceText(piece, today)}</time>
        <span className="gs-steps" data-tone={piece.late ? 'late' : piece.turn ? 'mine' : undefined} aria-hidden="true">{STAGES.map((name, index) => <i key={name} data-on={index <= piece.stage || undefined} />)}</span>
      </button></li>)}</ul> : <p>{tr('Todo está publicado.')}</p>} />;
  }
  const picked = piece => filter === 'mine' ? piece.turn : filter === 'late' ? piece.late : true;
  const filters = [['all', tr('Todas')], mine.length && ['mine', tr('Me tocan, {n}', { n: mine.length })], late.length && ['late', tr('Van tarde, {n}', { n: late.length })]].filter(Boolean);
  const shown = all || filter !== 'all' ? pieces : pieces.slice(0, 10);
  return <>
    <div className="gs-hd"><h2>{tr('Dónde va cada pieza y quién la tiene')}</h2>
      {filters.length > 1 && <div className="gs-fil" role="group" aria-label={tr('Resaltar')}>{filters.map(([id, label]) => <button type="button" key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}</div>}</div>
    <div>
      <div className="gs-row" data-head aria-hidden="true"><span />{STAGES.map(stage => <span key={stage}>{tr(stage)}</span>)}</div>
      {shown.map(piece => {
        const { task, stage, turn, late: behind } = piece, who = person(task.responsible_id), own = task.responsible_id === actorId, text = pieceText(piece, today);
        const face = turn ? { me: true } : !stage && who ? { name: who, me: own } : null;
        return <button type="button" className="gs-row" key={task.id} data-tone={behind ? 'late' : turn ? 'mine' : undefined} data-dim={!picked(piece) || undefined} onClick={() => onOpen(piece)}
          aria-label={[titleOf(task), tr(STAGES[stage]), text].join('. ')}>
          <span className="gs-name"><b>{titleOf(task)}</b><small>{own ? tr('{area}, tuya', { area: piece.area }) : who ? tr('{area}, de {name}', { area: piece.area, name: who }) : piece.area}</small></span>
          <span className="gs-run" style={{ '--k': stage + 1 }} data-alone={!face || undefined}><span>{text}</span>{face && <Face {...face} />}</span>
          <span className="gs-seg">{STAGES.map((name, index) => <i key={name} data-on={index <= stage || undefined} />)}<span>{tr(STAGES[stage])}</span></span>
        </button>;
      })}
    </div>
    {shown.length < pieces.length && <button type="button" className="gh-link" onClick={() => setAll(true)}>{tr('Ver las {n} piezas', { n: pieces.length })}</button>}
  </>;
}

function loadText(person) {
  const parts = [person.review && tr('{n} por revisar', { n: person.review }), person.late && (person.late === 1 ? tr('1 va tarde') : tr('{n} van tarde', { n: person.late })), person.doing && tr('{n} en proceso', { n: person.doing })].filter(Boolean);
  return parts.length ? parts.join(', ') : person.me ? tr('Nada por ahora') : tr('Ya entregó todo: puede tomar algo más');
}
function PeopleCard({ form, tint, people, onSection, canTeam }) {
  const name = person => person.me ? tr('Tú') : person.name;
  if (form === 's') {
    const top = people.reduce((best, person) => person.total > (best?.total || 0) ? person : best, null), free = people.find(person => !person.me && !person.total);
    return <Tile {...(tint || { tone: TONES.people })} title={tr('Quién tiene más')} text={top ? name(top) : tr('Nadie tiene pendientes')} say={top && loadText(top)} foot={free && tr('{name} está libre', { name: free.name })}>
      <div className="gs-mini" aria-hidden="true">{people.filter(person => person.total).slice(0, 8).map(person => <div key={person.id}><Face name={person.name} me={person.me} /><Blocks person={person} /></div>)}</div></Tile>;
  }
  const free = people.find(person => !person.me && !person.total), total = people.reduce((sum, person) => sum + person.total, 0);
  return <Tile {...(tint || { tone: TONES.people })} title={tr('Quién tiene qué ahora')} big={total} say={total === 1 ? tr('pendiente') : tr('pendientes')} foot={free && tr('{name} está libre', { name: free.name })} list={<><ul className="gs-ppl">{people.slice(0, 7).map(person => <li key={person.id}><Face name={person.name} me={person.me} /><b>{name(person)}</b>
      <div className="gs-load"><Blocks person={person} /><span>{loadText(person)}</span></div></li>)}</ul>
    {canTeam && people.length > 7 && <button type="button" className="gh-link gh-end" onClick={() => onSection('team')}>{tr('Ver a todo el equipo')}</button>}</>} />;
}

function ReleaseCard({ form, tint, project, release }) {
  const { day, days, today, event, total, published, top } = release;
  const tally = tr('{n} de {total} publicadas', { n: published, total });
  // Un trazo por día; si falta mucho, uno por semana.
  const step = days > 45 ? 7 : 1, bars = days > 0 ? Math.ceil(days / step) + 1 : 0;
  const calendar = bars > 0 && <div className="gs-cal" aria-hidden="true">{Array.from({ length: bars }, (_, index) => <i key={index} data-k={!index ? 'today' : index === bars - 1 ? 'goal' : undefined} />)}</div>;
  const date = nearDay(day, today), foot = total > 0 && tally;
  const tile = !days ? { ...(tint || { tone: TONES.release }), title: longDay(day), text: event ? tr('{name} es hoy', { name: event }) : tr('{name} sale hoy', { name: project.title }), foot }
    : { ...(tint || { tone: days < 0 ? TONES.late : TONES.release }), title: event || (days < 0 ? tr('Debía salir') : tr('Sale en')), big: Math.abs(days),
      say: days < 0 ? tr('días atrás, {date}', { date }) : days === 1 ? tr('día, {date}', { date }) : tr('días, {date}', { date }), foot };
  if (form === 's') return <Tile {...tile}>{calendar}</Tile>;
  const text = !total ? tr('Todavía no hay piezas.') : published === total ? tr('Todo está publicado.') : [
    !published ? tr('Todavía no hay piezas publicadas.') : published === 1 ? tr('Una de {total} ya está publicada.', { total }) : tr('{n} de {total} ya están publicadas.', { n: published, total }),
    top?.stage === 3 ? top.task.final_approved_by ? tr('La más avanzada ya está aprobada: falta publicarla.') : top.turn === 'review' ? tr('La más avanzada sólo necesita tu aprobación final.') : tr('La más avanzada sólo espera la aprobación final.')
      : top?.stage === 2 ? tr('La más avanzada está en QA.') : top?.stage === 1 ? tr('La más avanzada está en revisión de su área.') : null].filter(Boolean).join(' ');
  return <Tile {...tile} list={<div className="gs-when-out"><p>{text}</p>
    {bars > 0 && <div className="gs-time">{calendar}
      <div className="gs-ends"><span>{tr('hoy')}, {nearDay(today, today - 2)}</span><span>{longDay(day).replace(',', '')}</span></div></div>}</div>} />;
}

function UpcomingCard({ form, tint, rows, today, area, actorId, onOpen, onCalendar }) {
  const tile = { ...(tint || GOLD), title: tr('Lo que viene'), text: rows.length ? nearDay(dueDay(rows[0]), today) : tr('No hay entregas de hoy en adelante.') };
  const week = <MiniWeek days={Array.from({ length: 7 }, (_, index) => ({ key: index, now: !index, letter: shortDay(today + index)[0].toUpperCase(), blocks: rows.filter(task => dueDay(task) === today + index).map(() => null), number: dayOfMonth(today + index), names: rows.filter(task => dueDay(task) === today + index).map(titleOf) }))} />;
  if (form === 's' || !rows.length) return <Tile {...tile} foot={rows[0] && titleOf(rows[0])}>{week}</Tile>;
  return <Tile {...tile} list={<><ul className="gs-list">{rows.slice(0, 6).map(task => <li key={task.id}><button type="button" className="gs-item" onClick={() => onOpen(task)}>
      <span><b>{titleOf(task)}</b><small>{[task.responsible_id === actorId && tr('Tuya'), area(task)].filter(Boolean).join(', ')}</small></span><time className="gs-when">{nearDay(dueDay(task), today)}</time></button></li>)}</ul>
    {onCalendar && <button type="button" className="gh-link gh-end" onClick={onCalendar}>{tr('Ver el calendario')}</button>}</>}>{week}</Tile>;
}

// La frase, su explicación y el botón principal.
function openingText({ opening, data, project, person, today, recommended }) {
  const { kind, piece, late, counts, next } = opening, task = piece?.task, name = task && titleOf(task);
  const also = counts.reviews === 1 ? tr('Además, una entrega espera tu revisión.') : counts.reviews ? tr('Además, {n} entregas esperan tu revisión.', { n: countWord(counts.reviews) }) : null;
  const when = piece?.due == null ? null : piece.due === today ? tr('Se entrega hoy.') : piece.due === today + 1 ? tr('Se entrega mañana.') : tr('Se entrega el {day}.', { day: longDay(piece.due) });
  const join = (...parts) => parts.filter(Boolean).join(' ');
  if (kind === 'review') {
    const first = counts.reviews === 1 ? tr('{name} espera tu revisión', { name }) : tr('{n} entregas esperan tu revisión', { n: upper(countWord(counts.reviews)) });
    const second = late.length === 1 ? tr('otra va tarde') : late.length ? tr('{n} van tarde', { n: countWord(late.length) }) : null;
    const sent = submittedAt(task, data), who = person(task.responsible_id), ago = sent ? today - calendarDay(sent) : null;
    const wait = piece.waited == null ? null : !piece.waited ? tr('llegó hoy') : piece.waited === 1 ? tr('lleva 1 día contigo') : tr('lleva {n} días contigo', { n: piece.waited });
    return { title: second ? tr('{a} y {b}.', { a: first, b: second }) : `${first}.`, action: name.length <= 34 ? tr('Revisar {name}', { name }) : tr('Revisarla ahora'),
      sub: counts.reviews === 1 ? who && ago != null ? !ago ? tr('La entregó {name} hoy.', { name: who }) : ago === 1 ? tr('La entregó {name} ayer.', { name: who }) : tr('La entregó {name} hace {n} días.', { name: who, n: ago }) : tr('Apruébala o pide cambios con indicaciones claras.')
        : wait ? piece.waited ? tr('Empieza por {name}: {wait} y es la que más ha esperado.', { name, wait }) : tr('Empieza por {name}: {wait}.', { name, wait }) : tr('Empieza por {name}.', { name }) };
  }
  if (kind === 'team') return { title: late.length === 1 ? tr('{name} va tarde.', { name }) : tr('{n} entregas van tarde.', { n: upper(countWord(late.length)) }), action: tr('Ver la entrega'),
    sub: late.length === 1 ? [person(task.responsible_id) && tr('La tiene {name}.', { name: person(task.responsible_id) }), piece.over > 0 && `${lateText(piece.over)}.`].filter(Boolean).join(' ') : tr('La más atrasada es {name}: {wait}.', { name, wait: lateText(piece.over).toLowerCase() }) };
  if (kind === 'fix') return { title: task.qa_blocked ? tr('QA detuvo {name}.', { name }) : tr('Te pidieron cambios en {name}.', { name }), action: tr('Abrir y corregir'), sub: join(when, also) };
  if (kind === 'late') return { title: !piece.over ? tr('{name} venció hoy.', { name }) : piece.over === 1 ? tr('{name} va 1 día tarde.', { name }) : tr('{name} va {n} días tarde.', { name, n: piece.over }), action: tr('Abrir la entrega'), sub: join(tr(nextStep(task, true)), also) };
  if (kind === 'assign') return { title: counts.unassigned === 1 ? tr('{name} todavía no tiene a nadie.', { name }) : tr('{n} entregas todavía no tienen a nadie.', { n: upper(countWord(counts.unassigned)) }), action: tr('Asignar {name}', { name }), sub: join(counts.unassigned > 1 && tr('Empieza por {name}.', { name }), when) };
  if (kind === 'calm') return { title: tr('Nada te espera en {name}.', { name: project.title }), action: recommended && recommended !== 'home' ? tr('Ir a {name}', { name: tr(EDITION_SECTIONS[recommended]) }) : null,
    sub: next ? tr('Lo que viene: {name}, {day}.', { name: titleOf(next), day: nearDay(dueDay(next), today) }) : tr('Puedes consultar lo que el equipo ya preparó.') };
  return { title: piece.due == null || piece.due < today ? tr('Lo que sigue: {what}.', { what: name }) : piece.due === today ? tr('Hoy entregas {name}.', { name }) : piece.due === today + 1 ? tr('Mañana entregas {name}.', { name }) : tr('Entregas {name} el {day}.', { name, day: longDay(piece.due) }),
    action: tr('Abrir la entrega'), sub: join(tr(nextStep(task, true)), also) };
}

function StudioOpen({ project, data, opening, actorId, today, now, person, recommended, canCreate, onPick, onSection, onRemind }) {
  const [writing, setWriting] = useState(false), [text, setText] = useState(''), [sending, setSending] = useState(false), [note, setNote] = useState('');
  // Producción recién creada, para quien puede darle trabajo.
  const fresh = canCreate && opening.kind === 'calm' && !data.tasks.some(task => task.project_id === project.id);
  const copy = fresh ? { title: tr('{name} empieza aquí.', { name: project.title }), sub: tr('Crea el primer trabajo: qué es, quién lo hace y para cuándo.'), action: null }
    : openingText({ opening, data, project, person, today, recommended });
  const targets = onRemind ? toRemind({ late: opening.late, data, actorId, now }) : [];
  const names = [...new Set(targets.map(piece => person(piece.task.responsible_id)).filter(Boolean))];
  const list = names.length > 1 ? tr('{a} y {b}', { a: names.slice(0, -1).join(', '), b: names.at(-1) }) : names[0] || tr('quien la tiene');
  async function send(event) {
    event.preventDefault();
    if (sending || !text.trim()) return;
    setSending(true); setNote('');
    let sent = 0;
    for (const { task } of targets) if (await onRemind(task, text.trim())) sent++;
    setSending(false);
    if (sent === targets.length) { setWriting(false); setNote(tr('Listo. Se lo mandaste a {list}.', { list })); } else setNote(tr('No se pudo mandar todo. Vuelve a intentarlo.'));
  }
  return <HomeOpen when={`${project.title}, ${longDay(today).replace(',', '')}`} title={copy.title} sub={copy.sub}>
    {!writing && <div className="gh-acts">
      {copy.action && <button type="button" className="gh-btn" onClick={() => opening.piece ? onPick(opening.piece.task, opening.section) : onSection(recommended)}>{copy.action}</button>}
      {targets.length > 0 && <button type="button" className="gh-btn" data-alt onClick={() => { setText(tr('Hola, ¿cómo vas con esta entrega? Si algo te detiene, dime y lo vemos.')); setNote(''); setWriting(true); }}>{targets.length === 1 ? tr('Recordarle a {name}', { name: list }) : tr('Recordarles a los que van tarde')}</button>}
      {canCreate && <button type="button" className="gh-btn" data-alt={!fresh || undefined} onClick={() => onSection('assignments')}><Plus size={16} aria-hidden="true" />{tr('Nuevo trabajo')}</button>}
    </div>}
    {writing && <form className="gs-remind" onSubmit={send}>
      <label>{targets.length === 1 ? tr('Le llega a {list} en la conversación de su entrega.', { list }) : tr('Les llega a {list} en la conversación de cada entrega.', { list })}
        <textarea value={text} maxLength={600} onChange={event => setText(event.target.value)} autoFocus /></label>
      <div className="gh-acts"><button type="submit" className="gh-btn" disabled={sending || !text.trim() || !targets.length}><Send size={15} aria-hidden="true" />{sending ? tr('Enviando…') : tr('Enviar')}</button>
        <button type="button" className="gh-btn" data-alt disabled={sending} onClick={() => setWriting(false)}>{tr('Cancelar')}</button></div>
    </form>}
    <SaveNotice message={note} onDismiss={() => setNote('')} />
  </HomeOpen>;
}

// Widgets del inicio y su lugar al empezar. El acomodo vale para todas las producciones y se guarda en este dispositivo.
const STUDIO_DESK = {
  board: { label: 'Dónde va cada pieza', w: 24, h: 14, minW: 5, minH: 5 },
  people: { label: 'Quién tiene qué', w: 12, h: 8, minW: 5, minH: 5 },
  release: { label: 'Fecha de salida', w: 12, h: 8, minW: 5, minH: 5 },
  upcoming: { label: 'Lo que viene', w: 12, h: 8, minW: 5, minH: 5 }
};

const phoneSaved = saved => normalizePhone(saved, ['mentis', ...Object.keys(STUDIO_DESK)]);
function useStudioLayout(actorId, phone = false) {
  const key = `gba-workspace-studio-home:${actorId || ''}${phone ? ':telefono' : ''}`;
  // Un acomodo del inicio anterior (con widgets que ya no existen) empieza de nuevo.
  const read = () => { try { const saved = JSON.parse(globalThis.localStorage?.getItem(key) || 'null'); if (phone) return phoneSaved(saved); return Array.isArray(saved) && saved.every(item => isNewcomer(item?.id) || STUDIO_DESK[item?.id]) ? saved : null; } catch { return null; } };
  const [state, setState] = useState(() => ({ key, layout: read() }));
  const layout = state.key === key ? state.layout : read();
  return [layout, next => {
    setState({ key, layout: next });
    try { if (next) localStorage.setItem(key, JSON.stringify(next)); else localStorage.removeItem(key); } catch { /* Sin almacenamiento, vale mientras la ventana siga abierta. */ }
  }];
}

export default function ProductionHome({ project, data, actorId, sections, recommended, onSection, onPick, onRemind, look, onColors, now = new Date() }) {
  const has = id => sections.includes(id), today = calendarDay(now), coordinates = has('team') || has('assignments');
  const person = id => (data.members || []).find(member => member.user_id === id)?.display_name;
  const area = task => (data.areas || []).find(item => item.id === task.area_id)?.name;
  const pieces = studioPieces({ data, projectId: project.id, actorId, sections, now });
  const opening = studioOpening({ data, projectId: project.id, actorId, sections, coordinates, pieces, now });
  const people = coordinates ? studioPeople({ data, pieces, actorId }) : [], release = studioRelease({ project, data, pieces, now });
  const soon = pieces.filter(piece => !piece.stage && piece.due != null && !piece.late).sort((a, b) => a.due - b.due).map(piece => piece.task);
  const open = piece => onPick(piece.task, { review: 'reviews', work: 'work', assign: 'assignments' }[piece.turn]);
  const [layout, saveLayout] = useStudioLayout(actorId), [phone, savePhone] = useStudioLayout(actorId, true);
  const mentis = useMentis(), rules = mentis ? { mentis: mentis.rule, ...STUDIO_DESK } : STUDIO_DESK;
  const available = Object.keys(rules).filter(id => id === 'board' ? pieces.length > 0 : id === 'people' ? people.length > 1 : id === 'release' ? Boolean(release) : true);
  const start = Object.keys(rules).filter(id => id !== 'upcoming' || !available.includes('people') || !available.includes('release')).map(id => mentis && id === 'board' ? { id, w: 14 } : { id });
  const widgets = {
    ...(mentis && { mentis: mentis.widget }),
    board: { forms: ['s', 'm', 'l'], narrow: 'l', render: form => <BoardCard form={form} tint={look?.tints.board} pieces={pieces} person={person} today={today} actorId={actorId} onOpen={open} /> },
    people: { render: form => <PeopleCard form={form} tint={look?.tints.people} people={people} canTeam={has('team')} onSection={onSection} /> },
    release: { render: form => <ReleaseCard form={form} tint={look?.tints.release} project={project} release={release} /> },
    upcoming: { optional: !start.some(item => item.id === 'upcoming'), render: form => <UpcomingCard form={form} tint={look?.tints.upcoming} rows={soon} today={today} area={area} actorId={actorId} onOpen={task => onPick(task)} onCalendar={has('calendar') ? () => onSection('calendar') : null} /> }
  };
  const guide = sections.filter(id => id !== 'home');
  return <div className="gh gs" data-look={look?.mode} style={look?.home}>
    <StudioOpen project={project} data={data} opening={opening} actorId={actorId} today={today} now={now} person={person} recommended={recommended} canCreate={has('assignments')} onPick={onPick} onSection={onSection} onRemind={onRemind} />
    <HomeDesk tools={onColors && <button type="button" className="gw-desk-customize" onClick={onColors}><Palette size={15} aria-hidden="true" />{tr('Colores de la producción')}</button>} widgets={widgets} rules={rules} available={available} natural={!layout} layout={arrangeDesk(layout, rules, available, start)}
      onChange={next => saveLayout(keepHidden(next, layout, available, start))} onReset={() => saveLayout(null)} phone={phone} onPhone={savePhone} />
    {guide.length > 0 && <details className="gs-guide" open={!pieces.length}>
      <summary>{tr('¿Dónde está cada cosa?')}</summary>
      <ul>{guide.map(id => <li key={id}><button type="button" onClick={() => onSection(id)}><strong>{tr(EDITION_SECTIONS[id])} <ArrowRight size={13} aria-hidden="true" /></strong><span>{tr(SECTION_GUIDE[id])}</span></button></li>)}</ul>
    </details>}
  </div>;
}
