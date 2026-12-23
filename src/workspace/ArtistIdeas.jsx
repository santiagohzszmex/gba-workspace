import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Download, FileText, Lightbulb, Link2, Mic, Paperclip, Pause, Play, Trash2 } from 'lucide-react';
import { workColor } from './artistDay.mjs';
import { IDEA_KINDS, ideaTitle, ideaWorks, relativeTime } from './artistModel.mjs';
import { useItemAudioUrl, useStoredFileUrl } from './artistMedia';
import { isIndependentAudio } from './IndependentAudioPlayer';
import { locale, tr } from './i18n.mjs';

const KIND_ICONS = { text: FileText, photo: Camera, voice: Mic, link: Link2, file: Paperclip };
const BARS = 36;
export const clock = seconds => Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}` : '0:00';
const hashBars = (seed, bars) => Array.from({ length: bars }, (_, index) => {
  const value = Math.sin([...String(seed)].reduce((sum, char) => sum + char.charCodeAt(0), 0) * 0.37 + index * 1.7) * 0.5 + 0.5;
  return 0.25 + value * 0.65;
});

// La forma de onda real del audio (si el navegador puede leerlo) y su duración.
function useWave(src, seed, bars) {
  const [wave, setWave] = useState({ peaks: hashBars(seed, bars), duration: 0 });
  useEffect(() => {
    if (!src) return undefined;
    let active = true;
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return undefined;
    const context = new Context();
    fetch(src).then(response => response.arrayBuffer()).then(buffer => context.decodeAudioData(buffer)).then(audio => {
      const data = audio.getChannelData(0);
      const size = Math.floor(data.length / bars) || 1;
      const peaks = Array.from({ length: bars }, (_, bar) => {
        let peak = 0;
        for (let i = bar * size; i < Math.min(data.length, (bar + 1) * size); i += 16) peak = Math.max(peak, Math.abs(data[i]));
        return peak;
      });
      const top = Math.max(...peaks) || 1;
      if (active) setWave({ peaks: peaks.map(peak => 0.14 + (peak / top) * 0.86), duration: audio.duration });
    }).catch(() => {}).finally(() => context.close?.());
    return () => { active = false; };
  }, [src, bars]);
  return wave;
}

let playingNow = null;

// Reproducir un audio: sólo suena uno a la vez en toda la app. `audio` son las propiedades del elemento <audio>.
export function useVoicePlayer(src, seed, { bars = BARS, controller, onTime } = {}) {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const wave = useWave(src, seed, bars);
  const [length, setLength] = useState(0);
  const duration = Number.isFinite(length) && length > 0 ? length : wave.duration;
  useEffect(() => () => { if (playingNow === audio.current) playingNow = null; }, []);
  function start(node) {
    if (playingNow && playingNow !== node) playingNow.pause();
    playingNow = node;
    node.play().catch(() => {});
  }
  const player = {
    time: () => audio.current?.currentTime || 0,
    play(at) { const node = audio.current; if (!node) return; node.currentTime = at; setTime(at); start(node); },
  };
  if (controller) controller.current = player;
  function toggle() { const node = audio.current; if (!node || !src) return; if (node.paused) start(node); else node.pause(); }
  function seek(ratio) {
    const node = audio.current;
    if (!node || !duration) return;
    node.currentTime = Math.max(0, Math.min(duration, ratio * duration));
    setTime(node.currentTime);
  }
  return { playing, time, duration, progress: duration ? time / duration : 0, peaks: wave.peaks, toggle, seek, play: player.play,
    slider: { role: 'slider', tabIndex: 0, 'aria-valuemin': 0, 'aria-valuemax': Math.round(duration) || 0, 'aria-valuenow': Math.round(time), 'aria-valuetext': clock(time),
      onClick: event => { const box = event.currentTarget.getBoundingClientRect(); seek((event.clientX - box.left) / box.width); },
      onKeyDown: event => { const ratio = duration ? time / duration : 0; if (event.key === 'ArrowRight') seek(ratio + 0.1); if (event.key === 'ArrowLeft') seek(ratio - 0.1); if (event.key === ' ') { event.preventDefault(); toggle(); } } },
    audio: { ref: audio, src, preload: 'metadata', onLoadedMetadata: event => setLength(event.currentTarget.duration), onTimeUpdate: event => { setTime(event.currentTarget.currentTime); onTime?.(event.currentTarget.currentTime); },
      onPlay: () => setPlaying(true), onPause: () => setPlaying(false), onEnded: event => { setPlaying(false); event.currentTarget.currentTime = 0; setTime(0); } } };
}

// Una nota de voz como en una grabadora: botón grande, onda que se llena al avanzar y tiempo. Tocar la onda salta a ese punto.
// Con `moments`, dibuja una marca por momento sobre la onda; `controller` permite saltar a un segundo y `onTime` avisa el avance.
export function VoiceNote({ src, seed = '', label = tr('nota de voz'), compact = false, moments, controller, onTime }) {
  const { playing, time, duration, progress, peaks, toggle, slider, audio } = useVoicePlayer(src, seed || label, { controller, onTime });
  return <div className="ar-voice" data-compact={compact || undefined} data-playing={playing || undefined}>
    <button type="button" className="ar-voice-play" disabled={!src} aria-label={playing ? tr('Pausar {label}', { label }) : tr('Escuchar {label}', { label })} onClick={toggle}>
      {playing ? <Pause size={compact ? 14 : 16} aria-hidden="true" /> : <Play size={compact ? 14 : 16} aria-hidden="true" />}
    </button>
    <div className="ar-voice-wave" {...slider} aria-label={tr('Posición en {label}', { label })}>
      {peaks.map((peak, index) => <i key={index} style={{ '--h': peak }} data-played={(index + 0.5) / BARS <= progress || undefined} />)}
      {duration > 0 && moments?.map(moment => <b key={moment.id} className="ar-moment-mark" style={{ left: `${Math.min(100, (moment.at / duration) * 100)}%` }} title={`${clock(moment.at)} · ${moment.label}`} />)}
    </div>
    <span className="ar-voice-time">{clock(playing || time ? time : duration)}</span>
    {src && <audio {...audio} />}
  </div>;
}

export function ItemVoice({ item, compact, ...player }) {
  const url = useItemAudioUrl(item);
  return <VoiceNote src={url} seed={item.id} label={item.text || item.note || item.file?.name || tr('nota de voz')} compact={compact} {...player} />;
}

function Photo({ idea }) {
  const url = useStoredFileUrl(idea.id);
  return url ? <img className="ar-idea-photo" src={url} alt={idea.text || tr('Foto de la idea')} /> : <span className="ar-idea-photo ar-idea-photo-empty" aria-hidden="true"><Camera size={22} /></span>;
}

// Tiempo corto para que quepa en la tarjeta: hoy, ayer, 3 d, 2 sem, 4 de dic.
function shortTime(iso) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days < 1) return tr('hoy');
  if (days < 2) return tr('ayer');
  if (days < 7) return `${days} d`;
  if (days < 35) return `${Math.floor(days / 7)} ${tr('sem')}`;
  return new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
}

const host = link => { try { return new URL(link).hostname.replace(/^www\./, ''); } catch { return link; } };

// Una idea como tarjeta: la nota se lee, la voz se escucha, la foto se ve y el enlace se abre ahí mismo.
export function IdeaCard({ idea, projects, compact = false, onAssign, onRemove, onDownload }) {
  const work = projects.find(project => ideaWorks(idea).includes(project.id));
  const color = work ? workColor(work) : '#6f6f78';
  const title = ideaTitle(idea);
  const audio = isIndependentAudio(idea.file) || idea.sample;
  const Icon = KIND_ICONS[idea.kind] || Lightbulb;
  return <article className="ar-idea-card" data-kind={idea.kind} style={{ '--work': color }}>
    {idea.kind === 'photo' && <Photo idea={idea} />}
    {idea.kind === 'text' && <p className="ar-idea-quote">{idea.text}</p>}
    {audio && <>{idea.text && <strong className="ar-idea-name">{idea.text}</strong>}<ItemVoice item={idea} compact={compact} /></>}
    {idea.kind === 'link' && <a className="ar-idea-link" href={idea.link} target="_blank" rel="noopener noreferrer"><span><Link2 size={15} aria-hidden="true" /></span><strong>{title}</strong><small>{host(idea.link)}</small></a>}
    {idea.kind === 'photo' && idea.text && <p className="ar-idea-caption">{idea.text}</p>}
    {idea.kind === 'file' && !audio && <p className="ar-idea-file"><Paperclip size={15} aria-hidden="true" /><span>{idea.file?.name || title}</span></p>}
    <footer className="ar-idea-foot">
      {onAssign ? <label className="ar-idea-work"><i aria-hidden="true" /><span className="gw-sr-only">{tr('Obra de esta idea')}</span>
        <select value={work?.id || ''} onChange={event => onAssign(idea, event.target.value)}>
          <option value="">{tr('Sin obra')}</option>
          {projects.map(project => <option key={project.id} value={project.id}>{project.title}</option>)}
        </select></label>
        : <span className="ar-idea-kind"><Icon size={12} aria-hidden="true" />{tr(IDEA_KINDS[idea.kind])}</span>}
      <small title={relativeTime(idea.createdAt)}>{shortTime(idea.createdAt)}</small>
      {idea.file && onDownload && <button type="button" className="ar-icon-button" aria-label={tr('Descargar {name}', { name: idea.file.name })} onClick={() => onDownload(idea)}><Download size={14} aria-hidden="true" /></button>}
      {onRemove && <button type="button" className="ar-icon-button ar-idea-remove" aria-label={tr('Quitar {title}', { title })} onClick={() => onRemove(idea)}><Trash2 size={14} aria-hidden="true" /></button>}
    </footer>
  </article>;
}

// La página de Ideas: se escribe arriba y se guarda con Enter; abajo, todo lo que se te ha ocurrido, como un tablero.
export function IdeasView({ space, projects, busy, initialFilter = 'all', onSave, onAssign, onRemove, onDownload, onVoice }) {
  const [filter, setFilter] = useState(initialFilter);
  const [text, setText] = useState('');
  const field = useRef(null);
  const loose = space.ideas.filter(idea => !ideaWorks(idea).length);
  const visible = useMemo(() => space.ideas.filter(idea => filter === 'all' || (filter === 'loose' ? !ideaWorks(idea).length : ideaWorks(idea).includes(filter)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [space.ideas, filter]);
  const target = projects.find(project => project.id === filter);
  async function save(event) {
    event.preventDefault();
    if (!text.trim() || busy) return;
    if (await onSave({ text, projectId: target?.id || '' })) { setText(''); field.current?.focus(); }
  }
  return <main className="ar-main ar-ideas">
    <div className="ar-ideas-head">
      <h1>{tr('Ideas')}</h1>
      <form className="ar-ideas-capture" onSubmit={save}>
        <Lightbulb size={18} aria-hidden="true" />
        <input ref={field} value={text} maxLength={2000} aria-label={tr('Escribe una idea')} placeholder={target ? tr('Una idea para «{title}»…', { title: target.title }) : tr('Anota lo que se te ocurrió…')} onChange={event => setText(event.target.value)} />
        {text.trim() ? <button type="submit" className="ar-primary" disabled={busy}>{tr('Guardar')}</button>
          : <button type="button" className="ar-ideas-mic" aria-label={tr('Grabar una nota de voz')} title={tr('Grabar una nota de voz')} onClick={() => onVoice(target?.id || '')}><Mic size={17} aria-hidden="true" /></button>}
      </form>
    </div>
    <div className="ar-chips" role="group" aria-label={tr('Filtrar ideas')}>
      <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{tr('Todas')}<small>{space.ideas.length}</small></button>
      <button type="button" aria-pressed={filter === 'loose'} onClick={() => setFilter('loose')}>{tr('Sin obra')}{loose.length > 0 && <small>{loose.length}</small>}</button>
      {projects.map(project => <button type="button" key={project.id} aria-pressed={filter === project.id} style={{ '--work': workColor(project) }} onClick={() => setFilter(project.id)}><i className="ar-dot" aria-hidden="true" />{project.title}</button>)}
    </div>
    {visible.length ? <div className="ar-idea-board">{visible.map(idea => <IdeaCard key={idea.id} idea={idea} projects={projects} onAssign={onAssign} onRemove={onRemove} onDownload={onDownload} />)}</div>
      : <div className="ar-ideas-empty"><Lightbulb size={26} aria-hidden="true" /><strong>{filter === 'loose' ? tr('Todas tus ideas ya tienen obra.') : tr('Aquí caerán tus ideas.')}</strong>
        <span>{tr('Escríbela arriba, graba tu voz o pulsa la tecla I desde cualquier pantalla.')}</span></div>}
  </main>;
}
