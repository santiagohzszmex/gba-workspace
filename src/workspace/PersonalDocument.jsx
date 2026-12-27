import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import RichDocument from './RichDocument';
import StructuredDocument from './StructuredDocument';
import './personalDocument.css';
import { tr } from './i18n.mjs';
import { BRAND } from './brand.mjs';

export function PersonalPrintSheet({ draft }) {
  return <article className="gw-personal-paper">
    {draft.title.trim() && <h1>{draft.title.trim()}</h1>}
    <StructuredDocument document={draft.content} />
  </article>;
}

export default function PersonalDocument({ document: draft, onChange, onBack, lead, meta, focus = '', placeholder }) {
  const [preview, setPreview] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const printButton = useRef(null);
  const previewButton = useRef(null);
  const root = useRef(null);
  // Al abrirse, el editor avisa con el mismo texto que ya tenía. Eso no es un cambio: sólo cuenta cuando escribes.
  const opened = useRef(null), edited = useRef(false);
  // Lo que está en el editor en este momento. El PDF sale de aquí: `draft` puede traer el texto de cuando se abrió.
  const written = useRef(draft.content);
  function touched(content, hydrated) {
    if (edited.current) return !hydrated;
    const text = JSON.stringify(content);
    if (hydrated || opened.current == null || opened.current === text) { opened.current = text; return false; }
    edited.current = true;
    return true;
  }
  const write = () => root.current?.querySelector('.tiptap')?.focus();
  // `focus`: una hoja nueva se abre con el cursor puesto en el título o en el texto.
  useEffect(() => {
    if (focus === 'title') root.current?.querySelector('.gw-personal-doc-title textarea')?.focus();
    if (focus !== 'text') return undefined;
    const timer = setTimeout(write, 60);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!preview) return;
    const previousTitle = document.title;
    document.title = draft.title.trim() || tr('Documento');
    document.body.classList.add('gw-print-personal');
    printButton.current?.focus({ preventScroll: true });
    return () => {
      document.title = previousTitle;
      document.body.classList.remove('gw-print-personal');
    };
  }, [preview, draft.title]);

  // Los navegadores que viven dentro de otra app (WhatsApp, Instagram) no abren la hoja de impresión y no avisan.
  function print() {
    let opened = false;
    const seen = () => { opened = true; };
    window.addEventListener('beforeprint', seen, { once: true });
    try { window.print(); } catch { /* sin impresión: abajo se explica qué hacer */ }
    setTimeout(() => {
      window.removeEventListener('beforeprint', seen);
      if (!opened && window.matchMedia('(pointer: coarse)').matches) setBlocked(true);
    }, 1500);
  }
  function returnToEditor() {
    setPreview(false); setBlocked(false);
    requestAnimationFrame(() => previewButton.current?.focus({ preventScroll: true }));
  }

  const paper = preview ? { ...draft, content: written.current } : null;
  return <section ref={root} data-preview={preview || undefined} className="gw-personal-document" aria-label={tr('Documento personal')}>
    {preview ? <>
      <div className="gw-personal-doc-actions"><button type="button" className="gw-edu-text-button" onClick={returnToEditor}><ArrowLeft size={16} aria-hidden="true" />{tr('Volver al editor')}</button>
        <button type="button" ref={printButton} className="gw-edu-primary" onClick={print}><Printer size={17} aria-hidden="true" />{tr('Guardar como PDF')}</button>
      </div>
      {blocked && <p className="gw-personal-print-help" role="status">{tr('Si no se abrió la opción de guardar, abre {name} en Safari o en Chrome. Dentro de otras apps, como WhatsApp, el teléfono no deja guardar el PDF.', { name: BRAND.name })}</p>}
      <PersonalPrintSheet draft={paper} />
      {createPortal(<div className="gw-personal-print" aria-hidden="true"><PersonalPrintSheet draft={paper} /></div>, document.body)}
    </> : <div className="gw-personal-doc-actions">{onBack ? <button type="button" className="gw-edu-text-button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />{tr('Documentos')}</button> : lead ? <span className="gw-personal-doc-lead">{lead}</span> : <span />}
      <button type="button" ref={previewButton} className="gw-edu-primary" onClick={() => setPreview(true)}><Download size={17} aria-hidden="true" />{tr('Exportar PDF')}</button>
    </div>}
    <div hidden={preview} className="gw-personal-doc-editor">
      {/* El título baja de renglón si no cabe: la copia invisible (data-title) da la altura. */}
      <label className="gw-personal-doc-title" data-title={draft.title}><span className="gw-sr-only">{tr('Título del documento')}</span><textarea rows={1} value={draft.title} maxLength={120} enterKeyHint="next" onChange={event => onChange({ title: event.target.value.replace(/\s*[\r\n]+\s*/g, ' ') })} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); write(); } }} placeholder={tr('Sin título')} /></label>
      {meta}
      <RichDocument initialDocument={draft.content} scope={{ kind: 'personal' }} ariaLabel={tr('Contenido del documento')} placeholder={placeholder} onChange={({ content_document }, hydrated) => { written.current = content_document; if (touched(content_document, hydrated)) onChange({ content: content_document }); }} />
    </div>
  </section>;
}
