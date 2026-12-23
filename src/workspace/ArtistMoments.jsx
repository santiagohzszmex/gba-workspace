import React, { useRef, useState } from 'react';
import { MessageCircle, Plus, Send, X } from 'lucide-react';
import { ItemVoice, clock } from './ArtistIdeas';
import { addComment, addMoment, initials, momentIndexAt, relativeTime, removeComment, removeMoment, sortMoments } from './artistModel.mjs';
import { tr } from './i18n.mjs';

// El viaje de una versión: el reproductor con una marca por momento y, debajo, los momentos en orden. Tocar uno
// escucha desde ahí; «Momento» marca el punto donde va la canción y pide un nombre corto («Se va la batería»).
export default function VersionJourney({ version, compact, hint, onMoments, author, me = '', canWrite = true, onComments }) {
  const player = useRef(null);
  const [time, setTime] = useState(0);
  const [draft, setDraft] = useState(null);
  const list = sortMoments(version.moments);
  const now = time > 0 ? momentIndexAt(list, time) : -1;
  function save() {
    if (draft?.label.trim()) onMoments(version, addMoment(list, draft.at, draft.label));
    setDraft(null);
  }
  return <div className="ar-journey-wrap">
    <ItemVoice item={version} compact={compact} moments={list} controller={player} onTime={setTime} />
    <ol className="ar-journey" aria-label={tr('Momentos de {name}', { name: version.file?.name || '' })}>
      {list.map((moment, index) => <li key={moment.id} data-now={index === now || undefined}>
        <button type="button" className="ar-moment" onClick={() => player.current?.play(moment.at)} aria-label={tr('Escuchar desde {time}: {label}', { time: clock(moment.at), label: moment.label })}>
          <time>{clock(moment.at)}</time><span>{moment.label}</span>
        </button>
        {onMoments && <button type="button" className="ar-moment-remove" aria-label={tr('Quitar el momento «{label}»', { label: moment.label })} onClick={() => onMoments(version, removeMoment(list, moment.id), moment)}><X size={11} aria-hidden="true" /></button>}
      </li>)}
      {onMoments && <li className="ar-journey-add">{draft
        ? <form className="ar-moment-draft" onSubmit={event => { event.preventDefault(); save(); }}>
            <time>{clock(draft.at)}</time>
            <input autoFocus value={draft.label} maxLength={60} placeholder={tr('¿Qué pasa aquí?')} aria-label={tr('Nombre del momento en {time}', { time: clock(draft.at) })}
              onChange={event => setDraft({ ...draft, label: event.target.value })} onBlur={save} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); setDraft(null); } }} />
          </form>
        : <button type="button" className="ar-moment-add" onClick={() => setDraft({ at: Math.round(player.current?.time() || 0), label: '' })}>
            <Plus size={13} aria-hidden="true" />{time > 0 ? tr('Momento en {time}', { time: clock(time) }) : tr('Momento')}
          </button>}</li>}
    </ol>
    {hint && onMoments && !list.length && !draft && <p className="ar-muted ar-journey-hint">{tr('Escúchala y marca sus momentos: dónde entra la voz, dónde se va la batería, dónde aparece algo nuevo.')}</p>}
    {onComments && <VersionComments version={version} author={author} player={player} time={time} open={hint} me={me} canWrite={canWrite} onComments={onComments} />}
  </div>;
}

// Comentarios de una versión. Si la canción está sonando, el comentario se pega a ese segundo («en 0:44») y tocar el
// tiempo la reproduce desde ahí. Cada quien puede quitar sólo lo suyo.
// `me` es quien la está viendo ('' = el artista).
export function CommentList({ list, me = '', author, player, onRemove }) {
  return <ul className="ar-comment-list">{list.map(comment => {
    const who = author(comment.by), mine = comment.by === me;
    return <li key={comment.id} className="ar-comment">
      <span className="ar-comment-avatar" data-me={mine || undefined} aria-hidden="true">{initials(who)}</span>
      <div className="ar-comment-body">
        <div className="ar-comment-head">
          <strong>{who}</strong>
          {comment.at != null && <button type="button" className="ar-comment-time" disabled={!player} onClick={() => player?.current?.play(comment.at)} aria-label={tr('Escuchar desde {time}', { time: clock(comment.at) })}>{clock(comment.at)}</button>}
          <small>{relativeTime(comment.createdAt)}</small>
          {mine && onRemove && <button type="button" className="ar-comment-remove" aria-label={tr('Quitar tu comentario')} onClick={() => onRemove(comment)}><X size={12} aria-hidden="true" /></button>}
        </div>
        <p>{comment.text}</p>
      </div>
    </li>;
  })}</ul>;
}

export function VersionComments({ version, author, me = '', canWrite = true, player, time = 0, open: startOpen = false, onComments }) {
  const list = version.comments || [];
  const [open, setOpen] = useState(Boolean(startOpen && list.length));
  const [text, setText] = useState('');
  const [timed, setTimed] = useState(true);
  const stamp = player && time > 0 && timed ? Math.round(time) : null;
  async function send(event) {
    event.preventDefault();
    if (!text.trim()) return;
    setText('');
    if (await onComments(version, addComment(list, { by: me, text, at: stamp, now: new Date().toISOString() })) === false) setText(now => now || text);
  }
  if (!canWrite && !list.length) return null;
  return <div className="ar-comments">
    <button type="button" className="ar-comments-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
      <MessageCircle size={14} aria-hidden="true" />{list.length ? (list.length === 1 ? tr('1 comentario') : tr('{n} comentarios', { n: list.length })) : tr('Comentar')}
    </button>
    {open && <>
      {list.length > 0 && <CommentList list={list} me={me} author={author} player={player} onRemove={canWrite ? comment => onComments(version, removeComment(list, comment.id), comment) : undefined} />}
      {canWrite && <form className="ar-comment-form" onSubmit={send}>
        <input value={text} maxLength={500} placeholder={tr('Escribe un comentario…')} aria-label={tr('Comentario para {name}', { name: version.file?.name || '' })} onChange={event => setText(event.target.value)} />
        {player && time > 0 && <button type="button" className="ar-comment-stamp" aria-pressed={timed} title={tr('Pegar el comentario a este momento de la canción')} onClick={() => setTimed(!timed)}>{tr('en {time}', { time: clock(time) })}</button>}
        <button type="submit" className="ar-icon-button" disabled={!text.trim()} aria-label={tr('Enviar comentario')}><Send size={15} aria-hidden="true" /></button>
      </form>}
    </>}
  </div>;
}
