// Grana · Fotos y audios del espacio de artista en Cloudinary (privados).
// sign:    revisa acceso, interruptor y límites, y devuelve una firma para subir UN archivo directo a Cloudinary.
// confirm: pregunta a Cloudinary qué se subió de verdad (tamaño, formato), lo registra y devuelve su enlace firmado.
// Secretos (los pone Santiago en Supabase; nunca en el código): CLOUDINARY_URL tal como la da Cloudinary, o
// CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET por separado. SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los da Supabase a la función.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { SPACE_KEY, UUID, cloudinaryConfig, publicIdFor, resourceTypeFor, signParams, signedDeliveryUrl, uploadProblem } from './cloudinary.mjs';

const ORIGINS = new Set(['https://workspace.gba.software', 'tauri://localhost', 'http://tauri.localhost', 'https://tauri.localhost',
  'http://localhost:1420', 'http://localhost:1430']);
// Se leen en cada solicitud: así un secreto nuevo o cambiado en Supabase cuenta sin volver a desplegar.
let { cloudName, apiKey, apiSecret } = cloudinaryConfig((name: string) => Deno.env.get(name));
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

function reply(origin: string, status: number, body: unknown) {
  // 204 (respuesta a la consulta previa del navegador) va sin cuerpo.
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: {
    'content-type': 'application/json', 'cache-control': 'no-store', vary: 'Origin',
    ...(ORIGINS.has(origin) ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' } : {}),
  } });
}
const fail = (origin: string, status: number, message: string) => reply(origin, status, { error: message });

async function cloudinaryResource(resourceType: string, publicId: string) {
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/resources/${resourceType}/authenticated/${publicId}`,
    { headers: { authorization: `Basic ${btoa(`${apiKey}:${apiSecret}`)}` } });
  if (response.status === 404) return null;
  if (!response.ok) throw Error(`Cloudinary respondió ${response.status}`);
  return await response.json();
}
async function destroy(resourceType: string, publicId: string) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await signParams({ public_id: publicId, timestamp, type: 'authenticated', invalidate: 'true' }, apiSecret);
  const form = new FormData();
  for (const [key, value] of Object.entries({ public_id: publicId, timestamp, type: 'authenticated', invalidate: 'true', api_key: apiKey, signature })) form.set(key, value);
  await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`, { method: 'POST', body: form }).catch(() => null);
}

Deno.serve(async request => {
  const origin = request.headers.get('origin') || '';
  if (request.method === 'OPTIONS') return reply(origin, ORIGINS.has(origin) ? 204 : 403, null);
  if (request.method !== 'POST') return fail(origin, 405, 'Método no permitido');
  if (!ORIGINS.has(origin)) return fail(origin, 403, 'Origen no permitido');
  ({ cloudName, apiKey, apiSecret } = cloudinaryConfig((name: string) => Deno.env.get(name)));
  if (!cloudName || !apiKey || !apiSecret) return fail(origin, 503, 'Las fotos y los audios se activan pronto. Por ahora no se pueden subir.');

  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: null };
  const owner = auth?.user?.id;
  if (!owner) return fail(origin, 401, 'Inicia sesión otra vez.');

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return fail(origin, 400, 'Solicitud inválida'); }
  const fileId = String(body.fileId || ''), spaceKey = String(body.spaceKey || '');
  if (!UUID.test(fileId) || !SPACE_KEY.test(spaceKey)) return fail(origin, 400, 'Solicitud inválida');
  const publicId = publicIdFor(owner, fileId);
  const { data: policy, error: policyError } = await admin.rpc('workspace_artist_media_policy', { p_owner: owner });
  if (policyError) return fail(origin, 500, 'No pudimos revisar tu espacio. Intenta de nuevo.');

  if (body.action === 'sign') {
    const bytes = Number(body.bytes), mime = String(body.mime || '').slice(0, 100);
    const resourceType = resourceTypeFor(mime);
    const problem = uploadProblem(policy, bytes, resourceType);
    if (problem) return fail(origin, 409, problem);
    const timestamp = String(Math.floor(Date.now() / 1000));
    const fields = { public_id: publicId, timestamp, type: 'authenticated', overwrite: 'false' };
    const signature = await signParams(fields, apiSecret);
    return reply(origin, 200, { url: `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`, resourceType,
      fields: { ...fields, api_key: apiKey, signature } });
  }

  if (body.action === 'confirm') {
    const resourceType = String(body.resourceType || '');
    if (!['image', 'video', 'raw'].includes(resourceType)) return fail(origin, 400, 'Solicitud inválida');
    const resource = await cloudinaryResource(resourceType, publicId);
    if (!resource) return fail(origin, 404, 'El archivo no llegó. Intenta subirlo otra vez.');
    const bytes = Number(resource.bytes);
    // Lo que de verdad se subió tiene que caber; si no, se borra de Cloudinary y no se registra.
    const problem = uploadProblem(policy, bytes, resourceType);
    if (problem) { await destroy(resourceType, publicId); return fail(origin, 409, problem); }
    const format = String(resource.format || '').slice(0, 16);
    const url = typeof resource.secure_url === 'string' && resource.secure_url.includes('/s--') ? resource.secure_url
      : await signedDeliveryUrl({ cloudName, resourceType, publicId, format: resourceType === 'raw' ? '' : format, version: resource.version, secret: apiSecret });
    const { error } = await admin.rpc('workspace_artist_file_register', { p_id: fileId, p_owner: owner, p_key: spaceKey, p_public_id: publicId,
      p_resource_type: resourceType, p_format: format, p_bytes: bytes, p_name: String(body.name || '').slice(0, 200), p_mime: String(body.mime || '').slice(0, 100), p_url: url });
    if (error) return fail(origin, 500, 'No pudimos guardar el archivo. Intenta de nuevo.');
    return reply(origin, 200, { id: fileId, url, bytes });
  }

  return fail(origin, 400, 'Solicitud inválida');
});
