export const workspaceIdentityName = handle => handle.trim().replace(/^@/, '').replace(/\s+/g, ' ');

export function validateWorkspaceIdentityName(handle) {
  const name = workspaceIdentityName(handle);
  if (!/^[a-z0-9áéíóúüñ ._-]{3,64}$/i.test(name)) throw Error('Escribe un GBA ID de 3 a 64 caracteres, con letras, números, espacios, puntos, guiones o guiones bajos.');
  return name;
}

export function validateWorkspacePin(pin, confirmation) {
  if (!/^\d{4}$/.test(pin)) throw Error('Escribe un PIN de 4 dígitos.');
  if (confirmation !== undefined && pin !== confirmation) throw Error('Los dos PIN deben coincidir.');
}

// Builds the GBA ID request from the access form. A recovery card is 5 server-generated words;
// accounts created before the cards keep the phrase they chose.
export function workspaceIdentityRequest(mode, {handle, pin, confirmation = '', recovery = '', recoverySaved = false, card = null, secondKey = false}) {
  if (!['login', 'register', 'recover'].includes(mode)) throw Error('Elige cómo quieres entrar.');
  const name = validateWorkspaceIdentityName(handle);
  validateWorkspacePin(pin, mode === 'login' ? undefined : confirmation);
  const cardWords = Array.isArray(card) && card.length === 5 && card.every(word => typeof word === 'string' && /^[a-z]{2,16}$/.test(word)) ? card : null;
  const secret = mode === 'register' && cardWords ? cardWords.join(' ') : recovery.trim();
  if (mode === 'login') {
    if (!secondKey) return {action: mode, handle: name, pin, recovery: ''};
    if (!secret || secret.length > 256) throw Error('Escribe las palabras de tu tarjeta de recuperación.');
    return {action: mode, handle: name, pin, recovery: secret};
  }
  if (!secret || secret.length > 256) throw Error(mode === 'register' ? 'Escribe tu frase de recuperación.' : 'Escribe tu tarjeta o frase de recuperación.');
  if (mode === 'register' && !cardWords && secret.length < 8) throw Error('Elige una frase de recuperación de al menos 8 caracteres.');
  if (mode === 'register' && !recoverySaved) throw Error(cardWords ? 'Confirma que guardaste tu tarjeta de recuperación.' : 'Confirma que guardaste tu frase de recuperación en un lugar privado.');
  return {action: mode, handle: name, pin, recovery: secret};
}

// The approval code arrives as 6 letters; it reads easier in two groups ("KTR 4QM").
export const approvalCodeLabel = code => String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{3})(.+)$/, '$1 $2');
