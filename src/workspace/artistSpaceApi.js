// Espacio de artista guardado en la cuenta: el documento en Supabase (`workspace_artist_spaces`, sólo del dueño) y las
// fotos y los audios en Cloudflare R2, privados. Misma forma que el almacén de la demo (ver artistStore.js).
// Para subir un archivo ver mediaUpload.js. Sólo cuando ya quedó registrado se guarda el espacio que lo menciona.
import { accountFileUrl, uploadAccountFile } from './mediaUpload.js';
import { ULTRAMAR_WEB } from './pieceLink.mjs';
import { tr } from './i18n.mjs';

const CONFLICT = 'Tu espacio cambió en otra ventana. Se cargó la última versión.';
const failure = error => Object.assign(Error(/fetch|network|load failed/i.test(error.message || '') ? tr('No hay conexión. Intenta de nuevo.') : tr(error.message)), { code: error.code });
// Personas que se anotaron en la lista antes de que existieran las invitaciones: están en tu lista, no «invitadas».
const listed = person => person.status === 'invited' && !person.shared ? { ...person, status: 'active' } : person;

export function accountArtistStore(client) {
  const uploaded = new Set();
  const call = async (name, args) => { const { data, error } = await client.rpc(name, args); if (error) throw failure(error); return data; };
  // Si el espacio cambió mientras el archivo subía, se vuelve a guardar sin subirlo otra vez.
  const upload = async (spaceKey, attachment) => { if (!uploaded.has(attachment.id)) { await uploadAccountFile(client, spaceKey, attachment); uploaded.add(attachment.id); } };
  return {
    kind: 'account',
    async read(key) {
      const { data, error } = await client.from('workspace_artist_spaces').select('data, revision').eq('space_key', key).maybeSingle();
      if (error) throw failure(error);
      return data ? { ...data.data, ...(Array.isArray(data.data.collaborators) && { collaborators: data.data.collaborators.map(listed) }), revision: data.revision } : null;
    },
    // Sólo el número: para saber si hay algo nuevo sin bajar todo el espacio.
    async revision(key) {
      const { data, error } = await client.from('workspace_artist_spaces').select('revision').eq('space_key', key).maybeSingle();
      if (error) throw failure(error);
      return data?.revision || 0;
    },
    async save(key, space, attachment) {
      if (attachment) await upload(key, attachment);
      const { revision = 0, ...data } = space;
      const { data: next, error } = await client.rpc('workspace_artist_space_save', { p_key: key, p_data: data, p_revision: revision });
      if (error) throw error.code === '40001' ? Object.assign(Error(CONFLICT), { code: '40001' }) : failure(error);
      return { ...space, revision: next };
    },
    async fileUrl(id) {
      const url = await accountFileUrl(client, id); // También lo que subió otra persona de la obra, si te corresponde.
      return url ? { url, local: false } : null;
    },
    async storage() { return call('workspace_artist_storage'); },
    // Almacenamiento de la cuenta: cuánto ocupa, la papelera de 30 días y qué hacer con cada cosa.
    cloud: {
      status: () => call('gba_cloud_status'),
      item: (key, id) => call('gba_cloud_trash_item', { p_key: key, p_id: id }),
      restoreDesign: id => call('gba_cloud_restore_design', { p_id: id }),
      restorePersonal: id => call('gba_cloud_restore_personal', { p_id: id }),
      restoreTalk: id => call('gba_cloud_restore_talk', { p_id: id }),
      forget: ids => call('gba_cloud_forget', { p_ids: ids }),
    },
    // Piezas en Ultramar: los datos van por la cuenta, no por el enlace.
    pieces: {
      base: ULTRAMAR_WEB,
      send: (id, data) => call('gba_piece_send', { p_piece: id, p_data: data }),
      list: () => call('gba_pieces'),
    },
    // Invitar por GBA ID: { person, revision, can_enter } o { error } con el motivo en palabras.
    invite: (key, { projectId, gbaId, role, access, personId = null }) => call('workspace_artist_invite', { p_key: key, p_project: projectId, p_handle: gbaId, p_role: role, p_access: access, p_person: personId }),
  };
}

// Obras de otros artistas que comparten contigo. Cada acción la hace el servidor sobre lo último guardado y devuelve tu parte.
export function sharedWorksApi(client) {
  const call = async (name, args) => { const { data, error } = await client.rpc(name, args); if (error) throw failure(error); return data; };
  return {
    list: () => call('workspace_artist_shared'),
    work: (share, revision = null) => call('workspace_artist_shared_work', { p_share: share, p_revision: revision }),
    answer: (share, value) => call('workspace_artist_shared_answer', { p_share: share, p_answer: value }),
    act: (share, action, data) => call('workspace_artist_shared_act', { p_share: share, p_action: action, p_data: data }),
    async addVersion(share, file, id = crypto.randomUUID()) {
      await uploadAccountFile(client, 'artist:shared', { id, file });
      return call('workspace_artist_shared_act', { p_share: share, p_action: 'version.add', p_data: { id } });
    },
  };
}
