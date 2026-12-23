import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AlertCircle, ArrowDown, MessageCircle, RotateCw, Send } from 'lucide-react';
import { CommandForm } from './ui';
import StructuredDocument from './StructuredDocument';
import { useDocumentContext } from './DocumentContext';
import { CHAT_KINDS, chatClock, chatDays, chatMessages, chatTime, hasContent } from './chatModel.mjs';
import { chatBox } from './chatOutbox.mjs';
import { tr } from './i18n.mjs';
import './taskChat.css';

const RichDocument = React.lazy(() => import('./RichDocument'));
const TICK_MS = 5000, IDLE_TICKS = 3;
const chatId = taskId => `gw-chat-${taskId}`;
// Aviso para quien la tenga guardada en una pestaña: que la muestre.
export const CHAT_SHOW = 'gw-chat-show';
// En teléfonos y tabletas Enter hace un salto de línea (no hay Mayús + Enter); se envía con el botón.
const touch = () => globalThis.matchMedia?.('(pointer: coarse)').matches || false;

export function openChat(taskId, { write = true } = {}) {
  const chat = document.getElementById(chatId(taskId));
  if (!chat) return false;
  if (!chat.offsetParent) { chat.dispatchEvent(new CustomEvent(CHAT_SHOW, { bubbles: true })); setTimeout(() => reveal(chat, write), 80); }
  else reveal(chat, write);
  return true;
}
function reveal(chat, write) {
  chat.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  if (write && !touch()) chat.querySelector('.gw-chat-composer .tiptap')?.focus({ preventScroll: true });
  chat.dataset.arrived = ''; setTimeout(() => { delete chat.dataset.arrived; }, 1600);
}

// Acceso a la conversación desde arriba del trabajo: en pantallas chicas queda debajo del documento.
export function ChatButton({ task, data, onOpen }) {
  const permissions = data.taskPermissions?.[task.id] || {}, count = chatMessages(data.comments, task.id).length;
  if (!count && !permissions['content.comment']) return null;
  return <button type="button" className="gw-chat-open" aria-label={count ? `${tr('Conversación')}, ${count}` : tr('Conversación')} title={tr('Conversación')} onClick={() => { onOpen?.(); requestAnimationFrame(() => openChat(task.id)); }}>
    <MessageCircle size={16} aria-hidden="true" /><b>{tr('Conversación')}</b>{count > 0 && <span>{count}</span>}</button>;
}

// Conversación de la asignación, tipo chat. Queda registrada para la revisión y los mensajes nuevos llegan sin recargar.
export default function WorkConversation(props) { return <Conversation key={props.task.id} {...props} />; }

