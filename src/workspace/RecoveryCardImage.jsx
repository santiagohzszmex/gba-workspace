import React, { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';

const filename = 'GBA-ID-tarjeta-de-recuperacion.png';

// El mismo formato de tarjeta privada de GBA ID, dibujado localmente con texto.
export function recoveryCardImage(handle, words, asDataUrl = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const context = canvas.getContext('2d');
  if (!context) return Promise.reject(Error('No se pudo preparar la tarjeta.'));
  const font = (size, weight = 400) => `${weight} ${size}px Helvetica, Arial, sans-serif`;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#241f24';
  context.font = font(40, 600);
  context.fillText('GBA ID · Tarjeta de recuperación', 90, 130);
  context.font = font(84, 500);
  context.fillText(handle.trim() || 'Tu GBA ID', 90, 235, 900);
  context.fillRect(90, 290, 900, 3);
  words.forEach((word, index) => {
    context.font = font(38);
    context.fillStyle = '#6c6067';
    context.fillText(String(index + 1), 90, 416 + index * 145);
    context.font = font(92, 500);
    context.fillStyle = '#241f24';
    context.fillText(word, 170, 425 + index * 145);
  });
  context.fillRect(90, 1110, 900, 3);
  context.font = font(36);
  context.fillText('Guarda esta tarjeta en un lugar privado.', 90, 1185);
  context.fillText('Te ayuda a recuperar el acceso a tu cuenta.', 90, 1237);
  if (asDataUrl) return Promise.resolve(canvas.toDataURL('image/png'));
  return new Promise((resolve, reject) => {
    canvas.toBlob(image => image ? resolve(image) : reject(Error('No se pudo preparar la tarjeta.')), 'image/png');
  });
}

export default function RecoveryCardImage({ handle, words, onError }) {
  const [image, setImage] = useState('');
  const [busy, setBusy] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const active = useRef(false);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  async function save() {
    setPrepared(false);
    setBusy(true);
    try {
      const touch = window.matchMedia('(pointer: coarse)').matches;
      const png = await recoveryCardImage(handle, words, touch);
      if (!active.current) return;
      if (touch) {
        setImage(png);
      } else {
        const url = URL.createObjectURL(png);
        const download = document.createElement('a');
        download.href = url;
        download.download = filename;
        document.body.append(download);
        download.click();
        download.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        setPrepared(true);
      }
    } catch (error) {
      if (active.current) onError(error.message || 'No se pudo preparar la tarjeta.');
    } finally {
      if (active.current) setBusy(false);
    }
  }

  return <>
    <button type="button" onClick={save} disabled={busy}><Download size={15} aria-hidden="true" />Guardar como imagen</button>
    {prepared && <span className="wa-recovery-image-status" role="status">Imagen lista para guardar.</span>}
    {image && <div className="wa-recovery-image">
      <p role="status">Mantén presionada la imagen para guardarla en tu dispositivo.</p>
      <img src={image} alt="Tu tarjeta de recuperación" />
      <button type="button" onClick={() => setImage('')}>Cerrar imagen</button>
    </div>}
  </>;
}
