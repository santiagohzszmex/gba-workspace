// Inicio como escritorio: cada widget tiene lugar (x, y) y tamaño (w, h) en una cuadrícula fina, y puede haber huecos.
// Sólo reglas, sin interfaz. Un acomodo es [{ id, x, y, w, h }]; `rules` dice qué widgets existen y su tamaño mínimo.
export const DESK = { cols: 24, row: 22, gap: 14, maxRows: 400 };

const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const whole = (value, fallback) => Number.isFinite(value) ? Math.round(value) : fallback;
const between = (value, low, high) => Math.min(Math.max(value, low), Math.max(low, high));

// Dentro de la cuadrícula y sin pasar del tamaño mínimo (o máximo) de ese widget.
export function fitWidget(item, rule = {}) {
  const w = between(whole(item.w, rule.w || 12), rule.minW || 4, DESK.cols);
  const h = between(whole(item.h, rule.h || 6), rule.minH || 2, rule.maxH || 40);
  return { id: item.id, x: between(whole(item.x, 0), 0, DESK.cols - w), y: between(whole(item.y, 0), 0, DESK.maxRows), w, h };
}

// Deja `first` donde está y baja a los que estorbe, en orden, sólo lo necesario.
function settle(first, others) {
  const placed = [first];
  for (const item of [...others].sort((a, b) => a.y - b.y || a.x - b.x)) {
    let next = item, crash;
    while ((crash = placed.filter(other => hit(next, other))).length) next = { ...next, y: Math.max(...crash.map(other => other.y + other.h)) };
    placed.push(next);
  }
  return placed;
}

// Mueve o cambia de tamaño. Si el que estorba cabe en el lugar que se desocupó, se intercambian; si no, baja.
export function placeWidget(list, id, change, rules = {}) {
  const before = list.find(item => item.id === id);
  if (!before) return list;
  const moved = fitWidget({ ...before, ...change }, rules[id]);
  if (['x', 'y', 'w', 'h'].every(key => moved[key] === before[key])) return list;
  let others = list.filter(item => item.id !== id);
  const crash = others.filter(item => hit(item, moved));
  if (crash.length === 1 && moved.w === before.w && moved.h === before.h) {
    const swap = { ...crash[0], x: before.x, y: before.y };
    const rest = others.filter(item => item.id !== swap.id);
    if (swap.x + swap.w <= DESK.cols && !hit(swap, moved) && !rest.some(item => hit(item, swap))) others = [...rest, swap];
  }
  const result = settle(moved, others);
  return list.map(item => result.find(other => other.id === item.id));
}

// El primer hueco donde cabe, de arriba abajo y de izquierda a derecha.
function firstSpot(list, size) {
  for (let y = 0; y <= DESK.maxRows; y++) for (let x = 0; x + size.w <= DESK.cols; x++) {
    const spot = { ...size, x, y };
    if (!list.some(item => hit(item, spot))) return spot;
  }
  return { ...size, x: 0, y: deskRows(list) };
}
export const addToDesk = (list, id, rules) => !rules[id] || list.some(item => item.id === id) ? list : [...list, firstSpot(list, fitWidget({ id }, rules[id]))];
export const removeFromDesk = (list, id) => list.filter(item => item.id !== id);
export const deskRows = list => list.reduce((rows, item) => Math.max(rows, item.y + item.h), 0);
export const readingOrder = list => [...list].sort((a, b) => a.y - b.y || a.x - b.x);

// Acomodo inicial a partir de una lista en orden: [{ id, w?, h? }].
export const deskFromList = (items, rules) => items.filter(item => rules[item.id])
  .reduce((list, item) => [...list, firstSpot(list, fitWidget({ ...rules[item.id], ...item }, rules[item.id]))], []);

// «Acomodar»: sube cada widget hasta quitar los huecos, sin cambiar de columna.
export function tidyDesk(list) {
  const done = [];
  for (const item of readingOrder(list)) {
    let y = item.y;
    while (y > 0 && !done.some(other => hit(other, { ...item, y: y - 1 }))) y--;
    done.push({ ...item, y });
  }
  return list.map(item => done.find(other => other.id === item.id));
}

// Ensancha cada widget hasta topar con otro o con la orilla: el acomodo inicial no deja huecos a la derecha.
const widen = list => list.reduce((all, item) => {
  let w = item.w;
  while (item.x + w < DESK.cols && !all.some(other => other.id !== item.id && hit(other, { ...item, w: w + 1 }))) w++;
  return all.map(other => other.id === item.id ? { ...item, w } : other);
}, list);

// El acomodo original se ajusta a lo que hay que enseñar: cada fila mide lo que pide su widget más alto.
export function stretchRows(list, heights, least = 7) {
  const done = {};
  let y = 0;
  for (const row of [...new Set(list.map(item => item.y))].sort((a, b) => a - b)) {
    const items = list.filter(item => item.y === row), h = Math.min(40, Math.max(least, ...items.map(item => heights[item.id] || item.h)));
    for (const item of items) done[item.id] = { ...item, y, h };
    y += h;
  }
  return list.map(item => done[item.id]);
}

// Lo que se ve: lo guardado (sólo lo que hoy tiene algo que mostrar) o, si nunca se ha personalizado, el acomodo inicial.
// Lo guardado sin lugar (apareció después) va al final, para no mover nada de lo que la persona acomodó.
export function arrangeDesk(saved, rules, available, initial) {
  if (!Array.isArray(saved)) return widen(deskFromList(initial.filter(item => available.includes(item.id)), rules));
  const known = saved.filter(item => available.includes(item?.id));
  const placed = normalizeDesk(known.filter(item => Number.isFinite(item.x) && Number.isFinite(item.y)), rules);
  return known.filter(item => rules[item.id] && !placed.some(other => other.id === item.id))
    .reduce((list, item) => list.some(other => other.id === item.id) ? list : [...list, fitWidget({ id: item.id, x: 0, y: deskRows(list) }, rules[item.id])], placed);
}
// Lo que se guarda: el acomodo nuevo, en orden de lectura, y lo que hoy no se ve (por ejemplo, «Decisiones» sin decisiones).
export const keepHidden = (next, saved, available, initial) => [...readingOrder(next),
  ...(Array.isArray(saved) ? saved : initial.map(({ id }) => ({ id }))).filter(item => item && !available.includes(item.id) && !next.some(other => other.id === item.id))];

// Lo guardado, limpio: sin widgets desconocidos ni repetidos, dentro de la cuadrícula y sin encimarse. null = sin personalizar.
export function normalizeDesk(saved, rules) {
  if (!Array.isArray(saved)) return null;
  const seen = new Set();
  const items = saved.filter(item => item && Object.hasOwn(rules, item.id) && !seen.has(item.id) && seen.add(item.id)).map(item => fitWidget(item, rules[item.id]));
  return readingOrder(items).reduce((list, item) => {
    let next = item, crash;
    while ((crash = list.filter(other => hit(next, other))).length) next = { ...next, y: Math.max(...crash.map(other => other.y + other.h)) };
    return [...list, next];
  }, []);
}

// Chico, mediano o grande según el ancho: así cada widget decide cuánto enseña.
export function deskSize(w, sizes = ['small', 'medium', 'large']) {
  const size = w <= 7 ? 'small' : w <= 15 ? 'medium' : 'large';
  return sizes.includes(size) ? size : size === 'small' ? sizes[0] : sizes.at(-1);
}
