import {deadlineStatus,deliveryGroup,withDeadlineFacts} from './deadlines.mjs';
import {DeliverySummary,DeliveryGroups} from './DeadlineViews';
import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ChevronRight, Clock3, FileText, Film, Flag, Image, Inbox, LayoutTemplate, PauseCircle, PencilLine, Plus, Search, SlidersHorizontal } from 'lucide-react';
import WorkEditor from './WorkEditor';
import ImageDelivery from './images/ImageDelivery';
import ImageSpecForm from './images/ImageSpecForm';
import VideoDelivery from './video/VideoDelivery';
import VideoKindForm from './video/VideoKindForm';
import VideoPublications from './video/VideoPublications';
import { productionNoun } from './productionKinds.mjs';
import { CommandForm, choices } from './ui';
import WorkConversation, { IssueForm } from './WorkConversation';
import StructuredDocument from './StructuredDocument';
import { DocumentContent } from './EditionDocuments';
import { chatMessages } from './chatModel.mjs';
import { StopForm, StoppedNotice, TaskBrief, TaskAside, TaskFacts, TaskLayout, TaskMenu, WaitsForm, canStop, jumpToTask } from './TaskPanel';
import { taskIsMine, canReviewTask, nextStep } from './documentModel';
import TaskMaterials from './TaskMaterials';
import { UltramarPrepare, UltramarOpen, isLayoutTask } from './UltramarPanel';
import ReferenceSplit from './ReferenceSplit';
import SupportDocuments from './SupportDocuments';
import DocumentInbox from './DocumentInbox';
import DraftExitDialog from './DraftExitDialog';
import { Avatar, DueLabel, STUDIO_PRIORITIES, Status, savedLabel } from './workView';

/* Mi trabajo y Asignaciones · Workspace 1.5.7 (rediseño visual).
   Los permisos (taskPermissions, areaPermissions, taskIsMine, permisos de revisión)
   y los comandos son los mismos que antes; sólo cambia la presentación. */

export function CreateWork({ project, data, actorId, personal, command, busy, onCreated }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const createTrigger = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = event => { if (root.current && !root.current.contains(event.target)) setOpen(false); };
    const escape = event => { if (event.key === 'Escape') { setOpen(false); createTrigger.current?.focus(); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', escape); };
  }, [open]);
  const areas = data.areas.filter(area => area.project_id === project.id && data.areaPermissions?.[area.id]?.['task.create'] && (personal || data.areaPermissions?.[area.id]?.['task.assign']));
  if (!areas.length) return null;
  return <details ref={root} open={open} onToggle={event => setOpen(event.currentTarget.open)} className="gw-wk-create">
    <summary ref={createTrigger} className={`gw-wk-btn${personal ? '' : ' gw-wk-btn-primary'}`}><Plus size={16} aria-hidden="true" />{personal ? 'Nueva entrega' : 'Nueva asignación'}</summary>
    <div className="gw-wk-popover">
      <h3>{personal ? 'Nueva entrega' : 'Nueva asignación'}</h3>
      <p>{personal ? 'Se crea como entrega privada para que empieces a trabajar.' : 'Indica qué debe entregar la persona, en qué área y quién lo realiza.'}</p>
      <CommandForm resetOnSuccess initial={{ area_id: areas.length === 1 ? areas[0].id : '' }} busy={busy} button={personal ? 'Crear entrega y empezar' : 'Asignar trabajo'} fields={{ title: personal ? 'Título de la entrega' : 'Título de la asignación', ...(personal ? {} : { description: { label: 'Qué debe realizar y entregar esta persona', type: 'richtext', scope:{kind:'assignment',projectId:project.id} } }), area_id: { label: 'Área', options: choices(areas, 'name') }, ...(personal ? {} : { responsible_id: { label: 'Asignar a', options: choices(data.members, 'display_name'), optional: true } }) }} onSave={async values => { const task = await command('task.create', { ...values, responsible_id: personal ? actorId : values.responsible_id }); if (task) { onCreated(task); setOpen(false); createTrigger.current?.focus(); } return task; }} />
    </div>
  </details>;
}

const WORK_GROUPS = [
  ['attention', 'Necesita tu atención', ['changes_requested', 'blocked']],
  ['doing', 'En curso', ['in_progress', 'assigned', 'pending']],
  ['sent', 'En revisión', ['review']]
];
const groupOf = state => (WORK_GROUPS.find(([, , states]) => states.includes(state))?.[0]) || 'closed';

