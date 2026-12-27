// Seguridad del GBA ID dentro de la app: avisos de aparatos nuevos y acciones de la cuenta con la sesión abierta.
// El servidor vive en VISTA (`gba_id_account`); aquí se prueba el cliente y los avisos.
import assert from 'node:assert/strict';
import { ACCOUNT_ACTIONS, requestAccount } from '../src/auth/identityRequest.mjs';
import { approvalDue, createAccountRefresh, OPEN_MS, RETURN_MS, WATCH_LIMIT_MS, WATCH_MS } from '../src/workspace/accountRefresh.mjs';
import { accountDevices, demoOverview, deviceKind, NEW_DEVICE_DAYS, readSeen, rememberSeen, securityNotices } from '../src/workspace/accountSecurity.mjs';

let checks = 0;
const check = (fn) => { fn(); checks++; };
const checkAsync = async (fn) => { await fn(); checks++; };

const now = Date.parse('2026-12-14T18:00:00.000Z');
const ago = (minutes) => new Date(now - minutes * 60000).toISOString();
const overview = {
  this_device_trusted: true,
  devices: [
    { device: 'aa', label: 'Mac · Chrome', created_at: ago(60 * 24 * 90), last_seen_at: ago(0), current: true },
    { device: 'bb', label: 'iPhone · Safari', created_at: ago(120), last_seen_at: ago(30), current: false },
    { device: 'cc', label: 'Windows · Edge', created_at: ago(60 * 24 * (NEW_DEVICE_DAYS + 1)), last_seen_at: ago(60 * 24 * 20), current: false },
  ],
  approvals: [
    { id: 'ap-1', label: 'Android · Chrome', created_at: ago(2), expires_at: ago(-8) },
    { id: 'ap-old', label: 'Linux', created_at: ago(30), expires_at: ago(20) },
  ],
};

// Avisos: la solicitud pendiente va primero; el aparato que entró hace poco pregunta «¿Fuiste tú?»; este aparato,
// los aparatos viejos y las solicitudes vencidas no avisan.
check(() => {
  const notices = securityNotices(overview, { now });
  assert.deepEqual(notices.map((item) => [item.kind, item.label]), [['approval', 'Android · Chrome'], ['device', 'iPhone · Safari']]);
  assert.equal(notices[0].urgent, true);
  assert.equal(notices[0].target, 'ap-1');
  assert.equal(notices[1].target, 'bb');
});
check(() => assert.deepEqual(securityNotices(overview, { now, seen: ['device:bb'] }).map((item) => item.kind), ['approval'], '«Fui yo» ya no vuelve a preguntar'));
check(() => assert.deepEqual(securityNotices(null), []));
check(() => assert.deepEqual(securityNotices({ devices: [{ label: 'sin id' }], approvals: [{}] }, { now }), [], 'datos incompletos no avisan'));

// Lista de aparatos: este primero y luego por uso reciente; los recientes van marcados.
check(() => {
  const list = accountDevices(overview, now);
  assert.deepEqual(list.map((item) => [item.device, Boolean(item.fresh)]), [['aa', false], ['bb', true], ['cc', false]]);
});
check(() => assert.deepEqual(['iPhone · Safari', 'Android · Chrome', 'iPad · Safari', 'Mac · Chrome', ''].map(deviceKind), ['phone', 'phone', 'tablet', 'computer', 'computer']));

// Lo que ya se confirmó se recuerda en este aparato, sin repetir y sin romper si no hay almacenamiento.
check(() => {
  const memory = new Map();
  const storage = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) };
  rememberSeen('device:bb', storage); rememberSeen('device:bb', storage); rememberSeen('device:dd', storage);
  assert.deepEqual(readSeen(storage), ['device:bb', 'device:dd']);
  memory.set('gba-id-security-seen', '{roto');
  assert.deepEqual(readSeen(storage), []);
  assert.deepEqual(readSeen({ getItem() { throw Error('bloqueado'); } }), []);
});

// La demo trae lo mismo que el servidor: una solicitud y un aparato reciente.
check(() => assert.deepEqual(securityNotices(demoOverview(now), { now }).map((item) => item.kind), ['approval', 'device']));

// Llamadas a la cuenta: llevan la sesión en el encabezado, nunca en el cuerpo, y el aparato fijo.
const storage = { getItem: () => 'f'.repeat(32), setItem() {} };
const sent = [];
const server = (answer) => async (url, request) => { sent.push({ url, headers: request.headers, body: JSON.parse(request.body) }); const [status, data] = answer(sent.at(-1).body); return { status, json: async () => data }; };
const token = 't'.repeat(40);
const options = (fetchRequest) => ({ storage, fetchRequest, accessToken: token });

