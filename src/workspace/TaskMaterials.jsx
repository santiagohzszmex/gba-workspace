import React, { useEffect, useState } from 'react';
import { BookOpen, Plus, Upload } from 'lucide-react';
import { productionNoun } from './productionKinds.mjs';
export default function TaskMaterials({ task, data, editable = false, referenceApi, onOpen }) {
  const rows = data.taskReferences?.[task.id] || [];
  const available = [...(data.references || []), ...(data.approvedDocuments || []).map(document=>({...document,id:document.version_id,title:document.title})), ...(data.privateTaskReferences || []).filter(reference=>reference.deliverable_id===task.id)];
  const [selected,setSelected] = useState(rows.map(row=>row.reference_id)), [error,setError] = useState(''), [saving,setSaving] = useState(false);
  useEffect(()=>setSelected(rows.map(row=>row.reference_id)),[task.id,JSON.stringify(rows.map(row=>row.reference_id))]);
  async function save(ids=selected,refresh=false){setSaving(true);setError('');try{await referenceApi('task.references',{task,ids,refresh});}catch(failure){setError(failure.message);}finally{setSaving(false);}}
  async function upload(event){const file=event.target.files?.[0];event.target.value='';if(!file)return;setSaving(true);setError('');try{await referenceApi('task.upload',{task},file);}catch(failure){setError(failure.message);}finally{setSaving(false);}}
  // Lo que ya se eligió aparece siempre, aunque sea de una versión anterior: así se puede quitar.
  const pickable = [...rows.filter(row => !available.some(item => item.id === row.reference_id)).map(row => ({ id: row.reference_id, title: row.title })), ...available];
  if (!rows.length && !(editable && referenceApi)) return null;
  const line = row => `Versión ${row.revision}${row.latest_revision !== row.revision ? ' · Hay una actualización' : ''}`;
  return <section className="gw-tp-materials" aria-label="Materiales para este trabajo">
    {rows.length > 0 && <ul>{rows.map(row => <li key={row.reference_id}><button type="button" title={line(row)} onClick={() => onOpen?.(row)}><BookOpen size={15} aria-hidden="true" /><span>{row.title}</span>{row.latest_revision !== row.revision && <i title="Hay una actualización" aria-label="Hay una actualización" />}</button></li>)}</ul>}
    {editable && referenceApi && <details><summary><Plus size={15} aria-hidden="true" />Material</summary><div className="gw-tp-materials-panel">
      <p>Elige lo que la persona necesita consultar. Se conserva la versión de hoy.</p>
      {rows.some(row => row.latest_revision !== row.revision) && <ul className="gw-tp-updates">{rows.filter(row => row.latest_revision !== row.revision).map(row => <li key={row.reference_id}><span>«{row.title}» tiene una versión nueva.</span><button type="button" className="gw-tp-link" disabled={saving} onClick={() => void save(selected.map(id => id === row.reference_id ? row.latest_source_id : id), true)}>Usar la nueva</button></li>)}</ul>}
      {pickable.length ? <div className="gw-opal-material-picker">{pickable.map(reference => <label key={reference.id}><input type="checkbox" checked={selected.includes(reference.id)} disabled={saving} onChange={event => setSelected(ids => event.target.checked ? [...ids, reference.id] : ids.filter(id => id !== reference.id))} /><span>{reference.title}</span></label>)}</div> : <p>Todavía no hay documentos en la {productionNoun(data.projects?.find(p => p.id === task.project_id))}.</p>}
      <div className="gw-tp-row"><button type="button" className="gw-wk-btn gw-wk-btn-primary" disabled={saving} onClick={() => void save()}>{saving ? 'Guardando…' : 'Guardar'}</button>
        <label className="gw-wk-btn gw-tp-upload"><Upload size={15} aria-hidden="true" />Subir PDF o imagen<input type="file" aria-label="Archivo de referencia para la asignación" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif,image/tiff,image/avif,image/heic,image/heif,.pdf,.jpg,.jpeg,.png,.webp,.gif,.tif,.tiff,.avif,.heic,.heif" disabled={saving} onChange={upload} /></label></div>
      <small>Hasta 25 MB por archivo. Sólo lo ve quien tiene acceso.</small></div></details>}{error && <p role="alert" className="gw-error">{error}</p>}
  </section>;
}
