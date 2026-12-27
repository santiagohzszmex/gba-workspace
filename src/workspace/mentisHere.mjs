// Lo que está abierto en Grana, para que Mentis lo use sólo si la persona lo permitió. Una pantalla lo anuncia; el chat lo lee.
// Manda la obra del artista sobre Mi espacio, que puede seguir montado debajo. Lo del estudio no se anuncia: es del equipo.
const screens = { artist: undefined, personal: undefined };
const listeners = new Set();
export const mentisHere = () => (screens.artist === undefined ? screens.personal : screens.artist) || null;
// undefined: esa pantalla no se ve. null: se ve, pero no hay nada que usar.
export function setMentisHere(screen, next) { screens[screen] = next; listeners.forEach(listener => listener(mentisHere())); }
export function onMentisHere(listener) { listeners.add(listener); return () => listeners.delete(listener); }

const few = (list, tr, none, one, many) => !list.length ? [tr(none)]
  : [list.length === 1 ? tr(one) : tr(many, { n: list.length }), ...list.slice(0, 4).map(task => `· ${task.title}`)];

// Una obra: lo que Mentis vería y, en la demo, una respuesta hecha con sus pendientes de verdad.
export function artistHere(space, project, tr = value => value) {
  if (!space || !project) return null;
  const open = (space.tasks || []).filter(task => task.projectId === project.id && !task.done);
  return { name: project.title, from: tr('Obra de Grana'), ask: tr('¿Qué le falta a esta obra?'), match: /falta|pendiente|sigue|esta obra/,
    answer: () => few(open, tr, 'Nada pendiente. Todo lo que anotaste ya está hecho.', 'Le falta una cosa:', 'Le faltan {n} cosas. Empieza por la primera:') };
}

// Mi espacio: primero lo atrasado y lo de hoy; si no hay, lo que sigue.
export function personalHere(tasks, today, tr = value => value) {
  const open = (tasks || []).filter(task => !task.done_at).sort((a, b) => (a.day ?? Infinity) - (b.day ?? Infinity));
  const now = open.filter(task => task.day != null && task.day <= today), next = open.find(task => task.day > today);
  return { name: tr('Mi espacio'), from: tr('Tus tareas'), ask: '¿Qué hago hoy?', match: /que hago|para hoy|mi dia|pendiente/,
    answer: () => now.length || !next ? few(now, tr, 'Hoy no tienes nada pendiente.', 'Hoy te toca una cosa:', 'Tienes {n} cosas. Empieza por la primera:')
      : [tr('Hoy no tienes nada pendiente.'), tr('Lo siguiente es «{title}».', { title: next.title })] };
}
