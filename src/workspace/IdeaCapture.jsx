import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Lightbulb, Link2, Mic, Paperclip, Square, X } from 'lucide-react';
import { normalizeLink } from './artistModel.mjs';
import { isIndependentAudio } from './IndependentAudioPlayer';
import { VoiceNote } from './ArtistIdeas';
import { tr } from './i18n.mjs';


// Grabar con el micrófono del navegador, como una grabadora: se ve el nivel de tu voz mientras grabas.
function useRecorder() {
  const [state, setState] = useState({ recording: false, seconds: 0, error: '', levels: [] });
  const recorder = useRef(null);
  const timer = useRef(null);
  const frame = useRef(0);
  useEffect(() => () => { clearInterval(timer.current); cancelAnimationFrame(frame.current); recorder.current?.stream.getTracks().forEach(track => track.stop()); }, []);
  async function start(onFile) {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setState(s => ({ ...s, error: tr('Este navegador no puede grabar audio.') })); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const media = new MediaRecorder(stream);
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      const context = Context ? new Context() : null;
      const analyser = context?.createAnalyser();
      if (analyser) { analyser.fftSize = 512; context.createMediaStreamSource(stream).connect(analyser); }
      const samples = new Uint8Array(analyser?.fftSize || 0);
      let last = 0;
      const meter = now => {
        if (analyser && now - last > 90) {
          last = now;
          analyser.getByteTimeDomainData(samples);
          let peak = 0;
          for (const value of samples) peak = Math.max(peak, Math.abs(value - 128) / 128);
          setState(s => ({ ...s, levels: [...s.levels, Math.min(1, 0.08 + peak * 1.6)].slice(-28) }));
        }
        frame.current = requestAnimationFrame(meter);
      };
      media.ondataavailable = event => event.data.size && chunks.push(event.data);
      media.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        clearInterval(timer.current);
        cancelAnimationFrame(frame.current);
        context?.close?.();
        const type = media.mimeType || 'audio/webm';
        const stamp = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');
        onFile(new File(chunks, `${tr('Nota de voz')} ${stamp}.${type.includes('mp4') ? 'm4a' : 'webm'}`, { type }));
        setState({ recording: false, seconds: 0, error: '', levels: [] });
      };
      recorder.current = media;
      media.start();
      setState({ recording: true, seconds: 0, error: '', levels: [] });
      frame.current = requestAnimationFrame(meter);
      timer.current = setInterval(() => setState(s => ({ ...s, seconds: s.seconds + 1 })), 1000);
    } catch {
      setState({ recording: false, seconds: 0, error: tr('No pudimos usar el micrófono. Revisa el permiso del navegador.'), levels: [] });
    }
  }
  const stop = () => recorder.current?.state === 'recording' && recorder.current.stop();
  return { ...state, start, stop };
}

// Escuchar lo que grabaste antes de guardarlo.
function RecordedVoice({ file }) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <VoiceNote src={url} seed={file.name} label={file.name} />;
}

