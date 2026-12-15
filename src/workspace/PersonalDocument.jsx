import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import RichDocument from './RichDocument';
import StructuredDocument from './StructuredDocument';
import './personalDocument.css';
import { tr } from './i18n.mjs';

export function PersonalPrintSheet({ draft }) {
  return <article className="gw-personal-paper">
    <h1>{draft.title.trim() || tr('Sin título')}</h1>
    <StructuredDocument document={draft.content} />
  </article>;
}

export default function PersonalDocument({ document: draft, onChange, onBack }) {
  const [preview, setPreview] = useState(false);
  const printButton = useRef(null);
  const previewButton = useRef(null);

  useEffect(() => {
    if (!preview) return;
    const previousTitle = document.title;
    document.title = draft.title.trim() || tr('Documento de Workspace');
    document.body.classList.add('gw-print-personal');
    printButton.current?.focus({ preventScroll: true });
    return () => {
      document.title = previousTitle;
      document.body.classList.remove('gw-print-personal');
    };
  }, [preview, draft.title]);

  function returnToEditor() {
    setPreview(false);
    requestAnimationFrame(() => previewButton.current?.focus({ preventScroll: true }));
  }

  return <section className="gw-personal-document" aria-label={tr('Documento personal')}>
    {preview ? <>
      <div className="gw-personal-doc-actions"><button type="button" className="gw-edu-text-button" onClick={returnToEditor}><ArrowLeft size={16} aria-hidden="true" />{tr('Volver al editor')}</button>
        <button type="button" ref={printButton} className="gw-edu-primary" onClick={() => window.print()}><Printer size={17} aria-hidden="true" />{tr('Guardar como PDF')}</button>
      </div>
      <PersonalPrintSheet draft={draft} />
      {createPortal(<div className="gw-personal-print" aria-hidden="true"><PersonalPrintSheet draft={draft} /></div>, document.body)}
    </> : <div className="gw-personal-doc-actions">{onBack ? <button type="button" className="gw-edu-text-button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />{tr('Documentos')}</button> : <span />}
      <button type="button" ref={previewButton} className="gw-edu-primary" onClick={() => setPreview(true)}><Download size={17} aria-hidden="true" />{tr('Exportar PDF')}</button>
    </div>}
    <div hidden={preview} className="gw-personal-doc-editor">
      <label className="gw-personal-doc-title"><span className="gw-sr-only">{tr('Título del documento')}</span><input value={draft.title} maxLength={120} onChange={event => onChange({ title: event.target.value })} placeholder={tr('Sin título')} /></label>
      <RichDocument initialDocument={draft.content} scope={{ kind: 'personal' }} ariaLabel="Contenido del documento" onChange={({ content_document }, hydrated) => { if (!hydrated) onChange({ content: content_document }); }} />
    </div>
  </section>;
}
