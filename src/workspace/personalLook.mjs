// Grana · Los colores de Mi espacio y de cada producción de estudio. Usa las mismas cuentas que las obras de un artista (workTheme y tileTones), así el
// texto siempre se lee. Sin colores elegidos, el espacio se queda con los originales.
import { contrast, mix, tileTones, workColor, workTheme } from './artistDay.mjs';

export const validColors = list => (Array.isArray(list) ? list : []).filter(color => /^#[\da-f]{6}$/i.test(color)).slice(0, 6).map(color => color.toLowerCase());

// Los originales, para enseñarlos junto a las paletas: el fondo y los tonos de las tarjetas, en el orden de sus nombres.
const original = (...tones) => ({ ground: '#f6f5f4', ink: '#2a2726', tones: tones.map(tone => ({ tone, on: tone === '#e2ab3d' ? '#2b1d05' : '#ffffff' })) });
export const PERSONAL_PARTS = ['Cómo vas', 'Te quedaste aquí', 'Lo que viene', 'Pendientes', 'Tu día', 'Actividades'];
export const PERSONAL_ORIGINAL = original('#6b2f73', '#e2ab3d', '#2a2726', '#9b1b34', '#1f6b52', '#8a4a24');
export const STUDIO_PARTS = ['Quién tiene qué', 'Fecha de salida', 'Lo que viene', 'Dónde va cada pieza'];
export const STUDIO_ORIGINAL = original('#244586', '#1f6b52', '#e2ab3d', '#9b1b34');

// Lo que necesita la pantalla: `style` son variables para todo el espacio y `tints`, el color de cada tarjeta del inicio.
export function personalLook(list) {
  const palette = validColors(list);
  if (!palette.length) return null;
  const theme = workTheme({ palette }), { dark, ...colors } = theme, [grades, docs, upcoming, counts, classes, habits] = tileTones({ palette }, theme, 6);
  const style = { ...Object.fromEntries(Object.entries(colors).map(([key, value]) => [`--${key}`, value])),
    '--edu-ink': theme.ink, '--edu-muted': theme.mute, '--edu-line': theme.line, '--edu-blue': theme.lit, '--edu-soft': theme.soft, '--edu-panel': theme.panel, '--edu-on': theme.onlit, '--edu-tint': theme.soft, '--edu-rim': theme.rim,
    // Para lo que sigue en papel blanco: la hoja donde se escribe y las ventanas.
    '--paper-lit': workColor({ palette }) };
  return { mode: dark ? 'dark' : 'light', style, tints: { grades, docs, upcoming, counts, classes, habits } };
}

// Una producción de estudio. El inicio (`home`, `tints`) se pinta completo; en las demás pestañas (`style`) sólo cambian los
// botones y un fondo muy claro: ahí se revisa arte y los colores del trabajo deben verse como son.
export function studioLook(list) {
  const palette = validColors(list);
  if (!palette.length) return null;
  const { dark, ...colors } = workTheme({ palette }), [people, release, upcoming, board] = tileTones({ palette }, { dark, ...colors }, 4);
  let lit = workColor({ palette });
  while (contrast(lit, mix('#ffffff', lit, 0.1)) < 4.5) lit = mix(lit, '#000000', 0.05);
  return { mode: dark ? 'dark' : 'light', home: Object.fromEntries(Object.entries(colors).map(([key, value]) => [`--${key}`, value])), tints: { people, release, upcoming, board },
    style: { '--g-brand': lit, '--g-brand-hover': mix(lit, '#000000', 0.18), '--g-brand-soft': mix('#ffffff', lit, 0.1), '--wash': dark ? mix('#ffffff', colors.panel, 0.06) : colors.ground } };
}
