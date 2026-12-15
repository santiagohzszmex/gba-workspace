// Marca de la compilación. Desde la beta cerrada de Grana (15 dic 2026) la marca por defecto es Grana.
// WORKSPACE_BRAND=workspace compila la app como antes (Workspace, acento violeta).
// Con la marca Grana:
//  · define __WORKSPACE_BRAND__ = "grana" (src/workspace/brand.mjs lo lee);
//  · cambia el acento violeta por la grana y quita el tinte violeta de los grises (la app sigue minimalista);
//  · cambia el título y el ícono de las páginas.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const unlin = c => c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;

function toOklch([r, g, b]) {
  [r, g, b] = [r, g, b].map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  let H = Math.atan2(B, A) * 180 / Math.PI;
  if (H < 0) H += 360;
  return [L, Math.hypot(A, B), H];
}

function fromOklch([L, C, H]) {
  const a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s].map(unlin);
}

const inGamut = rgb => rgb.every(v => v >= -0.0005 && v <= 1.0005);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Tonos de destino (OKLCH): grana cochinilla, gris cálido, ladrillo para avisos de peligro.
export const GRANA_HUE = 14, BRICK_HUE = 40, PAPER_HUE = 78, INK_HUE = 38;

/** Traduce un color sRGB (0–1) a la paleta de Grana conservando su luminosidad (y por tanto el contraste). */
export function granaColor(rgb) {
  const [L, C, H] = toOklch(rgb);
  if (L > 0.993 || L < 0.03) return rgb; // blanco y negro puros se quedan
  let target;
  if (C < 0.025) {
    // Grises: siguen siendo grises (la app es minimalista); sólo pierden el tinte violeta
    // y toman uno cálido casi imperceptible para no pelear con la grana.
    const t = smooth(0.35, 0.9, L);
    target = [L, Math.min(C, 0.0045), INK_HUE + (PAPER_HUE - INK_HUE) * t];
  } else if (H >= 215) {
    // Los acentos azules y violetas de Workspace → grana. Los apagados (textos, bordes) → gris cálido.
    target = C < 0.06 ? [L, Math.min(C, 0.012), 24] : [L, Math.min(0.175, C * 1.2), GRANA_HUE];
  } else if (H < 60) {
    target = [L, C, BRICK_HUE]; // avisos de peligro: ladrillo, distinto del rojo de la marca
  } else {
    return rgb; // oro y verde de éxito se quedan como están
  }
  let out = fromOklch(target);
  while (!inGamut(out) && target[1] > 0.001) { target[1] *= 0.94; out = fromOklch(target); }
  return out.map(v => Math.min(1, Math.max(0, v)));
}

const hex2 = v => Math.round(v * 255).toString(16).padStart(2, '0');

function mapHex(token) {
  let h = token.slice(1);
  if (h.length === 3 || h.length === 4) h = [...h].map(c => c + c).join('');
  if (h.length !== 6 && h.length !== 8) return token;
  const rgb = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  return '#' + granaColor(rgb).map(hex2).join('') + h.slice(6);
}

function mapRgbFn(match, fn, body) {
  const parts = body.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.slice(0, 3).some(p => !/^[\d.]+$/.test(p))) return match;
  const rgb = granaColor(parts.slice(0, 3).map(p => Number(p) / 255)).map(v => Math.round(v * 255));
  return parts.length > 3 ? `rgba(${rgb.join(',')},${parts[3]})` : `rgb(${rgb.join(',')})`;
}

export function granaValue(value) {
  return value
    .replace(/#[0-9a-fA-F]{3,8}\b/g, mapHex)
    .replace(/\b(rgba?)\(([^()]*)\)/g, mapRgbFn);
}

export function granaCss(css) {
  const root = postcss.parse(css);
  root.walkDecls(decl => { decl.value = granaValue(decl.value); });
  return root.toString();
}

export const buildBrand = () => process.env.WORKSPACE_BRAND === 'workspace' ? 'workspace' : 'grana';

export function workspaceBrand(brand = buildBrand()) {
  const grana = brand === 'grana';
  return {
    name: 'workspace-brand',
    enforce: 'pre',
    config: () => ({ define: { __WORKSPACE_BRAND__: JSON.stringify(brand) } }),
    // brandAssets.js sólo importa los íconos de Workspace; en la compilación de Grana se cambian aquí.
    // Así la compilación normal no lleva ningún archivo de Grana (Vite copia toda imagen importada).
    resolveId(source, importer) {
      if (!grana || !importer?.split('?')[0].endsWith('/src/workspace/brandAssets.js')) return null;
      const icon = /icons\/(64|128)x\1\.png$/.exec(source);
      return icon ? path.resolve(root, `src/workspace/grana/grana-icon-${icon[1]}.png`) : null;
    },
    transform(code, id) {
      if (!grana) return null;
      const file = id.split('?')[0];
      if (!file.endsWith('.css') || !file.includes('/src/') || file.includes('/src/workspace/grana/')) return null;
      // Lo de Ultramar (la orilla con su mar y su sol) conserva sus colores: es la identidad de otra app de la suite.
      if (/\/src\/workspace\/(ultramar[^/]*|nopalera)\.css$/.test(file)) return null;
      return { code: granaCss(code), map: null };
    },
    transformIndexHtml: { order: 'pre', handler(html) {
      if (!grana) return html;
      return html
        .replace(/<title>[^<]*<\/title>/, '<title>Grana</title>')
        .replace(/(name="apple-mobile-web-app-title" content=")[^"]*"/, '$1Grana"')
        .replace(/(name="theme-color" content=")[^"]*"/, '$1#fafafa"')
        // Escritorio: su página apunta al ícono de Workspace. La web usa /icon-192.png, que scripts/web-static.mjs cambia.
        .replace(/(<link rel="icon" type="image\/png" href=")[^"]*workspace-icon\.png"/, (_, start) => `${start}../src/workspace/grana/grana-icon-64.png"`);
    } }
  };
}
