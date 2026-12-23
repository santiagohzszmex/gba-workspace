import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NotebookPen, Plus, Trash2 } from 'lucide-react';
import { DocumentContext } from './DocumentContext';
import PersonalDocument from './PersonalDocument';
import { EMPTY_DOCUMENT } from './documentModel';
import { clockText, dayMonth, formatDay } from './homeDates.mjs';
import { forDay } from './PersonalDay.jsx';
import { kindOf, normalize, subjectByName } from './personalModel.mjs';
import { subjectStyle } from './PersonalSubjects.jsx';
import './personalDocuments.css';
import { tr } from './i18n.mjs';

// Documentos de Mi espacio: el editor siempre está a la vista y la lista queda al lado.
// Una hoja nueva no existe en la cuenta hasta que escribes algo, así no se juntan documentos vacíos.

const personalContext = { actorId: '', gateway: '', originals: {}, candidates: async () => [] };
const written = changes => Boolean(changes.title?.trim()) || 'content' in changes;

function Editor({ api, docId, draft, subjects, registered, task, today, onCreated, onSaved, onMissing, onDeleted, onTask, notify }) {
  const [doc, setDoc] = useState(() => docId ? null : { title: draft.title || '', subject: draft.subject || '', content: EMPTY_DOCUMENT });
  const [status, setStatus] = useState(docId ? 'Abriendo…' : '');
  const [confirm, setConfirm] = useState(false);
  const [mount, setMount] = useState(0);
  const current = useRef(null), pending = useRef({}), timer = useRef(null), saving = useRef(null);
  const calls = useRef({}); calls.current = { onCreated, onSaved, onMissing, notify };
  useEffect(() => {
    if (!docId || current.current?.id === docId) return undefined;
    let alive = true;
    api.openDocument(docId).then(row => { if (alive) { current.current = row; setDoc(row); setStatus('Guardado'); } })
      .catch(error => { if (alive) { notify(error.message); onMissing(docId); } });
    return () => { alive = false; };
  }, [docId]);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (saving.current) await saving.current;
    const changes = pending.current;
    if (!Object.keys(changes).length || (!current.current && (docId || !written(changes)))) return;
    pending.current = {};
    setStatus('Guardando…');
    const fresh = !current.current;
    const request = fresh ? api.createDocument({ title: draft.title || '', subject: draft.subject || '', ...changes }) : api.updateDocument(current.current, changes);
    saving.current = request.then(row => {
      current.current = { ...current.current, ...row };
      setStatus(Object.keys(pending.current).length ? 'Guardando…' : 'Guardado');
      calls.current[fresh ? 'onCreated' : 'onSaved']({ ...row, content: undefined });
    }).catch(async error => {
      if (error.code === 'conflict') {
        const latest = await api.openDocument(current.current.id).catch(() => null);
        if (latest) { current.current = latest; setDoc(latest); setMount(value => value + 1); }
        setStatus('Guardado');
      } else { pending.current = { ...changes, ...pending.current }; setStatus('No se guardó · vuelve a intentarlo'); }
      calls.current.notify(error.message);
    }).finally(() => { saving.current = null; });
    await saving.current;
  }, [api]);
  // Al cambiar de documento, salir o dejar la app en segundo plano, se guarda lo que falte.
  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') void flush(); };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); clearTimeout(timer.current); void flush(); };
  }, [flush]);

  function change(changes) {
    pending.current = { ...pending.current, ...changes };
    setDoc(value => ({ ...value, ...('title' in changes && { title: changes.title }), ...('subject' in changes && { subject: changes.subject }) }));
    if (current.current || written(pending.current)) setStatus('Cambios sin guardar');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 900);
  }
  async function remove() {
    clearTimeout(timer.current); pending.current = {};
    if (saving.current) await saving.current;
    try { await api.deleteDocument(current.current); onDeleted(current.current); } catch (error) { notify(error.message); }
  }

  if (!doc) return <p className="gw-edu-empty" role="status">{tr(status)}</p>;
  const area = subjectByName(registered, doc.subject);
  return <DocumentContext.Provider value={personalContext}>
    <PersonalDocument key={mount} document={{ ...doc, title: doc.title || '' }} onChange={change} focus={docId ? '' : draft.title ? 'text' : draft.focus ? 'title' : ''}
      placeholder={tr('Empieza a escribir…')}
      lead={<>
        {status && <span className="gw-ps-save" role="status" data-state={status === 'Guardado' ? 'ok' : status.startsWith('No') ? 'error' : undefined}>{tr(status)}</span>}
        {current.current && (confirm ? <span className="gw-ps-danger"><span>{tr('¿Eliminar este documento?')}</span><button type="button" onClick={() => setConfirm(false)}>{tr('Cancelar')}</button><button type="button" className="gw-ps-delete" onClick={remove}>{tr('Eliminar')}</button></span>
          : <button type="button" className="gw-docs-trash" aria-label={tr('Eliminar documento')} title={tr('Eliminar documento')} onClick={() => setConfirm(true)}><Trash2 size={17} aria-hidden="true" /></button>)}
      </>}
      meta={<div className="gw-docs-meta">
        <label style={subjectStyle(area?.color)} data-set={doc.subject ? '' : undefined}><i aria-hidden="true" /><span className="gw-sr-only">{tr('Materia o área')}</span>
          <select value={doc.subject || ''} onChange={event => change({ subject: event.target.value })}>
            <option value="">{tr('Sin materia')}</option>
            {[...new Set([...subjects, doc.subject].filter(Boolean))].map(name => <option key={name} value={name}>{name}</option>)}
          </select></label>
        {task && <button type="button" onClick={() => onTask(task)}>{[tr('Tarea: {title}', { title: task.title }), task.day != null && !task.done_at && (task.day >= today ? forDay(task.day, today) : tr('Atrasada'))].filter(Boolean).join(', ')}</button>}
      </div>} />
  </DocumentContext.Provider>;
}

