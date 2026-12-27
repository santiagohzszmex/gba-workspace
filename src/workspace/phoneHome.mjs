// El inicio en el teléfono: una lista en orden, con cada widget chico (dos por fila) o grande (toda la fila). Sólo reglas.
// Va aparte del acomodo de la computadora: mover algo en el teléfono no mueve nada allá.
// Guardado: [{ id, size: 'small' | 'large', off? }]; `off` es lo que quitaste, para que no regrese solo. null = el original.
export function normalizePhone(saved, known) {
  if (!Array.isArray(saved)) return null;
  const seen = new Set();
  const list = saved.filter(item => item && known.includes(item.id) && !seen.has(item.id) && seen.add(item.id))
    .map(({ id, size, off }) => ({ id, size: size === 'small' ? 'small' : 'large', ...(off && { off: true }) }));
  return list.length ? list : null;
}
// Lo que se ve. `start`: los del inicio original, en orden. Lo que apareció después va al final; lo que abre el original (Mentis), al principio.
export function phoneLayout(saved, available, start) {
  if (!saved) return start.filter(id => available.includes(id)).map(id => ({ id, size: 'large' }));
  const shown = saved.filter(item => !item.off && available.includes(item.id)).map(({ id, size }) => ({ id, size }));
  return start.filter(id => available.includes(id) && !saved.some(item => item.id === id))
    .reduce((list, id) => id === start[0] ? [{ id, size: 'large' }, ...list] : [...list, { id, size: 'large' }], shown);
}
// Lo que se guarda: lo que se ve, lo que quitaste y lo que hoy no tiene nada que enseñar.
export const keepPhone = (shown, saved, available) => [...shown.map(({ id, size }) => ({ id, size })),
  ...available.filter(id => !shown.some(item => item.id === id)).map(id => ({ id, size: saved?.find(item => item.id === id)?.size || 'large', off: true })),
  ...(saved || []).filter(item => !available.includes(item.id) && !shown.some(other => other.id === item.id))];
export function movePhone(list, id, to) {
  const from = list.findIndex(item => item.id === id), at = Math.min(Math.max(to, 0), list.length - 1);
  if (from < 0 || from === at) return list;
  const next = list.filter(item => item.id !== id);
  next.splice(at, 0, list[from]);
  return next;
}
export const sizePhone = (list, id, size) => list.map(item => item.id === id ? { ...item, size } : item);
// Un chico sin pareja ocupa toda la fila: no deja un hueco al lado.
export function phoneRows(list) {
  const alone = new Set();
  for (let i = 0; i < list.length; i++) if (list[i].size === 'small') { if (list[i + 1]?.size === 'small') i++; else alone.add(list[i].id); }
  return list.map(item => ({ ...item, wide: item.size === 'large' || alone.has(item.id) }));
}

// En la cuenta, los dos acomodos viajan en la misma lista: los del teléfono llevan «tel» en el nombre y los quitados «sintel».
const SHOWN = 'tel', GONE = 'sintel';
export const isPhoneItem = item => typeof item?.id === 'string' && (item.id.startsWith(SHOWN) || item.id.startsWith(GONE));
export const phoneToHome = phone => (phone || []).map(({ id, size, off }) => ({ id: `${off ? GONE : SHOWN}${id}`, size }));
export const phoneFromHome = (home, known) => normalizePhone(Array.isArray(home) ? home.filter(isPhoneItem)
  .map(({ id, size }) => id.startsWith(GONE) ? { id: id.slice(GONE.length), size, off: true } : { id: id.slice(SHOWN.length), size }) : null, known);
