// La ventana crece desde lo que tocaste (el engrane, la portada, tu avatar) y al cerrarla regresa ahí.
// Se recuerda lo último que se tocó: en Safari un botón no recibe el foco con el clic, así que no basta con el foco.
let last = null;
if (typeof document !== 'undefined') document.addEventListener('click', event => {
  const node = event.target.closest?.('button, a, [role=button], [role=menuitem]');
  if (node && !node.closest('dialog')) last = { node, box: node.getBoundingClientRect(), at: Date.now() };
}, true);

export const lastTouched = () => last && Date.now() - last.at < 1500 ? last : null;
export const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.3, .7, .2, 1)';

// Posición y tamaño de la ventana para que quede encima de `from`.
export function overlay(from, to) {
  const part = value => Math.round(value * 1000) / 1000;
  return `translate(${part(from.left - to.left)}px, ${part(from.top - to.top)}px) scale(${part(Math.max(from.width, 8) / to.width)}, ${part(Math.max(from.height, 8) / to.height)})`;
}
const frame = node => ({ left: node.offsetLeft, top: node.offsetTop, width: node.offsetWidth, height: node.offsetHeight });

export function growFrom(node, origin) {
  if (!node?.animate || !origin?.box.width || calm()) return;
  node.animate([{ transformOrigin: '0 0', transform: overlay(origin.box, frame(node)), opacity: 0 }, { opacity: 1, offset: .25 }, { transformOrigin: '0 0', transform: 'none', opacity: 1 }], { duration: 420, easing: EASE });
  node.firstElementChild?.animate([{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
}

export async function shrinkTo(node, origin) {
  if (!node?.animate || calm()) return;
  node.dataset.closing = 'true';
  const box = origin?.node.isConnected ? origin.node.getBoundingClientRect() : origin?.box;
  const options = { duration: 230, easing: 'cubic-bezier(.4, 0, .7, .4)', fill: 'forwards' };
  const end = box?.width ? overlay(box, frame(node)) : 'translateY(14px) scale(.98)';
  node.firstElementChild?.animate([{ opacity: 1 }, { opacity: 0, offset: .6 }, { opacity: 0 }], options);
  const motion = node.animate([{ transformOrigin: '0 0', transform: 'none', opacity: 1 }, { opacity: 1, offset: .7 }, { transformOrigin: '0 0', transform: end, opacity: 0 }], options);
  // Con la pestaña en segundo plano las animaciones se detienen: de todos modos se cierra.
  await Promise.race([motion.finished.catch(() => {}), new Promise(done => setTimeout(done, 320))]);
}

// Cambia de alto poco a poco. En pantallas anchas la orilla de arriba no se mueve, para que las pestañas sigan donde las tocaste.
export function resizeFrom(node, before, running) {
  running?.cancel();
  const after = node.offsetHeight;
  if (!node.animate || !before || Math.abs(before - after) < 2 || calm()) return null;
  return node.animate([{ height: `${before}px` }, { height: `${after}px` }], { duration: 300, easing: EASE });
}
