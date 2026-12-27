import { useEffect, useLayoutEffect, useRef } from 'react';
import { calm, growFrom, lastTouched, overlay } from './modalMotion.mjs';

// Grana · Cómo se mueve la app. Un solo estilo para todos los espacios: corto, con el mismo freno al final y siempre por
// algo (de dónde salió esto, a dónde se fue). Los tiempos son los de motion.css. Nada de aquí retrasa guardar ni escribir,
// y con «reducir movimiento» todo cambia al momento.
export const PACE = { quick: 140, soft: 240, move: 300 };
export const EASE = 'cubic-bezier(.2, .8, .2, 1)', LEAVE = 'cubic-bezier(.4, 0, .8, .5)';
// Antes de pintar; en el servidor de pruebas no hay pantalla.
export const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const still = node => !node?.animate || calm();

// Una palomita, una marca del día: responde a tu toque.
export function pop(node) {
  if (!still(node)) node.animate([{ scale: .84 }, { scale: 1.1, offset: .55 }, { scale: 1 }], { duration: 260, easing: 'ease-out' });
}

// Entrada de una sección (o de una frase) cuando cambia `key`. No se repite al guardar ni al actualizar los datos.
// `deep` mueve lo de adentro, pieza por pieza; si no, el nodo completo.
export function useArrival(ref, key, { deep = false } = {}) {
  const seen = useRef();
  useBeforePaint(() => {
    const node = ref.current;
    if (!node || seen.current === key) return;
    seen.current = key;
    if (still(node)) return;
    const parts = deep ? [...node.children].filter(part => part.tagName !== 'DIALOG' && getComputedStyle(part).position !== 'fixed') : [node];
    // Una hoja fija adentro se saldría de su lugar si lo de afuera se desplaza: ahí sólo aparece.
    for (const part of parts) part.animate(part.querySelector('.gw-ps-detail') ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: PACE.soft, easing: EASE });
  });
}

// --- Listas: lo que cambia de lugar se desliza, lo nuevo aparece y lo que se va se desvanece ---

// Cuánto se mueve cada fila. Un grupo que se mueve ya lleva a sus filas: a ellas sólo les toca la diferencia.
// spots: { id: { x, y, group } }
export function flowMoves(before, after) {
  const shift = id => before[id] && after[id] ? { x: before[id].x - after[id].x, y: before[id].y - after[id].y } : { x: 0, y: 0 };
  const moved = [], fresh = [], gone = Object.keys(before).filter(id => !after[id]);
  for (const [id, spot] of Object.entries(after)) {
    if (!before[id]) { if (!spot.group || before[spot.group]) fresh.push(id); continue; }
    const own = shift(id), carried = spot.group ? shift(spot.group) : { x: 0, y: 0 }, x = own.x - carried.x, y = own.y - carried.y;
    if (Math.abs(x) > 1 || Math.abs(y) > 1) moved.push({ id, x, y });
  }
  return { moved, fresh, gone };
}
const MANY = 150;
function measure(box) {
  const nodes = [...box.querySelectorAll('[data-flow]')];
  if (nodes.length > MANY) return null;
  const spots = {}, found = {};
  for (const node of nodes) {
    let x = 0, y = 0;
    for (let at = node; at && at !== box; at = at.offsetParent) { x += at.offsetLeft; y += at.offsetTop; if (!box.contains(at.offsetParent)) break; }
    const id = node.dataset.flow;
    spots[id] = { x, y, wide: node.offsetWidth, group: node.parentElement.closest('[data-flow]')?.dataset.flow };
    found[id] = node;
  }
  return { spots, nodes: found, width: box.offsetWidth };
}
// Pon data-flow="id" en cada fila. `scope`: al cambiar (otro filtro, otra sección) la lista es otra y no se desliza.
export function useFlow(ref, scope = '') {
  const last = useRef(null);
  useBeforePaint(() => {
    const box = ref.current;
    if (!box || still(box)) { last.current = null; return; }
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    const now = measure(box), before = last.current;
    last.current = now && { ...now, scope };
    if (!now || !before || before.scope !== scope || before.width !== now.width) return;
    const { moved, fresh, gone } = flowMoves(before.spots, now.spots);
    // Primero se va lo que se fue y luego se cierra el hueco. Sumar el desplazamiento deja cambiar de rumbo a la mitad sin brincos.
    for (const { id, x, y } of moved) now.nodes[id].animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'translate(0, 0)' }], { duration: PACE.move, delay: gone.length ? 90 : 0, fill: 'backwards', easing: EASE, composite: 'add' });
    for (const id of fresh) now.nodes[id].animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: PACE.soft, easing: EASE });
    for (const id of gone) {
      const { x, y, wide, group } = before.spots[id], node = before.nodes[id];
      if (group && !now.spots[group]) continue;
      const ghost = copyOf(node);
      Object.assign(ghost.style, { position: 'absolute', left: `${x}px`, top: `${y}px`, width: `${wide}px`, margin: 0, listStyle: 'none', pointerEvents: 'none' });
      box.append(ghost);
      vanish(ghost, [{ opacity: 1 }, { opacity: 0 }], 110);
    }
  });
}

