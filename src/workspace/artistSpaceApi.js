// Espacio de artista guardado en la cuenta: el documento en Supabase (`workspace_artist_spaces`, sólo del dueño) y las
// fotos y los audios en Cloudinary, privados. Misma forma que el almacén de la demo (ver artistStore.js).
//
// Subir un archivo: 1) la función del servidor «artist-media» revisa acceso y límites y firma la subida; 2) el archivo
// va directo del aparato a Cloudinary (no pasa por nuestro servidor); 3) la función confirma con Cloudinary lo que
// llegó y lo registra. Sólo entonces se guarda el espacio que lo menciona.
export function accountArtistStore(client) {
  const urls = new Map();
  async function media(body) {
    const { data, error } = await client.functions.invoke('artist-media', { body });
    if (error) {
      let message = '';
      try { message = (await error.context?.json?.())?.error || ''; } catch { /* sin cuerpo */ }
      throw Error(message || 'No pudimos subir el archivo. Revisa tu conexión e intenta de nuevo.');
    }
    return data;
  }
  async function upload(spaceKey, { id, file }) {
    const signed = await media({ action: 'sign', spaceKey, fileId: id, bytes: file.size, mime: file.type || '', name: file.name || '' });
    const form = new FormData();
    for (const [key, value] of Object.entries(signed.fields)) form.set(key, value);
    form.set('file', file);
    const sent = await fetch(signed.url, { method: 'POST', body: form });
    if (!sent.ok) throw Error('No pudimos subir el archivo. Revisa tu conexión e intenta de nuevo.');
    const confirmed = await media({ action: 'confirm', spaceKey, fileId: id, resourceType: signed.resourceType, mime: file.type || '', name: file.name || '' });
    urls.set(id, confirmed.url);
  }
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