// El botón «Idea» vive en todas las pantallas del espacio. Capturar primero; ordenar después.
export default function IdeaCapture({ projects, currentProjectId, busy, onSave, looseCount, onOpenIdeas }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [showLink, setShowLink] = useState(false);
  const [file, setFile] = useState(null);
  const [target, setTarget] = useState(currentProjectId || '');
  const [error, setError] = useState('');
  const recorder = useRecorder();
  const area = useRef(null);
  const trigger = useRef(null);
  const photo = useRef(null);
  const attach = useRef(null);

  const panel = useRef(null);
  useEffect(() => { if (!open) setTarget(currentProjectId || ''); }, [currentProjectId, open]);
  // Otras partes del espacio abren este panel (por ejemplo, el micrófono de Ideas); se puede pedir que empiece a grabar.
  useEffect(() => {
    function request(event) {
      setOpen(true);
      if (event.detail?.projectId !== undefined) setTarget(event.detail.projectId);
      if (event.detail?.voice) recorder.start(next => { setFile(next); setError(''); });
    }
    window.addEventListener('ar-idea', request);
    return () => window.removeEventListener('ar-idea', request);
  });
  // Tocar fuera cierra el panel sin perder lo que llevabas: al abrirlo otra vez sigue ahí.
  useEffect(() => {
    if (!open) return undefined;
    function outside(event) {
      if (panel.current?.contains(event.target) || trigger.current?.contains(event.target)) return;
      recorder.stop();
      setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) area.current?.focus(); }, [open]);
  useEffect(() => {
    function shortcut(event) {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable;
      if (!typing && !event.metaKey && !event.ctrlKey && !event.altKey && event.key.toLowerCase() === 'i') { event.preventDefault(); setOpen(true); }
    }
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, []);

  function reset() { setText(''); setLink(''); setShowLink(false); setFile(null); setError(''); }
  function close() { recorder.stop(); setOpen(false); reset(); trigger.current?.focus(); }

  async function save(event) {
    event?.preventDefault();
    if (busy) return;
    if (link.trim() && !normalizeLink(link)) { setError(tr('Ese enlace no parece válido.')); return; }
    if (!text.trim() && !file && !link.trim()) { setError(tr('Escribe la idea o adjunta algo.')); return; }
    if (await onSave({ text, link, file, projectId: target })) { reset(); setOpen(false); trigger.current?.focus(); }
  }

  const where = projects.find(project => project.id === target);
  return <>
    {open && <form ref={panel} className="ar-capture" role="dialog" aria-label={tr('Guardar una idea')} onSubmit={save}
      onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); close(); } if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) save(event); }}>
      <div className="ar-capture-head"><strong><Lightbulb size={16} aria-hidden="true" />{tr('Idea')}</strong>
        <button type="button" className="ar-icon-button" aria-label={tr('Cerrar')} onClick={close}><X size={16} aria-hidden="true" /></button></div>
      <textarea ref={area} value={text} rows={3} maxLength={2000} aria-label={tr('Escribe la idea')} placeholder={tr('Escribe lo que se te ocurrió…')} onChange={event => { setText(event.target.value); setError(''); }} />
      {showLink && <input type="url" value={link} aria-label={tr('Enlace')} placeholder={tr('Pega un enlace')} onChange={event => { setLink(event.target.value); setError(''); }} />}
      {recorder.recording && <div className="ar-recorder" role="status" aria-label={tr('Grabando, {n} segundos', { n: recorder.seconds })}>
        <button type="button" className="ar-recorder-stop" aria-label={tr('Detener la grabación')} onClick={recorder.stop}><Square size={14} aria-hidden="true" /></button>
        <div className="ar-recorder-level" aria-hidden="true">{Array.from({ length: 28 }, (_, index) => <i key={index} style={{ '--h': recorder.levels[index - 28 + recorder.levels.length] || 0.08 }} />)}</div>
        <span className="ar-recorder-time">{Math.floor(recorder.seconds / 60)}:{String(recorder.seconds % 60).padStart(2, '0')}</span>
      </div>}
      {file && !recorder.recording && (isIndependentAudio(file)
        ? <div className="ar-capture-voice"><RecordedVoice file={file} /><button type="button" className="ar-text-button" onClick={() => setFile(null)}>{tr('Quitar')}</button></div>
        : <p className="ar-capture-file"><Paperclip size={14} aria-hidden="true" />{file.name}<button type="button" className="ar-text-button" onClick={() => setFile(null)}>{tr('Quitar')}</button></p>)}
      {(error || recorder.error) && <p className="ar-error" role="alert">{error || recorder.error}</p>}
      <div className="ar-capture-tools" role="group" aria-label={tr('Agregar a la idea')}>
        {recorder.recording ? <button type="button" className="ar-voice-tool" data-active="true" onClick={recorder.stop}><span><Square size={14} aria-hidden="true" /></span>{tr('Detener')}</button>
          : <button type="button" className="ar-voice-tool" onClick={() => recorder.start(next => { setFile(next); setError(''); })}><span><Mic size={17} aria-hidden="true" /></span>{file && isIndependentAudio(file) ? tr('Grabar otra') : tr('Voz')}</button>}
        <button type="button" onClick={() => photo.current?.click()}><Camera size={15} aria-hidden="true" />{tr('Foto')}</button>
        <button type="button" onClick={() => attach.current?.click()}><Paperclip size={15} aria-hidden="true" />{tr('Archivo')}</button>
        <button type="button" aria-pressed={showLink} onClick={() => setShowLink(value => !value)}><Link2 size={15} aria-hidden="true" />{tr('Enlace')}</button>
        <input ref={photo} hidden type="file" accept="image/*" capture="environment" onChange={event => { setFile(event.target.files[0] || null); event.target.value = ''; }} />
        <input ref={attach} hidden type="file" onChange={event => { setFile(event.target.files[0] || null); event.target.value = ''; }} />
      </div>
      <div className="ar-capture-foot">
        <label>{tr('Guardar en')}<select value={target} onChange={event => setTarget(event.target.value)}>
          <option value="">{tr('Sin obra (decides después)')}</option>
          {projects.map(project => <option key={project.id} value={project.id}>{project.title}</option>)}
        </select></label>
        <button type="submit" className="ar-primary" disabled={busy || recorder.recording}>{tr('Guardar')}</button>
      </div>
      <p className="ar-capture-hint">{where ? tr('Se queda en «{title}».', { title: where.title }) : tr('Queda en Ideas, para llevarla a una obra cuando quieras.')}
        {looseCount > 0 && <> <button type="button" className="ar-text-button" onClick={() => { close(); onOpenIdeas(); }}>{tr('Ver {n} sin obra', { n: looseCount })}</button></>}</p>
    </form>}
    <button type="button" ref={trigger} className="ar-idea-button" aria-expanded={open} aria-keyshortcuts="I" title={tr('Guardar una idea (tecla I)')} onClick={() => open ? close() : setOpen(true)}>
      <Lightbulb size={18} aria-hidden="true" />Idea
    </button>
  </>;
}