// --- Paneles y ventanas ---

// Una copia para despedir algo que React ya quitó: no se puede tocar ni la lee un lector de pantalla.
function copyOf(node) {
  const ghost = node.cloneNode(true), from = node.querySelectorAll('input, textarea, select'), to = ghost.querySelectorAll('input, textarea, select');
  from.forEach((field, index) => { to[index].value = field.type === 'file' ? '' : field.value; to[index].removeAttribute('name'); });
  for (const part of [ghost, ...ghost.querySelectorAll('[id], [data-flow], [autofocus]')]) { part.removeAttribute('id'); part.removeAttribute('data-flow'); part.removeAttribute('autofocus'); }
  ghost.inert = true; ghost.setAttribute('aria-hidden', 'true'); ghost.dataset.ghost = '';
  return ghost;
}
function vanish(node, frames, duration) {
  const drop = () => node.remove();
  node.animate(frames, { duration, easing: LEAVE, fill: 'forwards' }).finished.then(drop, drop);
  // Con la pestaña en segundo plano las animaciones se detienen: la copia se quita de todos modos.
  setTimeout(drop, duration + 120);
}
// Pegada a la orilla de abajo y de lado a lado: es una hoja del teléfono.
const isSheet = box => box.width >= window.innerWidth - 1 && box.bottom >= window.innerHeight - 1;

export function enter(node, origin) {
  if (still(node)) return;
  const modal = node.tagName === 'DIALOG';
  if (isSheet(node.getBoundingClientRect())) node.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: PACE.move, easing: EASE });
  else if (modal && origin?.box.width) growFrom(node, origin);
  else node.animate([{ transform: modal ? 'translateY(12px) scale(.98)' : 'translateX(18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: PACE.soft, easing: EASE });
}
// Llámala en la limpieza de un useBeforePaint: el panel se va sin que su dueño tenga que esperar para cerrarlo.
export function leave(node, origin) {
  if (still(node) || !node.isConnected) return;
  const box = node.getBoundingClientRect(), look = getComputedStyle(node), home = node.parentElement;
  if (!box.width || !box.height) return;
  const veil = node.tagName === 'DIALOG' && node.matches(':modal') && getComputedStyle(node, '::backdrop').backgroundColor;
  const ghost = copyOf(node), kept = Object.fromEntries(['display', 'padding', 'borderRadius', 'boxShadow', 'border', 'background', 'color', 'boxSizing', 'gap'].map(name => [name, look[name]]));
  const scrolled = node.scrollTop, back = origin?.node.isConnected ? origin.node.getBoundingClientRect() : origin?.box;
  const sheet = isSheet(box), away = sheet ? 'translateY(100%)' : veil && back?.width ? overlay(back, box) : veil ? 'translateY(12px) scale(.98)' : 'translateX(18px)';
  queueMicrotask(() => {
    // Si sigue en la página, no se fue (React lo monta dos veces al desarrollar).
    if (node.isConnected || !home.isConnected) return;
    ghost.removeAttribute('open');
    Object.assign(ghost.style, kept, { position: 'fixed', inset: 'auto', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, maxHeight: 'none', maxWidth: 'none', margin: 0, overflow: 'hidden', zIndex: 90, pointerEvents: 'none', transformOrigin: '0 0' });
    if (veil) {
      const shade = document.createElement('div');
      Object.assign(shade.style, { position: 'fixed', inset: 0, background: veil, zIndex: 89, pointerEvents: 'none' });
      shade.dataset.ghost = ''; shade.setAttribute('aria-hidden', 'true');
      home.append(shade); vanish(shade, [{ opacity: 1 }, { opacity: 0 }], 200);
    }
    home.append(ghost); ghost.scrollTop = scrolled;
    // La hoja baja entera; lo demás se desvanece hasta el final, para que no se encimen los textos.
    vanish(ghost, [{ transform: 'none', opacity: 1 }, ...(sheet ? [] : [{ opacity: 1, offset: .5 }]), { transform: away, opacity: sheet ? 1 : 0 }], 200);
  });
}
// Un panel o una ventana que entra al aparecer y se despide al quitarse. Si es una ventana, también la abre.
export function usePanel(ref) {
  useBeforePaint(() => {
    const node = ref.current, origin = lastTouched();
    if (!node) return undefined;
    if (node.tagName === 'DIALOG' && !node.open) node.showModal?.();
    enter(node, origin);
    return () => leave(node, origin);
  }, []);
}
