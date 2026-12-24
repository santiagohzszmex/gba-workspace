// Grana · Fotos y audios personales en Cloudflare R2, privados: espacio de artista, obras compartidas y fotos de tareas.
// Los archivos de los equipos viven aparte, en «workspace-originals»: ni el almacén ni la llave son los mismos.
//   PUT  /files/<id>          sube un archivo. La base decide si cabe y de quién es; se registra cuando ya se guardó.
//   POST /links {ids}         enlaces temporales de los archivos que esa persona sí puede abrir.
//   GET  /f/<dueño>/<id>?e&s  abre un archivo con su enlace, también por partes (para adelantar un audio).
//   Cada hora                 borra lo que ya cumplió 30 días en la papelera o perdió su cuenta o su tarea.
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const LINK_SECONDS = 12 * 3600; // Una jornada de trabajo; después la app pide otro.
const SHOWN = /^(image\/(jpeg|png|webp|gif|avif|heic|heif)|(audio|video)\/[a-z0-9.+-]+)$/; // Lo demás sólo se descarga.
const encoder = new TextEncoder();
const problem = (message, status = 400) => Object.assign(Error(message), { status });
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));

async function linkKey(env) {
  return crypto.subtle.importKey('raw', encoder.encode(`grana-files-link:${env.GATEWAY_KEY}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
const signedText = (path, until) => encoder.encode(`${path}:${until}`);

export function createFilesGateway({ fetcher = (...args) => fetch(...args), logger = console, now = Date.now, fixedLength = size => new FixedLengthStream(size) } = {}) {
  async function rpc(env, name, args, bearer) {
    const response = await fetcher(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, { method: 'POST',
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json', ...(bearer && { Authorization: bearer }) },
      body: JSON.stringify({ ...args, p_gateway_key: env.GATEWAY_KEY }) });
    const body = await response.json().catch(() => null);
    if (response.status === 401) throw Object.assign(problem('Inicia sesión otra vez.', 401), { answered: true });
    // `answered`: la base sí respondió que no. Si no hubo respuesta clara, no se sabe si alcanzó a registrarse.
    if (!response.ok) throw Object.assign(problem(response.status < 500 && body?.message || 'No pudimos revisar tu espacio. Intenta de nuevo.', response.status === 403 ? 403 : response.status < 500 ? 409 : 502), { answered: response.status < 500 });
    return body;
  }
  async function link(env, origin, objectKey) {
    // `grana/artists/<dueño>/<id>`. El plazo se redondea para que el mismo archivo conserve su enlace un rato.
    const path = `/f/${objectKey.split('/').slice(2).join('/')}`, until = Math.ceil(now() / 1000 / 3600) * 3600 + LINK_SECONDS;
    const signature = b64(await crypto.subtle.sign('HMAC', await linkKey(env), signedText(path, until)));
    return { url: `${origin}${path}?e=${until}&s=${signature}`, until };
  }

  async function upload(request, env, url, id, bearer) {
    const size = Number(request.headers.get('x-file-size')), space = request.headers.get('x-space-key') || '';
    const mime = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase().slice(0, 100);
    let name; try { name = decodeURIComponent(request.headers.get('x-file-name') || '').slice(0, 200); } catch { throw problem('Nombre de archivo inválido.'); }
    if (!Number.isSafeInteger(size) || size < 1 || !request.body) throw problem('El archivo está vacío.');
    const reserved = await rpc(env, 'grana_file_begin', { p_id: id, p_space_key: space, p_bytes: size }, bearer);
    const done = async status => ({ status, body: { id, ...await link(env, url.origin, reserved.object_key) } });
    if (reserved.ready) { await request.body.cancel().catch(() => {}); return done(200); } // Ya se había guardado: se perdió la respuesta.
    const abort = new AbortController();
    let pumping;
    try {
      const fixed = fixedLength(size); // Ni un byte más ni uno menos de lo que la base aprobó.
      pumping = request.body.pipeTo(fixed.writable, { signal: abort.signal });
      const [object] = await Promise.all([env.FILES.put(reserved.object_key, fixed.readable, { httpMetadata: { contentType: mime || 'application/octet-stream' }, storageClass: 'Standard' }), pumping]);
      if (object?.size !== size) throw Error('size');
    } catch {
      abort.abort(); await pumping?.catch(() => {});
      await env.FILES.delete(reserved.object_key).catch(() => {}); // Si no se puede, la limpieza de cada hora lo quita.
      throw problem('El archivo no llegó completo. Intenta subirlo otra vez.');
    }
    try { await rpc(env, 'grana_file_finish', { p_id: id, p_space_key: space, p_bytes: size, p_name: name, p_mime: mime }, bearer); }
    catch (error) { if (error.answered) await env.FILES.delete(reserved.object_key).catch(() => {}); throw error; }
    return done(201);
  }

  async function open(request, env, url, headers) {
    const until = Number(url.searchParams.get('e'));
    let signature; try { signature = un64(url.searchParams.get('s') || ''); } catch { throw problem('Enlace inválido.', 403); }
    if (!Number.isSafeInteger(until) || until <= now() / 1000 || !await crypto.subtle.verify('HMAC', await linkKey(env), signature, signedText(url.pathname, until))) throw problem('El enlace venció. Vuelve a abrir el archivo.', 403);
    const key = `grana/artists/${url.pathname.slice(3)}`, asked = request.headers.get('range');
    let range;
    if (asked) {
      const total = (await env.FILES.head(key))?.size, match = /^bytes=(\d*)-(\d*)$/.exec(asked);
      if (!total) throw problem('El archivo ya no está disponible.', 404);
      const first = match?.[1] ? Number(match[1]) : Math.max(0, total - Number(match?.[2])), last = match?.[1] && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
      if (!match || !(match[1] || Number(match[2])) || first > last) return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${total}` } });
      range = { offset: first, length: last - first + 1 };
    }
    const object = await env.FILES.get(key, range ? { range } : undefined);
    if (!object?.body) throw problem('El archivo ya no está disponible.', 404);
    const type = object.httpMetadata?.contentType || '', shown = SHOWN.test(type);
    return new Response(object.body, { status: range ? 206 : 200, headers: { ...headers, 'Cache-Control': 'private, max-age=3600', 'Accept-Ranges': 'bytes',
      'Content-Type': shown ? type : 'application/octet-stream', 'Content-Disposition': shown ? 'inline' : 'attachment', 'Content-Length': String(range?.length ?? object.size),
      ...(range && { 'Content-Range': `bytes ${range.offset}-${range.offset + range.length - 1}/${object.size}` }) } });
  }

  return {
    async scheduled(_controller, env) {
      let removed = 0;
      for (let round = 0; round < 10; round += 1) {
        const keys = await rpc(env, 'grana_files_purge_claim', {});
        if (!keys.length) break;
        await env.FILES.delete(keys);
        await rpc(env, 'grana_files_purge_done', { p_keys: keys });
        removed += keys.length;
      }
      return { removed };
    },
    async fetch(request, env) {
      const url = new URL(request.url), origin = request.headers.get('origin');
      const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).includes(origin);
      const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'cross-origin', Vary: 'Origin',
        ...(allowed && { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, Range, X-File-Name, X-File-Size, X-Space-Key', 'Access-Control-Max-Age': '600' }) };
      const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
      if (origin && !allowed) return json({ error: 'Origen no autorizado.' }, 403);
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
      if (!env.FILES || !env.GATEWAY_KEY || !env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) return json({ error: 'Las fotos y los audios se activan pronto. Por ahora no se pueden subir.' }, 503);
      try {
        if (request.method === 'GET' && new RegExp(`^/f/${UUID}/${UUID}$`).test(url.pathname)) return await open(request, env, url, headers);
        const bearer = request.headers.get('authorization') || '';
        if (!/^Bearer \S+$/.test(bearer)) throw problem('Inicia sesión otra vez.', 401);
        const file = new RegExp(`^/files/(${UUID})$`).exec(url.pathname);
        if (file && request.method === 'PUT') { const { status, body } = await upload(request, env, url, file[1], bearer); return json(body, status); }
        if (url.pathname === '/links' && request.method === 'POST') {
          if (Number(request.headers.get('content-length')) > 8192) throw problem('Solicitud inválida.', 413);
          let ids; try { ({ ids } = await request.json()); } catch { throw problem('Solicitud inválida.'); }
          if (!Array.isArray(ids) || !ids.length || ids.length > 100 || ids.some(id => !new RegExp(`^${UUID}$`).test(id))) throw problem('Solicitud inválida.');
          const files = await rpc(env, 'grana_file_open', { p_ids: ids }, bearer);
          return json({ links: Object.fromEntries(await Promise.all(files.map(async row => [row.id, await link(env, url.origin, row.object_key)]))) });
        }
        return json({ error: 'Ruta no disponible.' }, 404);
      } catch (failure) {
        logger.error(JSON.stringify({ message: 'Grana file request failed', status: failure.status || 502 }));
        return json({ error: failure.status ? failure.message : 'No se pudo guardar o abrir el archivo. Inténtalo de nuevo.' }, failure.status || 502);
      }
    },
  };
}
export default createFilesGateway();