// Imagen o video de quien hace el trabajo: mismo encabezado, indicaciones y conversación que un documento.
function FileWork({ task, data, command, busy, children }) {
  const [panel, setPanel] = useState(''), [reference, setReference] = useState(null);
  const permissions = data.taskPermissions?.[task.id] || {}, close = () => setPanel('');
  return <ReferenceSplit open={Boolean(reference)} initialReferenceId={reference || undefined} task={task} project={data.projects?.find(item => item.id === task.project_id)} data={data} onClose={() => setReference(null)}><section className="gw-tp" data-files aria-label={`Trabajo: ${task.title}`}>
    <div className="gw-tp-head"><div className="gw-tp-title"><h2>{task.title}</h2><div className="gw-tp-actions"><TaskMenu items={[
      canStop(task, permissions) && { id: 'stop', label: 'Avisar que algo me detiene', icon: PauseCircle, run: () => setPanel('stop') },
      permissions['qa.raise_issue'] && { id: 'issue', label: 'Reportar un problema', icon: AlertCircle, run: () => setPanel('issue') }]} /></div></div>
      <TaskFacts task={task} data={data} command={command} busy={busy} personal /></div>
    <StoppedNotice task={task} permissions={permissions} command={command} busy={busy} />
    {panel === 'stop' && <TaskAside title="Avisar que algo me detiene" onClose={close}><StopForm task={task} command={command} busy={busy} onDone={close} /></TaskAside>}
    {panel === 'issue' && <TaskAside title="Reportar un problema" onClose={close}><IssueForm task={task} command={command} busy={busy} onDone={close} /></TaskAside>}
    <TaskLayout label="Entrega" count={chatMessages(data.comments, task.id).length} brief={<TaskBrief task={task} data={data} onOpen={row => setReference(row.reference_id)} />} chat={<WorkConversation task={task} data={data} command={command} busy={busy} issue={false} />}>{children}</TaskLayout>
  </section></ReferenceSplit>;
}

