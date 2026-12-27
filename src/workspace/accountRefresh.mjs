// Cuándo se pregunta al servidor del GBA ID por la seguridad de la cuenta. Cada pregunta gasta una función de Vercel,
// así que no hay un reloj permanente:
// - al entrar, una vez;
// - al volver a la ventana, si ya pasaron 5 minutos desde la última;
// - al abrir la campana o el menú de tu cuenta, enseguida (sin repetir en 10 segundos);
// - con «Tu cuenta» abierta, cada 15 segundos durante 10 minutos, lo que dura una solicitud: ahí se aprueba un aparato nuevo.
// Con la pestaña oculta no se pregunta nada.
export const RETURN_MS = 5 * 60000, OPEN_MS = 10000, WATCH_MS = 15000, WATCH_LIMIT_MS = 10 * 60000;

export function createAccountRefresh(load, { now = Date.now, visible = () => document.visibilityState === 'visible',
  every = (run, ms) => { const timer = setInterval(run, ms); return () => clearInterval(timer); } } = {}) {
  let last = -Infinity, running = null, active = true, watchers = 0, stop = null;
  // Una pregunta a la vez: si ya hay una en camino, se espera esa.
  function ask(force = false) {
    if (!active || (!force && !visible())) return Promise.resolve();
    if (running) return running;
    last = now();
    running = Promise.resolve().then(load).catch(() => {}).finally(() => { running = null; });
    return running;
  }
  const older = ms => now() - last >= ms;
  return {
    enter: () => ask(true),
    back() { if (older(RETURN_MS)) void ask(); },
    open() { if (older(OPEN_MS)) void ask(); },
    watch() {
      watchers += 1; this.open();
      const since = now();
      stop ||= every(() => { if (now() - since > WATCH_LIMIT_MS) { stop?.(); stop = null; } else void ask(); }, WATCH_MS);
      let done = false;
      return () => { if (done) return; done = true; watchers -= 1; if (!watchers) { stop?.(); stop = null; } };
    },
    dispose() { active = false; stop?.(); stop = null; },
  };
}

// Aparato nuevo que espera la aprobación: cada 3 segundos el primer minuto, después cada 10; con la ventana oculta, nada.
export function approvalDue({ started, last, now, visible }) {
  return visible && now - last >= (now - started < 60000 ? 3000 : 10000);
}
