import { useEffect, useState } from 'react';
import { useArtistStore } from './artistStore';

// Abre un archivo del espacio de artista (portadas, fotos, notas de voz, versiones): en la demo, desde el navegador;
// en la app, el enlace privado firmado de Cloudinary.
export function useStoredFileUrl(id) {
  const store = useArtistStore();
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!id) { setUrl(''); return undefined; }
    let active = true;
    let local = '';
    store.fileUrl(id).then(found => {
      if (!found) { if (active) setUrl(''); return; }
      if (found.local) local = found.url;
      if (active) setUrl(found.url); else if (local) URL.revokeObjectURL(local);
    }).catch(() => { if (active) setUrl(''); });
    return () => { active = false; if (local) URL.revokeObjectURL(local); };
  }, [id, store]);
  return url;
}

export async function downloadStoredFile(id, name, store) {
  const found = await store.fileUrl(id);
  if (!found) throw Error('El archivo ya no está disponible.');
  // Se descarga como archivo con su nombre (el enlace de Cloudinary abriría otra pestaña).
  const blob = await (await fetch(found.url)).blob();
  if (found.local) URL.revokeObjectURL(found.url);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// Audio de ejemplo para la demo, hecho con ondas simples (sin IA). Un tarareo corto con `notes`, o una canción por
// secciones con `sections`: cada una con sus notas y, si se pide, batería (golpe grave), sintetizador (acorde) y voz.
export function sampleWav({ notes = [330], seconds = 6, sections } = {}) {
  const parts = sections?.length ? sections : [{ notes, seconds, voice: true }];
  const rate = sections?.length ? 11025 : 22050;
  const total = parts.reduce((sum, part) => sum + part.seconds, 0);
  const length = Math.round(rate * total);
  const view = new DataView(new ArrayBuffer(44 + length * 2));
  const text = (at, value) => [...value].forEach((char, index) => view.setUint8(at + index, char.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + length * 2, true); text(8, 'WAVE'); text(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, 'data'); view.setUint32(40, length * 2, true);
  let phase = 0;
  let pad = 0;
  let begin = 0;
  for (const part of parts) {
    const size = Math.round(rate * part.seconds);
    const each = size / part.notes.length;
    const voice = part.voice !== false;
    for (let j = 0; j < size && begin + j < length; j += 1) {
      const i = begin + j;
      const step = Math.min(part.notes.length - 1, Math.floor(j / each));
      const local = (j - step * each) / each;
      const glide = step > 0 && local < 0.08 ? part.notes[step - 1] + (part.notes[step] - part.notes[step - 1]) * (local / 0.08) : part.notes[step];
      phase += 2 * Math.PI * glide * (1 + 0.006 * Math.sin(2 * Math.PI * 5 * i / rate)) / rate;
      const syllable = 0.35 + 0.65 * Math.abs(Math.sin(Math.PI * local * (2 + (step % 2))));
      const envelope = syllable * Math.min(1, local * 12) * Math.min(1, (1 - local) * 6);
      let sample = voice ? (Math.sin(phase) * 0.62 + Math.sin(phase * 2) * 0.22 + Math.sin(phase * 3) * 0.08) * envelope * 0.55 : 0;
      if (part.synth) {
        pad += 2 * Math.PI * (part.notes[0] / 2) / rate;
        sample += (Math.sin(pad) + Math.sin(pad * 1.5) * 0.6 + Math.sin(pad * 2) * 0.4) * 0.09 * (0.7 + 0.3 * Math.sin(2 * Math.PI * 0.25 * j / rate));
      }
      if (part.drums) {
        const beat = (j / rate) % 0.5;
        sample += Math.sin(2 * Math.PI * 55 * beat * (1 + 2 * Math.exp(-beat * 30))) * Math.exp(-beat * 14) * 0.5;
      }
      const edge = Math.min(1, i / (rate * 0.05), (length - i) / (rate * 0.4));
      view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample * edge)) * 32767, true);
    }
    begin += size;
  }
  return new Blob([view], { type: 'audio/wav' });
}

// URL del audio de una idea o versión: el archivo guardado en el navegador o, en la demo, el tarareo de ejemplo.
// Los tarareos se sintetizan una sola vez por sesión, así la URL no cambia aunque se vuelva a cargar el espacio.
const samples = new Map();
export function useItemAudioUrl(item) {
  const stored = useStoredFileUrl(item?.sample ? '' : item?.id);
  if (!item?.sample) return stored;
  const key = `${item.id}:${JSON.stringify(item.sample)}`;
  if (!samples.has(key)) samples.set(key, URL.createObjectURL(sampleWav(item.sample)));
  return samples.get(key);
}

export async function downloadItem(item, store) {
  if (!item.sample) return downloadStoredFile(item.id, item.file.name, store);
  const url = URL.createObjectURL(sampleWav(item.sample));
  const link = document.createElement('a');
  link.href = url;
  link.download = item.file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
