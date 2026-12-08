import React, { useEffect, useState } from 'react';
import { ArrowLeft, Download, FileUp, Layers3 } from 'lucide-react';
import { validateUltramarZip } from '../../cloudflare/workspace-originals/ultramar.mjs';
import essayTemplate from './demoAssets/esquema-del-ensayo.ultramar?url';
import blankCanvas from './demoAssets/lienzo-personal.ultramar?url';

const attachmentLimit = 90 * 1024 * 1024;

export function EssayDesignThumbnail({ compact = false }) {
  return <div className="gw-essay-thumbnail" aria-hidden="true">
    <strong>Esquema del ensayo</strong>
    <span>Tesis</span><span>{compact ? 'Arg. 1' : 'Argumento 1'}</span><span>{compact ? 'Arg. 2' : 'Argumento 2'}</span><span>Cierre</span>
  </div>;
}

export default function PersonalUltramarDesign({ task, onAttach, onBack }) {
  const { template, attachment } = task.ultramar;
  const essay = template === 'essay';
  const title = essay ? 'Esquema del ensayo' : task.title;
  const filename = essay ? 'esquema-del-ensayo.ultramar' : `${title.replace(/[\\/:*?"<>|]/g, '-').slice(0, 96)}.ultramar`;
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!attachment) return;
    const next = URL.createObjectURL(attachment);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [attachment]);

  async function attach(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy) return;
    setError('');
    if (!/\.ultramar$/i.test(file.name)) { setError('Elige un archivo .ultramar.'); return; }
    if (file.size > attachmentLimit) { setError('El archivo debe pesar 90 MB o menos.'); return; }
    setBusy(true);
    try {
      await validateUltramarZip({ size: file.size, read: async (offset, length) => new Uint8Array(await file.slice(offset, offset + length).arrayBuffer()) });
      onAttach(file);
    } catch (problem) { setError(problem.message || 'No pudimos leer este archivo de Ultramar.'); }
    finally { setBusy(false); }
  }

  return <section className="gw-personal-design" aria-label={`Diseño personal en Ultramar · ${title}`}>
    <button type="button" className="gw-edu-text-button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />Documentos</button>
    <div className="gw-personal-design-grid">
      {essay ? <EssayDesignThumbnail /> : <div className="gw-ultramar-blank" aria-hidden="true"><Layers3 size={30} /><span>Lienzo en blanco</span></div>}
      <div className="gw-personal-design-copy">
        <span className="gw-personal-design-app"><Layers3 size={15} aria-hidden="true" />Ultramar</span>
        <h1>{title}</h1>
        <p>{essay ? 'Abre la plantilla en Ultramar, ordena tus ideas y guarda tu versión.' : 'Descarga un lienzo en blanco para empezar en Ultramar.'} Puedes adjuntar el archivo editado aquí para tenerlo junto a la tarea.</p>
        <div className="gw-personal-design-actions">
          <a className="gw-edu-primary" href={essay ? essayTemplate : blankCanvas} download={filename}><Download size={17} aria-hidden="true" />{essay ? 'Descargar plantilla .ultramar' : 'Descargar lienzo .ultramar'}</a>
          <label className="gw-edu-text-button gw-personal-attach"><FileUp size={17} aria-hidden="true" />{busy ? 'Comprobando archivo…' : attachment ? 'Adjuntar otra versión' : 'Adjuntar mi versión'}
            <input type="file" className="gw-sr-only" accept=".ultramar" aria-label="Adjuntar archivo de Ultramar" disabled={busy} onChange={attach} />
          </label>
        </div>
        {error && <p className="gw-error" role="alert">{error}</p>}
        {attachment && <p className="gw-personal-attachment" role="status">Versión adjunta {url && <a href={url} download={attachment.name}>{attachment.name}</a>}</p>}
      </div>
    </div>
  </section>;
}
