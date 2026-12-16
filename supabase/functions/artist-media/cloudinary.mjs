// Firmas de Cloudinary sin dependencias (Web Crypto). Lo usan la función del servidor (Deno) y las pruebas (Node).
// El secreto de la API nunca sale del servidor: aquí sólo se calcula la firma con él.

const encoder = new TextEncoder();
const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
const base64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sha1 = text => crypto.subtle.digest('SHA-1', encoder.encode(text));

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const SPACE_KEY = /^[a-z0-9][a-z0-9:_-]{0,63}$/;

// Firma de subida: parámetros ordenados «clave=valor» unidos con «&», más el secreto, en SHA-1.
export async function signParams(params, secret) {
  const text = Object.keys(params).filter(key => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .sort().map(key => `${key}=${params[key]}`).join('&');
  return hex(await sha1(text + secret));
}

// Enlace firmado para entregar un archivo «authenticated» (privado): s--XXXXXXXX-- con los 8 primeros caracteres.
export async function signedDeliveryUrl({ cloudName, resourceType, publicId, format = '', version = '', secret }) {
  const source = format ? `${publicId}.${format}` : publicId;
  const signature = base64url(await sha1(source + secret)).slice(0, 8);
  return `https://res.cloudinary.com/${cloudName}/${resourceType}/authenticated/s--${signature}--/${version ? `v${version}/` : ''}${source}`;
}

// Cloudinary guarda los audios como «video»; lo demás que no es imagen, como «raw».
export function resourceTypeFor(mime = '') {
  if (/^image\/(jpeg|png|webp|gif|heic|heif|avif)$/i.test(mime)) return 'image';
  if (/^(audio|video)\//i.test(mime)) return 'video';
  return 'raw';
}

export const publicIdFor = (owner, fileId) => `grana/artists/${owner}/${fileId}`;

// Lo más que Cloudinary acepta por archivo en el plan gratuito (fotos y otros 10 MB; audio y video 100 MB).
export const TYPE_LIMITS = { image: 10485760, raw: 10485760, video: 104857600 };

// ¿Cabe este archivo? Devuelve el motivo en palabras para la persona, o '' si sí cabe.
export function uploadProblem(policy, bytes, resourceType = 'video') {
  if (!policy?.grana) return 'Tu cuenta todavía no tiene acceso a Grana.';
  if (!policy.uploads_enabled) return 'Las fotos y los audios se activan pronto. Por ahora no se pueden subir.';
  if (!Number.isFinite(bytes) || bytes <= 0) return 'El archivo está vacío.';
  const limit = Math.min(Number(policy.max_file_bytes), TYPE_LIMITS[resourceType] || TYPE_LIMITS.raw);
  if (bytes > limit) return `${resourceType === 'image' ? 'La foto' : 'El archivo'} pesa más de ${Math.round(limit / 1048576)} MB.`;
  if (policy.account_bytes != null && Number(policy.used_bytes) + bytes > Number(policy.account_bytes)) return 'Ya no te queda espacio para archivos.';
  return '';
}

// Credenciales: las tres variables separadas o la que da Cloudinary en su panel, CLOUDINARY_URL=cloudinary://llave:secreto@nube.
export function cloudinaryConfig(env) {
  const parsed = { cloudName: '', apiKey: '', apiSecret: '' };
  const url = (env('CLOUDINARY_URL') || '').trim().replace(/^CLOUDINARY_URL=/, '');
  const match = /^cloudinary:\/\/([^:@\s]+):([^@\s]+)@([^/?\s]+)/.exec(url);
  if (match) Object.assign(parsed, { apiKey: decodeURIComponent(match[1]), apiSecret: decodeURIComponent(match[2]), cloudName: match[3] });
  return {
    cloudName: (env('CLOUDINARY_CLOUD_NAME') || parsed.cloudName).trim(),
    apiKey: (env('CLOUDINARY_API_KEY') || parsed.apiKey).trim(),
    apiSecret: (env('CLOUDINARY_API_SECRET') || parsed.apiSecret).trim(),
  };
}
