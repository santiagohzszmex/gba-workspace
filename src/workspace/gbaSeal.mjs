// El sello del GBA ID: la misma figura de GBA-Site (assets/gba-id.js). Su forma depende sólo del nombre, así que
// no se guarda en ningún lado y es igual en todas partes. Lo usan la credencial (animada) y el avatar de la cuenta.
export const POINTS = 120;
const TURN = Math.PI * 2;
export const SEAL_COLORS = ['#e9336b', '#f9df4c', '#3c88f6'];

export function seal(name) {
  const normalized = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') || 'gba';
  let hash = 2166136261;
  for (const letter of normalized) hash = Math.imul(hash ^ letter.codePointAt(0), 16777619);
  function next() {
    hash = (hash + 0x6D2B79F5) | 0;
    let value = Math.imul(hash ^ (hash >>> 15), 1 | hash);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }
  next();
  const lobes = 2 + Math.floor(next() * 6);
  const depth = (.1 + next() * .3) / Math.sqrt(lobes / 2.4);
  const spin = next() * TURN;
  const second = 1 + Math.floor(next() * 4);
  const wobble = next() * .1;
  const phase = next() * TURN;
  const outer = Array.from({ length: POINTS }, (_, i) => {
    const angle = i / POINTS * TURN;
    return 1 + depth * Math.cos(lobes * angle + spin) + wobble * Math.cos(second * angle + phase);
  });
  const top = Math.max(...outer);
  return [...outer.map(radius => radius / top), [0, .24, .4][Math.floor(next() * 3)], .1 + next() * .09, next() * TURN];
}

export function sealPaths(shape) {
  const radii = shape.slice(0, POINTS);
  const [hole, gap, angle] = shape.slice(POINTS);
  return SEAL_COLORS.map((_, index) => {
    const direction = angle + index * TURN / 3;
    const x = 100 + Math.cos(direction) * gap * 76;
    const y = 100 + Math.sin(direction) * gap * 76;
    const ring = scale => radii.map((radius, i) => {
      const at = i / POINTS * TURN;
      return `${(x + Math.cos(at) * radius * 76 * scale).toFixed(1)} ${(y + Math.sin(at) * radius * 76 * scale).toFixed(1)}`;
    }).join('L');
    return `M${ring(1)}Z${hole > .02 ? `M${ring(hole)}Z` : ''}`;
  });
}

