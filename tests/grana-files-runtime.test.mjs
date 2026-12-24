// Grana · «grana-files» en workerd con R2 local (wrangler dev --local). No toca Cloudflare ni Supabase.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import net from 'node:net';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const owner = '11111111-1111-4111-8111-111111111111', id = n => `22222222-2222-4222-8222-${String(n).padStart(12, '0')}`;
const saved = new Map(), purge = []; let claims = 0;
const backend = createServer(async (request, response) => {
  let input = ''; for await (const chunk of request) input += chunk;
  const data = JSON.parse(input), name = request.url.split('/').pop(), key = `grana/artists/${owner}/${data.p_id}`;
  const answer = (body, status = 200) => { response.writeHead(status, { 'Content-Type': 'application/json' }); response.end(JSON.stringify(body)); };
  if (data.p_gateway_key !== 'local-gateway') return answer({ message: 'Sin permiso' }, 403);
  if (name === 'grana_file_begin') return answer({ ready: saved.has(data.p_id), object_key: key });
  if (name === 'grana_file_finish') { saved.set(data.p_id, data); return answer(null); }
  if (name === 'grana_file_open') return answer(data.p_ids.filter(x => saved.has(x)).map(x => ({ id: x, object_key: `grana/artists/${owner}/${x}` })));
  if (name === 'grana_files_purge_claim') { claims++; return answer(purge.splice(0)); }
  if (name === 'grana_files_purge_done') return answer(null);
  return answer({}, 500);
});
await new Promise(done => backend.listen(0, '127.0.0.1', done));
const freePort = async () => { const socket = net.createServer(); await new Promise(done => socket.listen(0, '127.0.0.1', done)); const { port } = socket.address(); await new Promise(done => socket.close(done)); return port; };
const [port, inspector] = [await freePort(), await freePort()], folder = await fs.mkdtemp(path.join(os.tmpdir(), 'grana-files-'));
const cli = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--config', 'cloudflare/grana-files/wrangler.jsonc', '--local', '--test-scheduled', '--port', String(port), '--inspector-port', String(inspector), '--persist-to', folder,
  '--var', `SUPABASE_URL:http://127.0.0.1:${backend.address().port}`, '--var', 'GATEWAY_KEY:local-gateway', '--var', 'SUPABASE_PUBLISHABLE_KEY:local'], { env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
let output = '';
try {
  await new Promise((done, fail) => {
    const timer = setTimeout(() => fail(Error(`No arrancó: ${output.slice(-1500)}`)), 30000);
    for (const pipe of [cli.stdout, cli.stderr]) pipe.on('data', chunk => { output += chunk; if (output.includes('Ready on')) { clearTimeout(timer); done(); } });
    cli.on('exit', () => fail(Error(output.slice(-1500))));
  });
  const host = `http://127.0.0.1:${port}`, headers = { Authorization: 'Bearer local' };
  const put = (n, bytes, size = bytes.length, type = 'audio/wav') => fetch(`${host}/files/${id(n)}`, { method: 'PUT', body: bytes, headers: { ...headers, 'Content-Type': type, 'X-File-Size': String(size), 'X-File-Name': 'prueba.wav', 'X-Space-Key': 'artist:main' } });
  const big = new Uint8Array(94_000_000); for (let i = 0; i < big.length; i += 4096) big[i] = i % 251;
  let response = await put(1, big); const up = await response.json();
  assert.equal(response.status, 201, JSON.stringify(up));
  response = await fetch(up.url); assert.equal(response.status, 200);
  assert.ok(Buffer.from(await response.arrayBuffer()).equals(Buffer.from(big)), 'un audio de 94 MB vuelve idéntico');
  response = await fetch(up.url, { headers: { Range: 'bytes=0-1' } }); assert.deepEqual([response.status, response.headers.get('content-range')], [206, `bytes 0-1/${big.length}`]); await response.arrayBuffer();
  response = await fetch(up.url, { headers: { Range: 'bytes=93999000-' } }); assert.equal(response.status, 206); assert.equal((await response.arrayBuffer()).byteLength, 1000);
  for (const size of [900, 1100]) { response = await put(2, new Uint8Array(1000), size); assert.equal(response.status, 400, await response.text()); assert.equal(saved.has(id(2)), false); }
  const { links } = await (await fetch(`${host}/links`, { method: 'POST', headers, body: JSON.stringify({ ids: [id(1), id(9)] }) })).json();
  assert.deepEqual(Object.keys(links), [id(1)]);
  assert.equal((await fetch(links[id(1)].url.replace('&s=', '&s=A'))).status, 403);
  assert.equal((await fetch(`${host}/files/${id(3)}`, { method: 'PUT', body: 'x' })).status, 401);
  purge.push(`grana/artists/${owner}/${id(1)}`);
  assert.equal((await fetch(`${host}/__scheduled?cron=23+*+*+*+*`)).status, 200); assert.ok(claims >= 1);
  assert.equal((await fetch(up.url)).status, 404, 'la limpieza de cada hora lo borra de R2');
  console.log('PASS: workerd y R2 local: 94 MB idénticos, partes, tamaño falso, enlaces firmados y limpieza de cada hora.');
} finally { cli.kill('SIGTERM'); await new Promise(done => cli.exitCode === null ? cli.once('exit', done) : done()); backend.close(); await fs.rm(folder, { recursive: true, force: true }); }
