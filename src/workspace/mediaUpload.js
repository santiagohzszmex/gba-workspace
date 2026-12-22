// Subir un archivo privado de la cuenta a Cloudinary (espacio de artista y fotos de tareas):
// 1) la función del servidor «artist-media» revisa acceso y límites y firma la subida; 2) el archivo va directo del
// aparato a Cloudinary (no pasa por nuestro servidor); 3) la función confirma con Cloudinary lo que llegó y lo registra.
export async function uploadAccountFile(client, spaceKey, { id, file }) {
  async function media(body) {
    const { data, error } = await client.functions.invoke('artist-media', { body });
    if (error) {
      let message = '';
      try { message = (await error.context?.json?.())?.error || ''; } catch { /* sin cuerpo */ }
      throw Error(message || 'No pudimos subir el archivo. Revisa tu conexión e intenta de nuevo.');
    }
    return data;
  }
  const signed = await media({ action: 'sign', spaceKey, fileId: id, bytes: file.size, mime: file.type || '', name: file.name || '' });
  const form = new FormData();
  for (const [key, value] of Object.entries(signed.fields)) form.set(key, value);
  form.set('file', file);
  const sent = await fetch(signed.url, { method: 'POST', body: form });
  if (!sent.ok) throw Error('No pudimos subir el archivo. Revisa tu conexión e intenta de nuevo.');
  const confirmed = await media({ action: 'confirm', spaceKey, fileId: id, resourceType: signed.resourceType, mime: file.type || '', name: file.name || '' });
  return confirmed.url;
}

// Foto ligera antes de subirla: JPEG de hasta 1600 px. Si el navegador no puede leerla, va tal cual.
export async function lightPhoto(file, side = 1600) {
  try {
    const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale); canvas.height = Math.round(picture.height * scale);
    canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close?.();
    const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.82));
    return blob ? new File([blob], 'tarea.jpg', { type: 'image/jpeg' }) : file;
  } catch { return file; }
}
