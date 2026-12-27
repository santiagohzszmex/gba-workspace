import React, { useCallback, useEffect, useState } from 'react';
import { AudioLines, Cloud, FileAudio, FileText, Image, Lightbulb, MessageCircle, RotateCcw, Shapes, Trash2 } from 'lucide-react';
import { relativeTime } from './artistModel.mjs';
import { CLOUD_NAME, TRASH_DAYS, accountCloudView, canRestore, daysLeft, restoreToSpace, sizeText } from './cloudModel.mjs';
import { BRAND } from './brand.mjs';
import { tr } from './i18n.mjs';
import './cloud.css';

// «Almacenamiento»: cuánto llevas, qué app ocupa más y la papelera. Es el único lugar donde la nube se ve por sí sola;
// en lo demás sólo es donde ya vive tu trabajo.
export function CloudMeter({ usage }) {
  return <div className="cl-meter">
    <p className="cl-total"><Cloud size={22} aria-hidden="true" /><strong>{sizeText(usage.used)}</strong><span>{tr('de {size}', { size: sizeText(usage.limit) })}</span></p>
    <div className="cl-bar" role="img" aria-label={tr('Usas {used} de {limit}', { used: sizeText(usage.used), limit: sizeText(usage.limit) })}>
      {['grana', 'ultramar', 'mentis', 'trash'].map(app => usage[app] > 0 && <i key={app} data-app={app} style={{ width: `${usage[app] / Math.max(usage.limit, usage.used) * 100}%` }} />)}</div>
    {usage.share >= .9 && <p className="cl-low" role="status">{tr(usage.free ? 'Te queda poco espacio. Vaciar la papelera ayuda.' : 'Ya no cabe otro archivo. Vacía la papelera o quita algo que no uses.')}</p>}
  </div>;
}

const KIND = { document: FileText, personal: FileText, design: Shapes, file: FileAudio, idea: Lightbulb, version: AudioLines, cover: Image, photo: Image, talk: MessageCircle };
const APPS = { grana: BRAND.name, ultramar: 'Ultramar', mentis: 'Mentis' };

export function CloudPanel({ view, busy, onRestore, onForget }) {
  const [asking, setAsking] = useState(''); // Lo que se está por borrar para siempre: un id o «all».
  const { usage, trash } = view;
  const rows = [
    ['grana', BRAND.name, tr('Obras, audios, fotos y documentos')],
    ['ultramar', 'Ultramar', tr('Diseños guardados')],
    ...(usage.mentis > 0 ? [['mentis', 'Mentis', tr('Pláticas y recuerdos')]] : []),
    ['trash', tr('Papelera'), tr(trash.length === 1 ? '1 cosa' : '{n} cosas', { n: trash.length })],
  ];
  const confirm = async ids => { if (await onForget(ids) !== false) setAsking(''); };
  return <div className="cl-panel">
    <section>
      <CloudMeter usage={usage} />
      <ul className="cl-apps">{rows.map(([id, name, detail]) => <li key={id} data-app={id}><i aria-hidden="true" /><span>{name}<small>{detail}</small></span><b>{sizeText(usage[id])}</b></li>)}</ul>
      <p className="ar-muted cl-note">{tr('{cloud} guarda lo que haces en todas las apps de GBA. Cada app ve sólo lo suyo hasta que tú traes algo de otra.', { cloud: CLOUD_NAME })}</p>
    </section>
    <section aria-labelledby="cl-trash-title">
      <header className="cl-head"><h2 id="cl-trash-title">{tr('Papelera')}</h2>
        {trash.length > 1 && asking !== 'all' && <button type="button" className="ar-text-button" disabled={busy} onClick={() => setAsking('all')}>{tr('Vaciar')}</button>}</header>
      {asking === 'all' && <Confirm text={tr('Se borrará todo y no se podrá recuperar.')} busy={busy} onCancel={() => setAsking('')} onConfirm={() => confirm(trash.map(row => row.id))} />}
      {trash.length ? <ul className="cl-trash">{trash.map(row => {
        const Icon = KIND[row.kind] || FileText, left = daysLeft(row);
        return <li key={row.id}><span className="cl-kind" data-app={row.app}><Icon size={17} aria-hidden="true" /></span>
          <span className="cl-trash-text"><b>{row.name}</b><small>{APPS[row.app] || BRAND.name} · {sizeText(row.bytes)} · {tr('quitado {when}', { when: relativeTime(row.removedAt) })}</small>
            <small data-soon={left <= 5 || undefined}>{tr(left === 1 ? 'Se borra mañana' : 'Se borra en {n} días', { n: left })}</small></span>
          <span className="cl-trash-actions">{canRestore(row) && <button type="button" className="ar-secondary" disabled={busy} onClick={() => onRestore(row)}><RotateCcw size={14} aria-hidden="true" />{tr('Restaurar')}</button>}
            <button type="button" className="ar-icon-button" aria-label={tr('Borrar «{title}» para siempre', { title: row.name })} disabled={busy} onClick={() => setAsking(row.id)}><Trash2 size={16} aria-hidden="true" /></button></span>
          {asking === row.id && <Confirm text={tr('Se borrará y no se podrá recuperar.')} busy={busy} onCancel={() => setAsking('')} onConfirm={() => confirm([row.id])} />}</li>;
      })}</ul> : <p className="ar-muted">{tr('No hay nada en la papelera.')}</p>}
      <p className="ar-muted cl-note">{tr('Lo que quitas espera aquí {n} días y después se borra solo.', { n: TRASH_DAYS })}</p>
    </section>
  </div>;
}