await checkAsync(async () => {
  const data = await requestAccount('/api/gba-id', 'account_overview', {}, options(server(() => [200, overview])));
  assert.equal(data.devices.length, 3);
  assert.equal(sent.at(-1).headers.Authorization, `Bearer ${token}`);
  assert.deepEqual(Object.keys(sent.at(-1).body).sort(), ['action', 'device']);
  assert.equal(sent.at(-1).body.device, 'f'.repeat(32));
});
await checkAsync(async () => {
  await requestAccount('/api/gba-id', 'approve', { code: 'XEF 7WQ' }, options(server(() => [200, { ok: true }])));
  assert.deepEqual([sent.at(-1).body.action, sent.at(-1).body.code], ['approve', 'XEF 7WQ']);
  await requestAccount('/api/gba-id', 'revoke_device', { target: 'bb' }, options(server(() => [200, { ok: true }])));
  assert.deepEqual([sent.at(-1).body.action, sent.at(-1).body.target], ['revoke_device', 'bb']);
});
await checkAsync(async () => {
  await assert.rejects(requestAccount('/api/gba-id', 'approve', { code: 'AAA BBB' }, options(server(() => [400, { error: 'El código no coincide o ya venció.' }]))), /no coincide/);
  await assert.rejects(requestAccount('/api/gba-id', 'deny', { target: 'x' }, options(server(() => [400, { error: 'Esto sólo se puede hacer desde un aparato de confianza.' }]))), /aparato de confianza/);
  await assert.rejects(requestAccount('/api/gba-id', 'new_card', {}, options(server(() => [429, { error: 'Espera un momento.', retry_after: 60 }]))), (error) => error.retryAfter === 60);
});
await checkAsync(async () => {
  const before = sent.length;
  await assert.rejects(requestAccount('/api/gba-id', 'account_overview', {}, { storage, fetchRequest: server(() => [200, {}]) }), (error) => error.status === 401);
  await assert.rejects(requestAccount('/api/gba-id', 'delete_account', {}, options(server(() => [200, {}]))), /desconocida/);
  assert.equal(sent.length, before, 'sin sesión o con una acción desconocida no se manda nada');
  assert.deepEqual(ACCOUNT_ACTIONS, ['account_overview', 'approve', 'deny', 'revoke_device', 'new_card', 'set_language']);
});
await checkAsync(async () => {
  await assert.rejects(requestAccount('/api/gba-id', 'account_overview', {}, options(server(() => [503, { error: 'Servicio no disponible' }]))), (error) => error.unavailable === true);
  await assert.rejects(requestAccount('/api/gba-id', 'account_overview', {}, options(async () => ({ status: 404, json: async () => { throw Error('html'); } }))), (error) => error.unavailable === true, 'un servidor viejo sin estas acciones no rompe la app');
});

// Cuándo se pregunta: sin reloj permanente y nada con la pestaña oculta.
await checkAsync(async () => {
  let clock = 0, shown = true, asked = 0; const timers = new Set();
  const settle = () => new Promise((resolve) => setTimeout(resolve));
  const schedule = createAccountRefresh(async () => { asked += 1; }, { now: () => clock, visible: () => shown, every: (run, ms) => { const timer = { run, ms }; timers.add(timer); return () => timers.delete(timer); } });
  const step = async (ms) => { for (const end = clock + ms; clock < end;) { clock += WATCH_MS; for (const timer of [...timers]) timer.run(); await settle(); } };
  await schedule.enter(); assert.equal(asked, 1, 'al entrar, una vez');
  assert.equal(timers.size, 0); await step(60 * 60000); assert.equal(asked, 1, 'una hora abierta sin tocar nada no vuelve a preguntar');
  schedule.back(); await settle(); assert.equal(asked, 2, 'al volver a la ventana');
  clock += RETURN_MS - 1; schedule.back(); await settle(); assert.equal(asked, 2, 'no más de una vez cada 5 minutos');
  clock += 1; shown = false; schedule.back(); schedule.open(); await settle(); assert.equal(asked, 2, 'con la pestaña oculta, nada');
  shown = true; schedule.open(); schedule.open(); await settle(); assert.equal(asked, 3, 'la campana pregunta enseguida, una sola vez');
  clock += OPEN_MS; schedule.open(); await settle(); assert.equal(asked, 4);
  const stop = schedule.watch(); assert.equal(timers.size, 1, '«Tu cuenta» abierta sí mira seguido'); const before = asked;
  await step(60000); assert.equal(asked - before, 4, 'cada 15 segundos llega una solicitud nueva');
  shown = false; await step(60000); assert.equal(asked - before, 4); shown = true;
  await step(WATCH_LIMIT_MS); assert.equal(timers.size, 0, 'si se queda abierta, deja de mirar a los 10 minutos');
  stop(); stop(); const again = schedule.watch(); assert.equal(timers.size, 1); again(); assert.equal(timers.size, 0, 'al cerrarla deja de mirar');
  schedule.watch(); await settle(); schedule.dispose(); assert.equal(timers.size, 0); const last = asked; clock += RETURN_MS; schedule.back(); await settle(); assert.equal(asked, last, 'al salir ya no pregunta');
  const failing = createAccountRefresh(async () => { throw Error('sin red'); }, { now: () => clock, visible: () => true }); await failing.enter();
});

// El aparato nuevo que espera: 10 minutos a la vista son unas 74 preguntas en vez de 200, y ninguna con la ventana oculta.
check(() => {
  const wait = (visible) => { let last = 0, asked = 0; for (let now = 1000; now <= 10 * 60000; now += 1000) if (approvalDue({ started: 0, last, now, visible })) { last = now; asked += 1; } return asked; };
  assert.ok(wait(true) >= 70 && wait(true) <= 75, String(wait(true))); assert.equal(wait(false), 0);
  assert.equal(approvalDue({ started: 0, last: 20000, now: 300000, visible: true }), true, 'al volver a la ventana pregunta enseguida');
});

console.log(`PASS: ${checks} comprobaciones de seguridad de la cuenta (avisos de aparatos y acciones del GBA ID).`);
