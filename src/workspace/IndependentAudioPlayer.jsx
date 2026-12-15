import React, { useEffect, useState } from 'react';
import { AudioLines, X } from 'lucide-react';
import { readIndependentFile } from './independentPreviewStorage.mjs';

const audioTypes = new Map([
  ['mp3', 'audio/mpeg'], ['wav', 'audio/wav'], ['m4a', 'audio/mp4'], ['aac', 'audio/aac'],
  ['ogg', 'audio/ogg'], ['opus', 'audio/ogg'], ['flac', 'audio/flac'], ['aif', 'audio/aiff'], ['aiff', 'audio/aiff'],
]);
const audioTypeForName = name => typeof name === 'string' ? audioTypes.get(name.split('.').pop().toLowerCase()) : undefined;

export function isIndependentAudio(file) {
  return Boolean(file && (file.type?.startsWith('audio/') || audioTypeForName(file.name)));
}

export default function IndependentAudioPlayer({ item, onClose, onDownload }) {
  const [source, setSource] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let localUrl;
    readIndependentFile(item.id).then(file => {
      if (!active) return;
      if (!file) throw Error('El audio ya no está disponible en este navegador.');
      const type = audioTypeForName(item.file.name);
      const media = type && !file.type.startsWith('audio/') ? file.slice(0, file.size, type) : file;
      localUrl = URL.createObjectURL(media);
      setSource(localUrl);
    }).catch(failed => { if (active) setError(failed.message); });
    return () => {
      active = false;
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [item.id, item.file.name]);

  return <section className="gw-is-player" aria-label="Reproductor de audio">
    <span className="gw-is-file-icon"><AudioLines size={18} aria-hidden="true" /></span>
    <div className="gw-is-player-info"><strong>{item.file.name}</strong></div>
    {error ? <div className="gw-is-player-message"><p role="status">{error}</p><button className="gw-is-quiet" type="button" onClick={() => onDownload(item)}>Descargar audio</button></div>
      : source ? <audio controls autoPlay preload="metadata" src={source} aria-label={`Audio de ${item.file.name}`}
        onError={() => setError('El navegador no pudo reproducir este formato.')} /> : <p className="gw-is-player-message" role="status">Abriendo audio…</p>}
    <button className="gw-is-quiet gw-is-player-close" type="button" aria-label="Cerrar reproductor" onClick={onClose}><X size={19} aria-hidden="true" /></button>
  </section>;
}
