// Sólo en la demo local: hace de cuenta de GBA entre Grana (1430) y la demo de Ultramar (1423), con las mismas funciones
// que la base (gba_piece_send, gba_pieces, gba_piece_open, gba_piece_save). Vive en memoria y no se compila nunca.
const PATH = '/__gba_demo/rpc/';
const UUID = /^[0-9a-f-]{36}$/i;
export function ultramarDevPieces() {
  const rows = new Map();
  const missing = () => Object.assign(Error('Esa pieza no está en tu cuenta.'), { status: 404, code: 'PT404' });
  const find = id => { const row = rows.get(id); if (!row) throw missing(); return row; };
  const calls = {
    gba_piece_send({ p_piece, p_data }) {
      if (!UUID.test(p_piece || '') || !p_data) throw Object.assign(Error('No pudimos preparar esta pieza.'), { status: 400, code: '22023' });
      rows.set(p_piece, { piece: p_piece, design: null, saved_at: null, ready_at: null, ...rows.get(p_piece), data: p_data });
      return null;
    },
    gba_pieces: () => [...rows.values()].map(({ data, ...row }) => row),
    gba_piece_open({ p_piece }) { const { piece, design, data } = find(p_piece); return { piece, design, data }; },
    gba_piece_save({ p_piece, p_design, p_ready }) {
      const row = find(p_piece), now = new Date().toISOString();
      if (!UUID.test(p_design || '')) throw Object.assign(Error('Ese diseño no está en tu cuenta.'), { status: 404, code: 'PT404' });
      Object.assign(row, { ready_at: p_ready ? now : row.design === p_design ? row.ready_at : null, design: p_design, saved_at: now });
      return { piece: row.piece, design: row.design, ready_at: row.ready_at };
    },
  };
  return {
    name: 'ultramar-dev-pieces', apply: 'serve',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const name = request.url?.startsWith(PATH) && request.url.slice(PATH.length);
        if (!name) return next();
        const reply = (status, body) => { response.statusCode = status; response.setHeader('Content-Type', 'application/json'); response.end(JSON.stringify(body)); };
        if (request.method !== 'POST' || !Object.hasOwn(calls, name)) return reply(404, { message: 'No existe.' });
        let text = '';
        request.on('data', chunk => { text += chunk; if (text.length > 60000) request.destroy(); });
        request.on('end', () => { try { reply(200, calls[name](JSON.parse(text || '{}'))); } catch (error) { reply(error.status || 400, { code: error.code, message: error.message }); } });
      });
    },
  };
}