function Confirm({ text, busy, onCancel, onConfirm }) {
  return <div className="cl-confirm" role="alertdialog" aria-label={text}><b>{text}</b><span><button type="button" className="ar-secondary" autoFocus onClick={onCancel}>{tr('Cancelar')}</button>
    <button type="button" className="ar-primary cl-danger" disabled={busy} onClick={onConfirm}>{tr('Borrar para siempre')}</button></span></div>;
}

// En un documento: dice dónde está lo que escribes, sin pedir nada.
export const SavedInCloud = ({ at }) => <p className="cl-saved"><Cloud size={14} aria-hidden="true" />{tr('Guardado en {cloud}', { cloud: CLOUD_NAME })} · {relativeTime(at)}</p>;

// Lo que lleva la cuenta. Mientras la base no tenga la papelera (o sin conexión) queda en null y no se muestra nada.
// `place` regresa algo al espacio de artista; si no se da, se hace directo sobre lo guardado.
export function useAccountCloud(store, { moment = 'open', place, onMessage = () => {} } = {}) {
  const api = store?.cloud, [view, setView] = useState(null), [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    if (!api) return;
    try { setView(accountCloudView(await api.status())); } catch { /* Se queda lo último que se supo. */ }
  }, [api]);
  useEffect(() => { if (moment) void refresh(); }, [moment, refresh]); // Cada vez que cambia el momento (abrir los ajustes) se vuelve a contar.
  async function run(work, message) {
    setBusy(true);
    try {
      if (await work() === false) return false;
      await refresh();
      onMessage(message);
      return true;
    } catch (error) { onMessage(error.message); await refresh(); return false; }
    finally { setBusy(false); }
  }
  const putBack = place || ((row, saved) => placeInSaved(store, row, saved));
  return { view, busy, refresh,
    restore: row => run(async () => {
      if (row.kind === 'design') return api.restoreDesign(row.id);
      if (row.kind === 'personal') return api.restorePersonal(row.id);
      if (row.kind === 'talk') return api.restoreTalk(row.id);
      return putBack(row, await api.item(row.key, row.id));
    }, tr(row.kind === 'design' ? '«{title}» volvió a Ultramar.' : row.kind === 'talk' ? '«{title}» volvió a tus pláticas.' : '«{title}» volvió a su lugar.', { title: row.name })),
    forget: ids => run(() => api.forget(ids), tr(ids.length === 1 ? 'Borrado para siempre.' : 'Papelera vacía.')) };
}
// Si alguien guarda al mismo tiempo, se lee otra vez y se vuelve a intentar: no se pisa nada.
async function placeInSaved(store, row, saved) {
  for (let tries = 0; ; tries += 1) {
    try { await store.save(row.key, restoreToSpace(await store.read(row.key), row.id, saved)); break; }
    catch (error) { if (error.code !== '40001' || tries >= 3) throw error; }
  }
  window.dispatchEvent(new Event('focus')); // El espacio de artista, si está abierto, trae lo que cambió.
}

// En la ventana de la cuenta: el total y, si se pide, el detalle ahí mismo. Sirve para cualquier espacio.
export function AccountStorage({ store, onMessage }) {
  const { view, busy, restore, forget } = useAccountCloud(store, { onMessage }), [open, setOpen] = useState(false);
  if (!view) return null;
  return <section className="ar-card"><h2>{tr('Almacenamiento')}</h2>
    {open ? <CloudPanel view={view} busy={busy} onRestore={restore} onForget={forget} /> : <CloudMeter usage={view.usage} />}
    <div className="ar-actions"><button type="button" className="ar-secondary" aria-expanded={open} onClick={() => setOpen(!open)}>{tr(open ? 'Ver menos' : 'Ver qué ocupa espacio')}</button></div></section>;
}
