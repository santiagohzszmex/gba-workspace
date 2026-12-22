// Espacio de artista guardado en la cuenta: el documento en Supabase (`workspace_artist_spaces`, sólo del dueño) y las
// fotos y los audios en Cloudinary, privados. Misma forma que el almacén de la demo (ver artistStore.js).
// Para subir un archivo ver mediaUpload.js. Sólo cuando ya quedó registrado se guarda el espacio que lo menciona.
import { uploadAccountFile } from './mediaUpload.js';

export function accountArtistStore(client) {
  const urls = new Map();
  const upload = async (spaceKey, attachment) => { urls.set(attachment.id, await uploadAccountFile(client, spaceKey, attachment)); };
  return {
    kind: 'account',
    async read(key) {
      const { data, error } = await client.from('workspace_artist_spaces').select('data, revision').eq('space_key', key).maybeSingle();
      if (error) throw Error(error.message);
      return data ? { ...data.data, revision: data.revision } : null;
    },
    async save(key, space, attachment) {
      if (attachment) await upload(key, attachment);
      const { revision = 0, ...data } = space;
      const { data: next, error } = await client.rpc('workspace_artist_space_save', { p_key: key, p_data: data, p_revision: revision });
      if (error) throw Error(error.code === '40001' ? 'Tu espacio cambió en otra ventana. Se cargó la última versión.' : error.message);
      return { ...space, revision: next };
    },
    async fileUrl(id) {
      if (!urls.has(id)) {
        const { data, error } = await client.from('workspace_artist_files').select('url').eq('id', id).maybeSingle();
        if (error || !data) return null;
        urls.set(id, data.url);
      }
      return { url: urls.get(id), local: false };
    },
    async storage() {
      const { data, error } = await client.rpc('workspace_artist_storage');
      if (error) throw Error(error.message);
      return data;
    },
  };
}