export function PersonalWork({ project, data, task, actorId, command, api, busy, onPick, previewMode, onDirtyChange, onReference, referenceApi, supportApi, inboxApi, unitId, initialSupportId, initialDeliveryId, initialAnchorId, imageApi, videoApi, initialImageNoteId, initialImageVersionId, ultramarApi }) {
  const [filter, setFilter] = useState(() => task && deliveryGroup(task)==='delivered' ? 'sent' : 'active');
  const [focus, setFocus] = useState(false);
  const [split, setSplit] = useState(false);
  const [view, setView] = useState(() => initialDeliveryId ? 'inbox' : initialSupportId ? 'support' : 'deliveries');
  const [createRequest,setCreateRequest]=useState(0);
  const [workDirty, setWorkDirty] = useState(false);
  const [supportDirty, setSupportDirty] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState(null);
  const anyDirty = workDirty || supportDirty;
  const order = { changes_requested: 0, blocked: 1, in_progress: 2, assigned: 3, pending: 3, review: 4 };
  const mine = data.tasks.filter(item => item.project_id === project.id && taskIsMine(item, actorId)).map(t=>withDeadlineFacts(t,data)).sort((a,b) => (order[a.state] ?? 5) - (order[b.state] ?? 5) || (a.due_at ? new Date(a.due_at).getTime() : Infinity) - (b.due_at ? new Date(b.due_at).getTime() : Infinity));
  const tasks = mine.filter(item => deliveryGroup(item)===(filter==='sent'?'delivered':'pending'));
  const selected = tasks.find(item => item.id === task?.id) || tasks[0];
  const pending = mine.filter(item => deliveryGroup(item)==='pending').length;
  const groups = [{id:'deliveries',label:filter==='sent'?'Entregado':'Por entregar',items:tasks}].filter(g=>g.items.length);
  // Al entregar (o si te la regresan), la asignación cambia de lista: se sigue viendo, no queda la pantalla vacía.
  const shown = useRef(null);
  useEffect(() => {
    const last = shown.current, moved = last && mine.find(item => item.id === last.id), group = moved && deliveryGroup(moved);
    if (moved && group !== last.group && last.filter === filter) {
      shown.current = { id: moved.id, group, filter: group === 'delivered' ? 'sent' : 'active' };
      setFilter(shown.current.filter);
      if (task?.id !== moved.id) onPick?.(moved);
      return;
    }
    shown.current = selected ? { id: selected.id, group: deliveryGroup(selected), filter } : null;
  });
  useEffect(() => { onDirtyChange?.(anyDirty); }, [anyDirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  useEffect(() => { if (initialSupportId) changeView('support'); }, [initialSupportId]);
  useEffect(() => { if (initialDeliveryId) changeView('inbox'); }, [initialDeliveryId]);
  function newDocument() {
    if(view==='support'){setCreateRequest(n=>n+1);return;}
    requestNavigation(() => { setView('support');setCreateRequest(n=>n+1); });
  }
  function requestNavigation(action) { if (anyDirty) setPendingNavigation(() => action); else action(); }
  function openTask(target) { if (target?.id !== selected?.id || target?.id !== task?.id) requestNavigation(() => { onPick?.(target); jumpToTask(); }); else jumpToTask(); }
  function changeView(next) { if (next === view) return; requestNavigation(() => setView(next)); }
  return <section className="gw-wk gw-wk-mine" data-focus={selected && focus || undefined} data-split={selected && split || undefined} data-compact={selected && (focus || split) || undefined}>
    {focus && <h1 className="gw-sr-only">Mi trabajo</h1>}
    <div className="gw-wk-head"><div><h1>Mi trabajo</h1>{view === 'deliveries' ? <DeliverySummary tasks={mine} personal/> : <p>Tus documentos y lo que te enviaron.</p>}</div>{view === 'deliveries' && <CreateWork project={project} data={data} actorId={actorId} personal command={command} busy={busy} onCreated={openTask} />}</div>
    <div className="gw-opal-inbox-tabs" role="group" aria-label="Cambiar vista de Mi trabajo"><button type="button" aria-pressed={view === 'deliveries'} onClick={() => changeView('deliveries')}>Entregas</button><button type="button" aria-pressed={view === 'support'} onClick={() => changeView('support')}>Mis documentos <span>{data.support?.documents?.filter(row => row.author_id === actorId || row.share_scope !== 'private').length || 0}</span></button><button type="button" aria-pressed={view === 'inbox'} onClick={() => changeView('inbox')}>Bandeja de entrada</button></div>
    {view === 'inbox' ? <DocumentInbox unitId={unitId} inboxApi={inboxApi} initialDeliveryId={initialDeliveryId} anchorId={initialAnchorId} /> : view === 'support' ? <SupportDocuments createRequest={createRequest} inboxApi={inboxApi} initialAnchorId={initialAnchorId} project={project} data={data} actorId={actorId} supportApi={supportApi} busy={busy} onDirtyChange={setSupportDirty} onOpenTask={openTask} initialSupportId={initialSupportId} /> : <div className="gw-wk-mine-layout">
      <aside className="gw-wk-rail" aria-label="Lista de mi trabajo">
        <div className="gw-wk-seg" role="group" aria-label="Mostrar mi trabajo">
          <button type="button" aria-pressed={filter === 'active'} onClick={() => setFilter('active')}>Por entregar <span>{pending}</span></button>
          <button type="button" aria-pressed={filter === 'sent'} onClick={() => setFilter('sent')}>Entregado <span>{mine.length-pending}</span></button>
        </div>
        {groups.map(group => <div key={group.id} className="gw-wk-group" role="group" aria-label={group.label}>
          <h2 className="gw-wk-group-label">{group.label}</h2>
          <ul className="gw-wk-items">{group.items.map(item => <li key={item.id}><button type="button" className="gw-wk-work-item" aria-current={selected?.id === item.id || undefined} onClick={() => openTask(item)}>
            <strong>{item.title}</strong>{item.kind==='image'&&<span className="gw-wk-tag">Imagen · {item.current_version?`v${item.current_version}`:data.images?.drafts?.[item.id]?'Borrador':'Sin entregar'} · {project.title}</span>}{item.kind==='video'&&<span className="gw-wk-tag">Video · {item.current_version?`v${item.current_version}`:'Sin entregar'} · {project.title}</span>}
            <span className="gw-wk-work-meta"><Status state={item.state} kind={item.kind} /><DueLabel task={item} /></span>
            {item.kind==='image'&&<span className="gw-image-entry">{['assigned','in_progress','changes_requested','pending'].includes(item.state)?'Entregar imagen →':'Ver imagen y notas →'}</span>}{item.kind==='video'&&<span className="gw-image-entry">{['assigned','in_progress','changes_requested','pending'].includes(item.state)?'Subir video →':'Ver video y comentarios →'}</span>}{item.block_reason && <span className="gw-wk-work-reason">{item.block_reason}</span>}
          </button></li>)}</ul>
        </div>)}
        {!tasks.length && <p className="gw-wk-rail-empty">{filter === 'active' && mine.length ? 'No tienes entregas pendientes. Cambia a «Entregado» para ver lo enviado a revisión y lo aprobado.' : 'Aquí aparecerán tus entregas asignadas.'}</p>}
      </aside>
      {selected
        ? <div className="gw-deadline-editor"><UltramarOpen task={selected} data={data} previewMode={previewMode}/>{data.areas.find(a=>a.id===selected.area_id)?.specialty==='social'&&<VideoPublications project={project} data={data} actorId={actorId} api={videoApi} busy={busy}/>}{selected.kind==='video'
          ? <FileWork key={selected.id} task={selected} data={data} command={command} busy={busy}><VideoDelivery task={selected} data={data} actorId={actorId} api={videoApi} command={command} busy={busy} onDirtyChange={setWorkDirty}/></FileWork>
          : selected.kind==='image' ? <FileWork key={selected.id} task={selected} data={data} command={command} busy={busy}><ImageDelivery task={selected} data={data} actorId={actorId} api={imageApi} command={command} busy={busy} onDirtyChange={setWorkDirty} initialNoteId={initialImageNoteId} initialVersionId={initialImageVersionId}/></FileWork>
          : <WorkEditor key={selected.id} task={selected} data={data} actorId={actorId} api={api} command={command} previewMode={previewMode} busy={busy} onDirtyChange={setWorkDirty} onReference={onReference} focus={focus} onFocusChange={setFocus} onSplitChange={setSplit} referenceApi={referenceApi} />}</div>
        : <div className="gw-wk-empty"><FileText size={30} aria-hidden="true" /><h2>No tienes entregas pendientes en esta {productionNoun(project)}.</h2><p>Puedes crear un documento ahora, escribir en privado y enviarlo a otra persona. Tus asignaciones aparecerán en esta pestaña cuando las recibas.</p><div className="gw-mywork-actions"><button type="button" className="gw-wk-btn gw-wk-btn-primary" disabled={busy || !data.support?.creation_areas?.length} onClick={newDocument}><Plus size={16}/>Nuevo documento</button><button type="button" className="gw-wk-btn" onClick={onReference}>Consultar referencias de la {productionNoun(project)}</button></div></div>}
    </div>}{pendingNavigation && <DraftExitDialog onStay={() => setPendingNavigation(null)} onDiscard={() => { const navigate=pendingNavigation; setPendingNavigation(null); setWorkDirty(false); setSupportDirty(false); onDirtyChange?.(false); navigate(); }} />}
  </section>;
}

// Quién puede abrir la entrega en Revisión.
const reviews = permissions => Object.entries(permissions || {}).some(([key, value]) => value && (key.startsWith('review.') || ['qa.approve', 'qa.block_release', 'publication.approve_final', 'publication.execute'].includes(key)));
const KINDS = { document: ['Documento', FileText], image: ['Imagen', Image], video: ['Video', Film] };

function AssignmentDetail({ task, project, data, area, permissions, editable, canReview, options, command, busy, onReview, referenceApi, imageApi, videoApi, ultramarApi, onReference }) {
  const [panel, setPanel] = useState(''), [reading, setReading] = useState(false);
  const close = () => setPanel('');
  const version = data.versions.find(item => item.deliverable_id === task.id && item.version_number === task.current_version);
  const [kindName, KindIcon] = KINDS[task.kind] || KINDS.document;
  const canSchedule = Boolean(permissions['task.update_schedule']), important = ['high', 'urgent'].includes(task.priority);
  const setsVideo = ['video', 'design'].includes(project?.kind) && task.kind !== 'image' && data.video?.enabled, setsImage = data.images?.enabled && task.kind !== 'video';
  const empty = !task.description_document && !task.description?.trim();
  const menu = [
    editable && { id: 'edit', label: 'Editar', icon: PencilLine, run: () => setPanel('edit') },
    canSchedule && { id: 'important', label: important ? 'Quitar de importantes' : 'Marcar como importante', icon: Flag, disabled: busy, run: () => void command('task.schedule', { due_at: task.due_at || null, due_has_time: task.due_has_time !== false, priority: important ? 'normal' : 'high', deliverable_id: task.id }, task.revision) },
    { id: 'waits', label: 'Espera a otro trabajo', icon: Clock3, run: () => setPanel('waits') },
    ultramarApi && data.ultramar?.enabled && isLayoutTask(task, data) && { id: 'ultramar', label: 'Preparar para Ultramar', icon: LayoutTemplate, run: () => setPanel('ultramar') },
    canStop(task, permissions) && { id: 'stop', label: 'Avisar que algo lo detiene', icon: PauseCircle, run: () => setPanel('stop') },
    permissions['qa.raise_issue'] && { id: 'issue', label: 'Reportar un problema', icon: AlertCircle, run: () => setPanel('issue') }
  ];
  return <section className="gw-tp" aria-label={`Asignación: ${task.title}`}>
    <div className="gw-tp-head">
      <div className="gw-tp-title"><h2>{task.title}</h2><div className="gw-tp-actions">{canReview && <button type="button" className="gw-wk-btn gw-wk-btn-primary" onClick={() => onReview(task)}>Revisar entrega</button>}<TaskMenu items={menu} /></div></div>
      <TaskFacts task={task} data={data} command={command} busy={busy} canAssign={editable} canSchedule={canSchedule} />
    </div>
    <StoppedNotice task={task} permissions={permissions} command={command} busy={busy} />
    {panel === 'edit' && <TaskAside title="Editar asignación" onClose={close}><CommandForm key={task.revision} initial={task} busy={busy} fields={{ title: 'Título', description: { label: 'Qué hay que hacer', type: 'richtext', scope: { kind: 'assignment', taskId: task.id, projectId: project.id, areaId: task.area_id } } }} button="Guardar"
      onSave={async values => { const saved = await command('task.save', { ...values, responsible_id: task.responsible_id || null, deliverable_id: task.id, collaborator_ids: task.collaborator_ids || [] }, task.revision); if (saved) close(); return saved; }} /></TaskAside>}
    {panel === 'waits' && <TaskAside title="Espera a otro trabajo" onClose={close}><WaitsForm task={task} data={data} options={options} command={command} busy={busy} onDone={close} /></TaskAside>}
    {panel === 'stop' && <TaskAside title="Avisar que algo lo detiene" onClose={close}><StopForm task={task} command={command} busy={busy} onDone={close} /></TaskAside>}
    {panel === 'issue' && <TaskAside title="Reportar un problema" onClose={close}><IssueForm task={task} command={command} busy={busy} onDone={close} /></TaskAside>}
    {panel === 'ultramar' && <TaskAside title="Preparar para Ultramar" onClose={close}><UltramarPrepare key={`ultramar-${task.id}-${task.revision}`} task={task} data={data} api={ultramarApi} busy={busy} editable={editable} /></TaskAside>}
    {panel === 'kind' && <TaskAside title="Qué se entrega" onClose={close}>
      {setsVideo && <VideoKindForm key={`video-kind-${task.id}-${task.revision}`} task={task} project={project} video={data.video} api={videoApi} busy={busy} editable={editable && Boolean(permissions['task.assign'])} />}
      {setsImage && <ImageSpecForm noun={productionNoun(project)} key={`spec-${task.id}-${task.revision}`} task={task} spec={data.images.specs?.[task.id]} api={imageApi} busy={busy} editable={editable && (data.images.uploads_enabled ?? data.images.policy?.images_enabled)} />}
    </TaskAside>}
    <TaskLayout count={chatMessages(data.comments, task.id).length} chat={<WorkConversation task={task} data={data} command={command} busy={busy} issue={false} />}>
      <section className="gw-tp-block"><h3>Qué hay que hacer{area && <small>{area.name}</small>}</h3>
        {!empty ? task.description_document ? <StructuredDocument document={task.description_document} /> : <p className="gw-wk-prose">{task.description}</p>
          : editable ? <button type="button" className="gw-tp-write" onClick={() => setPanel('edit')}>Escribe qué hay que hacer</button> : <p className="gw-tp-quiet">Sin indicaciones.</p>}
        <TaskMaterials task={task} data={data} editable={editable} referenceApi={referenceApi} onOpen={onReference} />
      </section>
      <section className="gw-tp-block"><h3>Entrega{(setsVideo || setsImage) && <button type="button" className="gw-tp-link" onClick={() => setPanel('kind')}>{editable && !task.current_version ? 'Cambiar qué se entrega' : 'Ver detalles'}</button>}</h3>
        {task.current_version > 0 ? <button type="button" className="gw-tp-delivery" aria-expanded={reviews(permissions) ? undefined : reading} onClick={() => reviews(permissions) ? onReview(task) : setReading(value => !value)}><KindIcon size={20} aria-hidden="true" /><span><strong>{kindName} · versión {task.current_version}</strong>{version?.created_at && <small>Se entregó {savedLabel(version.created_at)}</small>}</span><ChevronRight size={17} aria-hidden="true" /></button>
          : <p className="gw-tp-delivery" data-empty><KindIcon size={20} aria-hidden="true" /><span><strong>{kindName}</strong><small>Todavía no se entrega.</small></span></p>}
        {reading && !reviews(permissions) && <div className="gw-tp-reading">{version?.content_document ? <StructuredDocument document={version.content_document} /> : <DocumentContent content={version?.content_markdown || 'Esta entrega es un archivo.'} />}</div>}
        <p className="gw-tp-quiet">{nextStep(task)}</p>
      </section>
      {area?.specialty === 'social' && <VideoPublications project={project} data={data} api={videoApi} busy={busy} />}
    </TaskLayout>
  </section>;
}

const FILTERS = [['all','Todo'],['late','Vencidas'],['soon','Vencen pronto'],['unassigned','Sin responsable'],['blocked','Bloqueado']];

export function AreaAssignments({ project, data, task, command, busy, onPick, onReview, referenceApi, imageApi, videoApi, ultramarApi }) {
  const [query, setQuery] = useState('');
  const [referenceTarget,setReferenceTarget] = useState(null);
  const [filter, setFilter] = useState('all');
  const [personId,setPersonId]=useState('');
  const [areaId, setAreaId] = useState('');
  const [filtering, setFiltering] = useState(false);
  const scoped = data.tasks.filter(item => item.project_id === project.id && data.taskPermissions?.[item.id]?.['task.assign']).map(t=>withDeadlineFacts(t,data));
  const areas = data.areas.filter(area => area.project_id === project.id && data.areaPermissions?.[area.id]?.['task.assign']);
  const matches=(item,key=filter)=>key==='all'||(key==='blocked'?item.state==='blocked':key==='unassigned'?!item.responsible_id:key==='late'?deadlineStatus(item).key==='late':['soon','today'].includes(deadlineStatus(item).key));
  const nameOf = id => data.members.find(member => member.user_id === id)?.display_name || '';
  const tasks = scoped.filter(item => matches(item) && (!personId || item.responsible_id===personId || item.collaborator_ids?.includes(personId)) && (!areaId || item.area_id === areaId) && `${item.title} ${nameOf(item.responsible_id)}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const selected = tasks.find(item => item.id === task?.id) || tasks[0];
  const permissions = selected && data.taskPermissions[selected.id];
  const area = selected && data.areas.find(item => item.id === selected.area_id);
  const canReview = selected && canReviewTask(selected, permissions, area);
  const editable = selected && ['pending', 'assigned', 'in_progress', 'review', 'changes_requested', 'blocked'].includes(selected.state);
  const narrowed = Boolean(areaId || personId);
  const chips = FILTERS.map(([key, label]) => [key, label, key === 'all' ? 0 : scoped.filter(item => matches(item, key)).length]).filter(([key, , count]) => key === 'all' || count || filter === key);
  return <section className="gw-wk gw-wk-team">
    <div className="gw-wk-head"><div><h1>Asignaciones</h1><DeliverySummary tasks={scoped} noun={productionNoun(project)}/></div><CreateWork project={project} data={data} command={command} busy={busy} onCreated={onPick} /></div>
    <div className="gw-wk-team-layout">
      <div className="gw-wk-list">
        <div className="gw-tp-filters">
          <div className="gw-tp-filter-row"><label className="gw-wk-search"><span className="gw-sr-only">Buscar asignación o persona</span><Search size={16} aria-hidden="true" /><input type="search" placeholder="Buscar trabajo o persona" value={query} onChange={event => setQuery(event.target.value)} /></label>
            <button type="button" className="gw-wk-icon-btn" aria-expanded={filtering} aria-pressed={narrowed} aria-label="Filtrar por área o persona" title="Filtrar por área o persona" onClick={() => setFiltering(value => !value)}><SlidersHorizontal size={17} aria-hidden="true" /></button></div>
          <div className="gw-tp-filter-more" hidden={!filtering}>
            {areas.length > 1 && <label>Área<select value={areaId} onChange={event => setAreaId(event.target.value)}><option value="">Todas</option>{areas.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
            <label>Persona<select aria-label="Filtrar por persona" value={personId} onChange={e=>setPersonId(e.target.value)}><option value="">Todas</option>{data.members.filter(m=>scoped.some(t=>t.responsible_id===m.user_id||t.collaborator_ids?.includes(m.user_id))).map(m=><option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}</select></label>
          </div>
          {chips.length > 1 && <div className="gw-wk-chipset" role="group" aria-label="Filtrar asignaciones">{chips.map(([key, label, count]) => <button type="button" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}{key !== 'all' && <span>{count}</span>}</button>)}</div>}
          <span className="gw-sr-only" role="status">{tasks.length} {tasks.length === 1 ? 'trabajo' : 'trabajos'}</span>
        </div>
        <DeliveryGroups tasks={tasks} renderItem={item => { const person = nameOf(item.responsible_id); const due = deadlineStatus(item); return <li key={item.id}><button type="button" className="gw-wk-assign-item" aria-current={selected?.id === item.id || undefined} onClick={() => { onPick(item); jumpToTask(); }}>
          <Avatar name={person} />
          <span className="gw-wk-assign-main">
            <strong>{item.title}</strong>{item.kind==='image'&&<span className="gw-wk-tag">Imagen · {item.current_version?`v${item.current_version}`:data.images?.drafts?.[item.id]?'Borrador':'Sin entregar'} · {project.title}</span>}{item.kind==='video'&&<span className="gw-wk-tag">Video · {item.current_version?`v${item.current_version}`:'Sin entregar'} · {project.title}</span>}
            <span className="gw-wk-assign-sub">{person || <em>Sin responsable</em>}{areas.length > 1 && ` · ${data.areas.find(row => row.id === item.area_id)?.name || ''}`}</span>
            <span className="gw-wk-assign-foot"><Status state={item.state} kind={item.kind} />{['high', 'urgent'].includes(item.priority) && <span className="gw-wk-tag" data-tone={item.priority}>{STUDIO_PRIORITIES[item.priority]}</span>}<DueLabel task={item}/></span>
          </span>
        </button></li>; }}/>
        {!tasks.length && <div className="gw-wk-list-empty"><Inbox size={22} aria-hidden="true" />{scoped.length ? <><p>Ninguna asignación coincide con la búsqueda o el filtro.</p><button type="button" className="gw-wk-btn" onClick={() => { setQuery(''); setFilter('all'); setAreaId(''); setPersonId(''); }}>Mostrar todas las asignaciones</button></> : <p>Todavía no hay asignaciones en tu área.</p>}</div>}
      </div>
      {selected ? <ReferenceSplit open={Boolean(referenceTarget)} initialReferenceId={referenceTarget} task={selected} project={project} data={data} onClose={()=>setReferenceTarget(null)}><AssignmentDetail key={selected.id} task={selected} project={project} data={data} area={area} permissions={permissions} editable={Boolean(editable)} canReview={canReview} options={scoped} command={command} busy={busy} onReview={onReview}
        referenceApi={referenceApi} imageApi={imageApi} videoApi={videoApi} ultramarApi={ultramarApi} onReference={row => setReferenceTarget(row.reference_id)} /></ReferenceSplit> : <div className="gw-wk-empty"><Inbox size={30} aria-hidden="true" /><h2>Selecciona una asignación</h2><p>{scoped.length ? 'Elige una de la lista para ver sus indicaciones, su fecha y a quién está asignada.' : 'Cuando crees una asignación, aparecerá aquí con su responsable y su fecha.'}</p></div>}
    </div>
  </section>;
}
