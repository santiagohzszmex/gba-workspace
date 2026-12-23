// Conversación con el servidor: enviar un mensaje, traer los nuevos y guardar o entregar después de una plática.
import { documentText } from './documentModel.js';
import { alreadySent, chatMessages, mergeMessages, missingImages, onlyTalked, sameMessages, syncSince, taskChanged } from './chatModel.mjs';

const TRIES = 4;
export function chatSync({ supabase, rpc, actorId, unitId, latest, update, originals }) {
  // Cada mensaje sube la revisión de su asignación. Si al guardar o entregar resulta que sólo hubo mensajes,
  // se sigue con la revisión nueva; si cambió algo más, la persona ve el aviso de siempre.
  async function withRevision(taskId, revision, run) {
    try { return await run(revision); }
    catch (error) {
      const task = latest().tasks.find(item => item.id === taskId);
      if (!task || task.revision !== revision || !taskChanged(error)) throw error;
      const { data: row } = await supabase.from('workspace_deliverables').select('*').eq('id', taskId).maybeSingle();
      if (!row || row.revision === revision || !onlyTalked(task, row)) throw error;
      return run(row.revision);
    }
  }

  async function syncComments(taskId, since) {
    if (!taskId) return [];
    const from = since || syncSince(latest().comments.filter(item => item.deliverable_id === taskId));
    let query = supabase.from('workspace_comments').select('*').eq('deliverable_id', taskId).order('created_at', { ascending: false });
    if (from) query = query.gte('created_at', from);
    const { data: rows, error } = await query;
    if (error) throw error;
    // Las imágenes de los mensajes nuevos: sin su ficha no se pueden abrir.
    const images = (await Promise.all(missingImages(rows, originals()).map(id => rpc('workspace_original_descriptor', { p_id: id }).catch(() => null)))).filter(Boolean);
    update(current => {
      const before = current.comments.filter(item => item.deliverable_id === taskId), after = mergeMessages(before, rows);
      if (!images.length && sameMessages(chatMessages(before, taskId), chatMessages(after, taskId))) return current;
      return { ...current, comments: [...current.comments.filter(item => item.deliverable_id !== taskId), ...after], documentOriginals: [...(current.documentOriginals || []), ...images] };
    });
    return rows;
  }

  // Un mensaje no depende de la revisión que se está viendo: siempre toma la actual. Si falla, lanza el error y el chat conserva
  // el texto. `since` es la hora de un intento anterior: antes de repetirlo se busca si sí llegó.
  async function sendMessage(task, document, { since = 0 } = {}) {
    const text = documentText(document);
    if (since && alreadySent(await syncComments(task.id, new Date(since - 120000).toISOString()), actorId, text, since)) return;
    const payload = { unit_id: unitId, project_id: task.project_id, deliverable_id: task.id, body: text, body_document: document, editor_version: 2 };
    for (let attempt = 1; ; attempt++) {
      const { data: row, error } = await supabase.from('workspace_deliverables').select('revision').eq('id', task.id).single();
      if (error) throw error;
      try { await rpc('workspace_command', { p_action: 'comment.add', p_data: payload, p_revision: row.revision }); break; }
      catch (failure) { if (attempt >= TRIES || !taskChanged(failure)) throw failure; }
    }
    await syncComments(task.id).catch(() => {});
  }

  return { withRevision, syncComments, sendMessage };
}