function Conversation({ task, data, command, busy, issue = true }) {
  const context = useDocumentContext(), actorId = context.actorId;
  const permissions = data.taskPermissions?.[task.id] || {};
  const messages = chatMessages(data.comments, task.id);
  const canWrite = Boolean(command && permissions['content.comment']);
  const box = useMemo(() => chatBox(actorId, task.id), [actorId, task.id]);
  const { draft, queue } = useSyncExternalStore(box.subscribe, box.get, box.get);
  const [initialDraft] = useState(() => box.get().draft);
  const [below, setBelow] = useState(false);
  const section = useRef(null), list = useRef(null), editor = useRef(null), atEnd = useRef(true), latest = useRef(null);
  latest.current = { busy, context };

  // Mensajes nuevos: cada 5 segundos si la conversación está a la vista, cada 15 si no, y al volver a la ventana.
  useEffect(() => {
    if (!command || !context.syncComments) return undefined;
    let shown = true, tick = 0;
    const sync = () => { if (document.visibilityState === 'visible') void latest.current.context.syncComments?.(task.id).catch(() => {}); };
    const observer = globalThis.IntersectionObserver && section.current ? new IntersectionObserver(entries => { shown = entries.at(-1).isIntersecting; if (shown) { if (atEnd.current) toEnd(); sync(); } }) : null;
    observer?.observe(section.current);
    const timer = setInterval(() => { tick += 1; if (shown || tick % IDLE_TICKS === 0) sync(); }, TICK_MS);
    window.addEventListener('focus', sync); document.addEventListener('visibilitychange', sync);
    return () => { observer?.disconnect(); clearInterval(timer); window.removeEventListener('focus', sync); document.removeEventListener('visibilitychange', sync); };
  }, [task.id, Boolean(command), Boolean(context.syncComments)]);

  // Lo más reciente queda a la vista, salvo que la persona esté leyendo algo de más arriba.
  const toEnd = () => { const area = list.current; if (area) area.scrollTop = area.scrollHeight; atEnd.current = true; setBelow(false); };
  const own = messages.at(-1)?.actor_id === actorId;
  useEffect(() => { if (atEnd.current || own) toEnd(); else setBelow(true); }, [messages.length]);
  useEffect(() => { if (queue.length) toEnd(); }, [queue.length]);
  // Si la lista cambia de tamaño, el último mensaje sigue a la vista.
  useEffect(() => {
    if (!globalThis.ResizeObserver || !list.current) return undefined;
    const observer = new ResizeObserver(() => { if (atEnd.current) toEnd(); });
    observer.observe(list.current);
    return () => observer.disconnect();
  }, []);

  // Un aviso de mensaje nuevo trae directo aquí.
  useEffect(() => {
    if (context.chatTarget !== task.id) return undefined;
    const timer = setTimeout(() => { if (openChat(task.id, { write: false })) context.onChatOpened?.(); }, 60);
    return () => clearTimeout(timer);
  }, [context.chatTarget, task.id]);

  if (!messages.length && !queue.length && !canWrite && !(issue && permissions['qa.raise_issue'])) return null;

  const deliver = item => latest.current.context.sendMessage(task, item.document, { since: item.tried ? item.at : 0 });
  function send() {
    const document = box.get().draft;
    if (latest.current.busy || !hasContent(document)) return;
    void box.send(document, deliver);
    editor.current?.clear();
  }

  const person = id => data.members?.find(member => member.user_id === id)?.display_name || tr('Integrante');
  const failed = queue.find(item => item.state === 'failed');
  return <section className="gw-chat" id={chatId(task.id)} ref={section} aria-label={tr('Conversación de la asignación')}>
    <div className="gw-chat-head"><MessageCircle size={16} aria-hidden="true" /><h3>{tr('Conversación')}</h3>{messages.length > 0 && <span>{messages.length}</span>}</div>
    {!messages.length && <p className="gw-chat-note">{tr('La ve quien tiene acceso a esta asignación y queda guardada para la revisión.')}</p>}
    <div className="gw-chat-scroll" ref={list} tabIndex={0} role="log" aria-label={tr('Mensajes')} onScroll={event => { const area = event.currentTarget; atEnd.current = area.scrollHeight - area.scrollTop - area.clientHeight < 48; if (atEnd.current) setBelow(false); }}>
      {!messages.length && !queue.length && <p className="gw-chat-empty">{canWrite ? tr('Todavía no hay mensajes. Pregunta algo o cuenta cómo vas.') : tr('Todavía no hay mensajes.')}</p>}
      {chatDays(messages).map(day => <div className="gw-chat-day" key={day.id}>
        <p className="gw-chat-date"><span>{day.label}</span></p>
        <ol className="gw-chat-list">{day.groups.map((group, index) => {
          const mine = group.actor_id === actorId, kind = CHAT_KINDS[group.kind], version = group.version > 0 && group.version !== day.groups[index - 1]?.version;
          return <li key={group.id} className="gw-chat-message" data-own={mine || undefined} data-kind={group.kind}>
            <div className="gw-chat-meta"><strong>{mine ? tr('Tú') : person(group.actor_id)}</strong><time dateTime={group.at}>{chatClock(group.at)}</time>{version && <small>{tr('versión {n}', { n: group.version })}</small>}</div>
            {group.messages.map(message => <div className="gw-chat-bubble" key={message.id} title={chatTime(message.created_at)}>{kind && <span className="gw-chat-kind">{tr(kind)}</span>}{message.body_document ? <StructuredDocument document={message.body_document} /> : <p>{message.body}</p>}</div>)}
          </li>;
        })}</ol>
      </div>)}
      {queue.length > 0 && <ol className="gw-chat-list gw-chat-queue">{queue.map(item => <li key={item.id} className="gw-chat-message" data-own data-kind="comment" data-state={item.state}>
        <div className="gw-chat-bubble"><StructuredDocument document={item.document} /></div>
        {item.state === 'sending' ? <small role="status">{tr('Enviando…')}</small> : <small className="gw-chat-unsent"><AlertCircle size={13} aria-hidden="true" />{tr('Sin enviar')}<button type="button" onClick={() => box.discard(item.id)}>{tr('Quitar')}</button></small>}
      </li>)}</ol>}
    </div>
    {below && <button type="button" className="gw-chat-new" onClick={toEnd}><ArrowDown size={14} aria-hidden="true" />{tr('Mensajes nuevos')}</button>}
    {failed && <div className="gw-chat-failed" role="alert"><p>{tr('Tu mensaje no se envió. Aquí sigue guardado.')}{failed.error && !/fetch|network|load failed/i.test(failed.error) ? ` ${failed.error}` : ''}</p><button type="button" disabled={!canWrite} onClick={() => void box.retry(deliver)}><RotateCw size={14} aria-hidden="true" />{tr('Reintentar')}</button></div>}
    {canWrite && <div className="gw-chat-composer">
      <div className="gw-chat-box">
        <React.Suspense fallback={<p role="status">{tr('Abriendo conversación…')}</p>}>
          <RichDocument compact initialDocument={initialDraft || undefined} controls={editor} placeholder={tr('Escribe un mensaje')} ariaLabel={tr('Mensaje para la conversación')}
            scope={{ kind: 'comment', attachments: true, taskId: task.id, projectId: task.project_id, areaId: task.area_id }}
            onChange={(value, hydrated) => { if (!hydrated) box.draft(hasContent(value.content_document) ? value.content_document : null); }} onSubmit={touch() ? undefined : send} />
        </React.Suspense>
        <button type="button" className="gw-chat-send" aria-label={tr('Enviar mensaje')} title={tr('Enviar mensaje')} disabled={busy || !hasContent(draft)} onMouseDown={event => event.preventDefault()} onClick={send}><Send size={16} aria-hidden="true" /></button>
      </div>
      <small className="gw-chat-help">{tr('Enter envía. @ menciona a alguien. También puedes pegar una captura.')}</small>
    </div>}
    {issue && command && permissions['qa.raise_issue'] && <details className="gw-disclosure gw-chat-issue"><summary>{tr('Reportar un problema con la entrega')}</summary><IssueForm task={task} command={command} busy={busy} /></details>}
  </section>;
}

export function IssueForm({ task, command, busy, onDone }) {
  return <CommandForm key={`issue-${task.id}`} busy={busy} resetOnSuccess button={tr('Registrar incidencia')} fields={{ body: { label: tr('Describe el problema y qué se necesita resolver'), type: 'richtext', scope: { kind: 'comment', taskId: task.id, projectId: task.project_id, areaId: task.area_id } } }}
    onSave={async values => { const saved = await command('qa.issue', { ...values, deliverable_id: task.id, project_id: task.project_id }, task.revision); if (saved) onDone?.(); return saved; }} />;
}
