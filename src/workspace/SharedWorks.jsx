import React, { useEffect, useRef, useState } from 'react';
import { EditionTabs } from './WorkspaceNavigation';
import ArtistSharedWork from './ArtistSharedWork';
import SaveNotice from './SaveNotice';
import { useArtistStore } from './artistStore';
import { downloadItem } from './artistMedia';
import { documentMarkdown } from './documentModel';
import { workColor } from './artistDay.mjs';
import { tr } from './i18n.mjs';
import './artistSpace.css';

// «Compartidas contigo»: las obras de otros artistas en las que colaboras. Cada obra llega del servidor con sólo tu parte
// y cada cosa que haces la escribe el servidor sobre lo último guardado; aquí no hay un espacio que pisar.
export default function SharedWorks({ api, works, target = null, onChanged }) {
  const store = useArtistStore();
  const [picked, setPicked] = useState(target?.share || '');
  const [work, setWork] = useState(null);
  const [stamps, setStamps] = useState({});
  const [moved, setMoved] = useState(null); // Documento que siguió en una copia: { from, to }.
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [failed, setFailed] = useState(false);
  const share = works.some(item => item.share === picked) ? picked : works[0]?.share || '';
  const current = useRef(null); current.current = work;
  const active = useRef(share); active.current = share;
  const drafts = useRef(new Map()); // Documentos que se están escribiendo: { item, changes, base }.
  const timer = useRef(null), queue = useRef(Promise.resolve());

  useEffect(() => { if (target?.share) setPicked(target.share); }, [target]);

  // Lo que manda el servidor. Lo que estás escribiendo no se toca; un documento que cambió otra persona se vuelve a leer.
  function receive(next, { from = share, saved = '' } = {}) {
    if (!next?.project || active.current !== from) return;
    const before = current.current;
    const documents = next.documents.map(item => { const draft = drafts.current.get(item.id); return draft ? { ...item, ...draft.changes } : item; });
    const outside = before?.share === next.share ? next.documents.filter(item => { const old = before.documents.find(row => row.id === item.id); return old && item.id !== saved && !drafts.current.has(item.id) && old.updatedAt !== item.updatedAt; }).map(item => item.id) : [];
    if (outside.length) setStamps(now => ({ ...now, ...Object.fromEntries(outside.map(id => [id, (now[id] || 0) + 1])) }));
    const shown = { ...next, documents }; current.current = shown; setWork(shown);
  }
  async function look(force = false) {
    if (!share || (document.hidden && !force)) return;
    try {
      const next = await api.work(share, force ? null : current.current?.share === share ? current.current.revision : null);
      setFailed(false);
      if (!next.unchanged) receive(next);
    } catch (error) {
      if (error.code === '42501') { setWork(null); setNotice(error.message); onChanged(); } else if (!current.current) setFailed(true);
    }
  }
  const looking = useRef(look); looking.current = look;
  useEffect(() => {
    setWork(null); current.current = null; setFailed(false);
    if (!share) return undefined;
    void looking.current(true);
    const run = () => void looking.current(), every = setInterval(run, 8000);
    window.addEventListener('focus', run); document.addEventListener('visibilitychange', run);
    return () => { void save(); clearInterval(every); window.removeEventListener('focus', run); document.removeEventListener('visibilitychange', run); };
  }, [share]); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(operation, message = '') {
    setBusy(true);
    try { const next = await operation(); receive(next); if (message) setNotice(message); return true; }
    catch (error) { setNotice(error.message || tr('No pudimos guardar el cambio.')); if (['42501', 'P0002'].includes(error.code)) { void look(true); onChanged(); } return false; }
    finally { setBusy(false); }
  }
  const act = (action, data, message) => run(() => api.act(share, action, data), message);
  // Las conversaciones entregan la lista completa: aquí sólo se manda lo que se agregó o se quitó.
  const talk = kind => (item, comments, removed) => {
    if (removed) return act(`${kind}.uncomment`, { id: item.id, comment: removed.id }, tr('Mensaje quitado.'));
    const added = comments.find(comment => !(item.comments || []).some(row => row.id === comment.id));
    return added ? act(`${kind}.comment`, { id: item.id, comment: added.id, text: added.text, ...(added.at != null && { at: added.at }) }) : true;
  };
  async function answer(value) {
    setBusy(true);
    try { const next = await api.answer(share, value); if (value === 'active') { receive(next); setNotice(tr('Ya estás en la obra.')); } else { setWork(null); setNotice(value === 'left' ? tr('Saliste de la obra.') : tr('Le avisamos que ahora no.')); } }
    catch (error) { setNotice(error.message); }
    finally { setBusy(false); onChanged(); }
  }

  // Escribir en un documento: se guarda solo, con una pausa breve y en orden.
  function write(item, changes) {
    const stored = current.current?.documents.find(row => row.id === item.id);
    if (!stored || !(('title' in changes && changes.title !== stored.title) || ('content' in changes && documentMarkdown(changes.content) !== documentMarkdown(stored.content)))) return;
    const draft = drafts.current.get(item.id) || { base: stored.updatedAt, changes: {} };
    drafts.current.set(item.id, { ...draft, share, changes: { ...draft.changes, ...changes } });
    const shown = { ...current.current, documents: current.current.documents.map(row => row.id === item.id ? { ...row, ...changes } : row) };
    current.current = shown; setWork(shown);
    clearTimeout(timer.current); timer.current = setTimeout(() => void save(), 900);
  }
  function save() {
    clearTimeout(timer.current); timer.current = null;
    queue.current = queue.current.then(async () => {
      for (const [id, draft] of [...drafts.current]) {
        try {
          const next = await api.act(draft.share, 'document.save', { id, base: draft.base, ...draft.changes });
          const now = drafts.current.get(id), stored = next.documents.find(row => row.id === id);
          if (next.copied) {
            // Otra persona lo cambió mientras escribías. Tu texto completo está en la copia.
            // Se abre la copia para seguir ahí: así no se hace otra cada vez que los dos escriben.
            drafts.current.delete(id);
            if (now !== draft) { drafts.current.set(next.copied, { share: draft.share, base: next.documents.find(row => row.id === next.copied)?.updatedAt, changes: now.changes }); timer.current ||= setTimeout(() => void save(), 900); }
            setStamps(all => ({ ...all, [id]: (all[id] || 0) + 1 })); setMoved({ from: id, to: next.copied }); receive(next, { from: draft.share, saved: id });
            setNotice(tr('Alguien más está escribiendo en ese documento. Tu texto quedó en una copia: sigue aquí.'));
          } else {
            // Si seguiste escribiendo mientras se guardaba, eso se queda pendiente sobre la versión nueva.
            if (now === draft) drafts.current.delete(id); else { drafts.current.set(id, { ...now, base: stored?.updatedAt }); timer.current ||= setTimeout(() => void save(), 900); }
            receive(next, { from: draft.share, saved: id });
          }
        } catch (error) {
          setNotice(error.code === '42501' ? error.message : tr('Todavía no se guarda lo que escribiste. Lo intentamos otra vez.'));
          if (error.code === '42501') drafts.current.delete(id); else timer.current ||= setTimeout(() => void save(), 6000);
        }
      }
    });
    return queue.current;
  }
  useEffect(() => {
    const warn = event => { if (drafts.current.size) event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  async function download(item) { try { await downloadItem(item, store); } catch (error) { setNotice(error.message); } }

  return <div className="gw-artist" style={{ '--artist-accent': workColor(work?.project) }}>
    {works.length > 0 && <EditionTabs projects={works.map(item => ({ id: item.share, title: item.title }))} selectedId={share} busy={false} label={tr('Compartidas')} listLabel={tr('Obras que comparten contigo')} onSelect={setPicked} />}
    <div className="ar-main" id="workspace-edition-panel" role="tabpanel" aria-labelledby={`workspace-edition-${share}`}>
      {work ? <ArtistSharedWork key={work.share} mode="guest" shared={work} target={target?.share === share ? target : null} stamps={stamps} moved={moved} busy={busy} onAnswer={answer} onLeave={() => answer('left')}
        onToggle={task => act('task.done', { id: task.id, done: !task.done }, task.done ? tr('Pendiente reabierto.') : tr('Pendiente terminado.'))}
        onTaskComments={talk('task')} onVersionComments={talk('version')} onDocumentChange={write} onDownload={download}
        onAddVersion={file => run(() => api.addVersion(share, file), tr('Versión guardada.'))} />
        : !works.length ? <p className="ar-empty">{tr('Por ahora nadie comparte una obra contigo.')}</p>
        : failed ? <div className="ar-empty"><p>{tr('No pudimos abrir la obra.')}</p><button type="button" className="ar-secondary" onClick={() => void look(true)}>{tr('Reintentar')}</button></div>
        : <p className="ar-empty" role="status">{tr('Abriendo la obra…')}</p>}
    </div>
    <SaveNotice message={notice} onDismiss={() => setNotice('')} />
  </div>;
}