export default function DocumentsDesk({ api, documents, all, tasks, subjects, registered, today, minuteOf, current: openId, filter, onFilter, lesson, draft, onOpen, onNew, onCreated, onSaved, onDeleted, onMissing, onTask, notify }) {
  const list = useRef(null);
  // Una hoja nueva conserva su editor cuando la cuenta le da su identificador: nada se reinicia mientras escribes.
  const born = useRef({}), blanks = useRef(0);
  const found = all.find(doc => doc.id === openId);
  const fresh = draft && !found && openId === draft.key;
  const docId = found ? found.id : fresh ? '' : documents[0]?.id || '';
  const page = docId || fresh ? draft : { key: `blank:${blanks.current}:${filter}`, subject: filter };
  const areas = [...new Set(all.map(doc => doc.subject).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const when = value => { const at = minuteOf(value); return at.day === today ? clockText(at.minute) : at.day === today - 1 ? tr('ayer') : formatDay(at.day, { day: 'numeric', month: 'short' }); };
  // Apuntes de la clase en la que estás: los de hoy, si ya los empezaste, o una hoja con su nombre puesto.
  const notes = lesson && kindOf(lesson) === 'materia' ? tr('Apuntes de {name}, {day}', { name: lesson.name, day: dayMonth(today) }) : '';
  const started = notes && all.find(doc => normalize(doc.title) === normalize(notes));
  useEffect(() => { list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [docId]);

  return <div className="gw-docs">
    <div role="navigation" className="gw-docs-side" aria-label={tr('Tus documentos')}>
      <h1 className="gw-sr-only">{tr('Documentos')}</h1>
      <div className="gw-docs-start">
        <button type="button" className="gw-docs-new" onClick={() => onNew({ subject: filter, focus: true })}><Plus size={18} aria-hidden="true" />{tr('Nuevo documento')}</button>
        {notes && docId !== started?.id && <button type="button" className="gw-docs-class" style={subjectStyle(lesson.color)} onClick={() => started ? onOpen(started.id) : onNew({ title: notes, subject: lesson.name })}>
          <NotebookPen size={18} aria-hidden="true" /><span><b>{tr('Apuntes de {name}', { name: lesson.name })}</b><small>{started ? tr('Sigue los de hoy') : tr('Para la clase de hoy')}</small></span></button>}
      </div>
      {areas.length > 1 && <select className="gw-docs-filter" aria-label={tr('Filtrar por materia o proyecto')} value={filter} onChange={event => onFilter(event.target.value)}>
        <option value="">{tr('Todos los documentos')}</option>{[...new Set([...areas, filter].filter(Boolean))].map(name => <option key={name} value={name}>{name}</option>)}</select>}
      <ul ref={list}>
        {!docId && <li><button type="button" aria-current="true"><b>{page.title || tr('Hoja nueva')}</b><small>{tr('Se guarda al escribir')}</small></button></li>}
        {documents.map(doc => <li key={doc.id}><button type="button" aria-current={doc.id === docId || undefined} style={subjectStyle(subjectByName(registered, doc.subject)?.color)} onClick={() => onOpen(doc.id)}>
          <b>{doc.title || tr('Sin título')}</b><small>{doc.subject && <><i aria-hidden="true" />{doc.subject}, </>}{doc.updated_at && when(doc.updated_at)}</small></button></li>)}
      </ul>
    </div>
    <Editor key={born.current[docId] || docId || page.key} api={api} docId={docId} draft={page} subjects={subjects} registered={registered} today={today} notify={notify}
      task={docId ? tasks.find(item => item.document_id === docId) : null} onTask={onTask} onMissing={onMissing} onSaved={onSaved} onDeleted={onDeleted}
      onCreated={row => { born.current[row.id] = page.key; blanks.current += 1; onCreated(row, page.key); }} />
  </div>;
}
