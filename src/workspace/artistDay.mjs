// Inicio de una obra: sus colores, qué falta para el estreno y quién espera respuesta. Sin DOM: lo usan la pantalla y las pruebas.
import { calendarDate, calendarDay } from './calendarModel.mjs';
import { accentColor, looseIdeas, projectIdeas } from './artistModel.mjs';
import { taskPerson } from './artistTeam.mjs';

// ── Colores de la obra ──
// La paleta tiñe todo el inicio. Se parte de los colores elegidos y se ajustan hasta que el texto se lea bien.
const rgb = hex => { const full = hex.length === 4 ? `#${[...hex.slice(1)].map(c => c + c).join('')}` : hex; return [1, 3, 5].map(i => parseInt(full.slice(i, i + 2), 16)); };
const hex = parts => `#${parts.map(part => Math.round(Math.max(0, Math.min(255, part))).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a, b, share) => { const one = rgb(a), two = rgb(b); return hex(one.map((part, i) => part * (1 - share) + two[i] * share)); };
export const light = color => { const [r, g, b] = rgb(color).map(part => { const v = part / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const one = light(a), two = light(b); return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05); };
const chroma = color => { const parts = rgb(color); return Math.max(...parts) - Math.min(...parts); };
// Acerca un color a blanco o a negro, poco a poco, hasta que se lea sobre todos los fondos.
function readable(color, grounds, toward, least) {
  let next = color;
  for (let step = 1; step <= 20 && grounds.some(ground => contrast(next, ground) < least); step++) next = mix(color, toward, step / 20);
  return next;
}
// Enciende un color sin lavarlo (sube su brillo y conserva el tono); si no alcanza, lo acerca a blanco.
function glow(color, grounds, least) {
  const parts = rgb(color), top = 250 / Math.max(1, ...parts);
  return readable(top > 1 ? hex(parts.map(part => part * top)) : color, grounds, '#ffffff', least);
}
export function workTheme({ palette = [], accent } = {}) {
  const colors = palette.filter(color => /^#([\da-f]{3}|[\da-f]{6})$/i.test(color)), base = colors.length ? colors : [accentColor(accent)];
  const byLight = [...base].sort((a, b) => light(a) - light(b)), pale = byLight.findLast(color => light(color) > 0.6);
  const deep = byLight.filter(color => light(color) < 0.09).sort((a, b) => chroma(b) - chroma(a))[0];
  if (colors.length > 1 && !pale && deep) {
    const panel = light(deep) > 0.05 ? mix(deep, '#000000', 0.35) : deep, ground = mix(panel, '#000000', 0.29), grounds = [panel, ground, mix(panel, '#ffffff', 0.12)];
    const lit = byLight.at(-1) === deep || chroma(byLight.at(-1)) < 24 ? '#ece7e2' : glow(byLight.at(-1), grounds, 4.8);
    return { dark: true, ground, panel, lit, onlit: contrast(lit, '#ffffff') > 4.5 ? '#ffffff' : mix(ground, '#000000', 0.25), ink: mix('#fdf6ef', panel, 0.03), mute: readable(mix(panel, '#ffffff', 0.55), grounds, '#ffffff', 5),
      line: mix(panel, '#ffffff', 0.17), soft: mix(panel, '#ffffff', 0.12), edge: mix(panel, '#ffffff', 0.13), rim: mix(panel, '#ffffff', 0.36) };
  }
  // El que sigue vivo cuando ya se lee sobre blanco: un amarillo oscurecido se vuelve café; un magenta o un azul, no.
  const alive = color => { const dark = readable(color, ['#ffffff'], '#000000', 4.8); return chroma(dark) - rgb(color).reduce((sum, part, i) => sum + Math.abs(part - rgb(dark)[i]), 0) / 4; };
  const strong = byLight.filter(color => color !== pale).sort((a, b) => alive(b) - alive(a))[0] || byLight[0];
  const ground = !pale ? mix('#ffffff', strong, 0.09) : chroma(pale) > 60 ? mix(pale, '#ffffff', 0.82) : pale;
  const lit = readable(strong, ['#ffffff', ground, mix(ground, strong, 0.08)], '#000000', 4.8), soft = mix(ground, lit, 0.05), grounds = ['#ffffff', ground, soft];
  return { dark: false, ground, panel: '#ffffff', lit, onlit: '#ffffff', ink: readable(mix(strong, '#000000', 0.5), grounds, '#000000', 11), mute: readable(mix(strong, '#8a8a8a', 0.5), grounds, '#000000', 5),
    line: mix(ground, lit, 0.15), soft, edge: mix(ground, lit, 0.13), rim: mix(ground, lit, 0.38) };
}

// Los dos colores de una portada sin foto. Si el primero es casi blanco se perdería en el fondo claro: empieza por el siguiente.
export function coverColors({ palette = [], accent } = {}) {
  const colors = palette.length ? palette : [accentColor(accent)], from = colors.length > 2 && light(colors[0]) > 0.6 ? 1 : 0;
  return { top: colors[from], bottom: colors[from + 1] || colors[from], on: contrast(colors[from + 1] || colors[from], '#ffffff') >= 3 ? '#fff' : '#1d1a19' };
}

// El color con que se reconoce la obra en puntos, botones y ventanas claras: el más vivo de su paleta.
export function workColor(project) {
  const colors = (project?.palette || []).filter(color => /^#([\da-f]{3}|[\da-f]{6})$/i.test(color)).sort((a, b) => chroma(b) - chroma(a));
  return colors.length ? readable(colors[0], ['#ffffff'], '#000000', 4.5) : accentColor(project?.accent);
}

// Los colores que más se notan en una imagen (pixeles RGBA): cuentan los que ocupan más y los más vivos, sin repetir parecidos.
export function mainColors(pixels, count = 5) {
  const boxes = new Map();
  for (let at = 0; at + 3 < pixels.length; at += 4) {
    if (pixels[at + 3] < 128) continue;
    const parts = [pixels[at], pixels[at + 1], pixels[at + 2]], key = parts.map(part => part >> 5).join(), box = boxes.get(key) || { n: 0, sum: [0, 0, 0] };
    box.n++; parts.forEach((part, i) => { box.sum[i] += part; }); boxes.set(key, box);
  }
  const total = [...boxes.values()].reduce((sum, box) => sum + box.n, 0);
  const found = [...boxes.values()].filter(box => box.n >= total * 0.01).map(box => { const color = hex(box.sum.map(part => part / box.n)); return { color, score: box.n * (1 + chroma(color) / 48) }; }).sort((a, b) => b.score - a.score);
  const picked = [];
  for (const { color } of found) if (picked.length < count && picked.every(other => rgb(other).reduce((sum, part, i) => sum + Math.abs(part - rgb(color)[i]), 0) > 90)) picked.push(color);
  return picked;
}

// Un color de la obra para cada tarjeta chica o mediana, en el orden de su paleta. `on` es el texto que mejor se lee encima.
export function tileTones(project, theme = workTheme(project), count = 6) {
  const own = (project?.palette || []).filter(color => /^#([\da-f]{3}|[\da-f]{6})$/i.test(color)), far = (a, b, least = 60) => rgb(a).reduce((sum, part, i) => sum + Math.abs(part - rgb(b)[i]), 0) > least;
  const tones = [], base = own.length ? own : [theme.lit];
  // Primero sus colores tal cual; si faltan, tonos claros y oscuros de esos mismos, los más vivos antes que los grises.
  const more = [['#ffffff', 0.55], ['#000000', 0.4], ['#ffffff', 0.28], ['#ffffff', 0.78], ['#000000', 0.62], ['#ffffff', 0.42]].flatMap(([toward, amount]) => base.map(color => mix(color, toward, amount)))
    .sort((a, b) => (chroma(a) < 60) - (chroma(b) < 60));
  for (const color of [...base, ...more, theme.lit]) {
    if (tones.length < count && contrast(color, theme.ground) >= 1.2 && far(color, theme.ground) && tones.every(tone => far(tone, color, base.includes(color) ? 24 : 60))) tones.push(color);
  }
  while (tones.length < count) tones.push(tones[tones.length % 2] || theme.lit);
  // En los tonos medios ni el blanco ni el negro alcanzan: el color se oscurece un poco hasta que el blanco se lea.
  return tones.map(tone => contrast(tone, '#1d1a19') >= 4.5 && contrast(tone, '#1d1a19') > contrast(tone, '#ffffff') ? { tone, on: '#1d1a19' } : { tone: readable(tone, ['#ffffff'], '#000000', 4.5), on: '#ffffff' });
}

// Lo primero que lee quien colabora: qué le toca y para cuándo. `work` es su parte de la obra (ver sharedWork).
export function guestOpening({ work, today }) {
  const mine = work.tasks.filter(task => task.personId === work.me.id), open = nextTasks(mine), next = open[0] || null, day = next ? dueDay(next) : null;
  const days = work.project.releaseOn ? calendarDay(work.project.releaseOn) - today : null;
  return { next, day, days, more: Math.max(0, open.length - 1), kind: next ? day == null ? 'someday' : day < today ? 'late' : day === today ? 'today' : 'later' : mine.length ? 'done' : 'free' };
}

// ── Camino al estreno ──
const dueDay = task => task.due ? calendarDay(task.due) : null;
const weekday = day => (calendarDate(day).getUTCDay() + 6) % 7; // 0 = lunes
const monthKey = day => calendarDate(day).getUTCMonth() + calendarDate(day).getUTCFullYear() * 12;
const EMPTY = 14; // Un hueco de dos semanas o más se avisa.

// Un punto por día, en columnas de lunes a domingo. Si faltan más de 18 semanas, un punto por semana y una columna por mes.
export function releaseRoad({ project, tasks, today }) {
  const release = project.releaseOn ? calendarDay(project.releaseOn) : null;
  if (release == null || release <= today) return null;
  const marks = [...tasks.filter(task => !task.done && dueDay(task) != null && dueDay(task) >= today && dueDay(task) <= release).map(task => ({ day: dueDay(task), id: task.id, title: task.title, note: (task.notes || '').split('\n')[0], task })),
    { day: release, id: 'release', goal: true }].sort((a, b) => a.day - b.day || Number(Boolean(a.goal)) - Number(Boolean(b.goal)));
  const byWeek = release - today > 126, columns = [];
  const start = today - weekday(today), step = byWeek ? 7 : 1;
  let month = null;
  for (let week = start; week <= release; week += 7) {
    const first = Math.max(week, today), key = monthKey(byWeek ? first : Math.min(week + 6, release)), fresh = key !== month;
    if (!byWeek || fresh) columns.push({ day: byWeek ? first : Math.min(week + 6, release), label: fresh, cells: [] });
    month = key;
    for (let day = week; day < week + 7; day += step) {
      const here = marks.filter(mark => mark.day >= day && mark.day < day + step);
      columns.at(-1).cells.push({ day, gone: !byWeek && (day < today || day > release), marks: here, goal: here.some(mark => mark.goal) });
    }
  }
  const stops = [today, ...marks.map(mark => mark.day)];
  let gap = null;
  stops.forEach((day, i) => { const next = stops[i + 1]; if (next != null && next - day - 1 >= EMPTY && (!gap || next - day > gap.to - gap.from + 2)) gap = { from: day + 1, to: next - 1, last: next === release }; });
  if (gap) { // El mes que más días tiene dentro del hueco.
    const count = new Map();
    for (let day = gap.from; day <= gap.to; day++) count.set(monthKey(day), [...(count.get(monthKey(day)) || []), day]);
    gap.month = [...count.values()].sort((a, b) => b.length - a.length)[0][0];
  }
  return { days: release - today, release, byWeek, columns, marks, gap };
}

// ── Cómo suena hoy ──
const NAME = /\.[a-z\d]{2,5}$/i;
export const versionTitle = version => (version?.file?.name || '').replace(NAME, '');
export function currentVersion(space, project, isAudio) {
  const list = space.versions.filter(item => item.projectId === project.id && (item.sample || isAudio(item.file))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const chosen = list.find(item => item.id === project.currentVersionId);
  return list.length ? { version: chosen || list[0], chosen: Boolean(chosen) } : null;
}
// Quién espera tu respuesta: el último comentario de otra persona, si después no has dicho nada.
export function waitingReply(comments) { const last = (comments || []).at(-1); return last?.by ? last : null; }
// Los dos comentarios que se enseñan: el que espera respuesta y el anterior de alguien más.
export function talkOf(comments) {
  const waiting = waitingReply(comments), others = (comments || []).filter(item => item.by && item !== waiting);
  return [others.at(-1), waiting || others.at(-2)].filter(Boolean).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
export const momentAt = (moments, at) => at == null ? null : [...(moments || [])].filter(item => item.at <= at).sort((a, b) => b.at - a.at)[0] || null;
// Partes de la canción para escribirlas debajo de la onda: nombre y qué tanto ocupan (0 a 1).
export function songParts(moments, duration) {
  const list = [...(moments || [])].filter(item => item.at < duration).sort((a, b) => a.at - b.at);
  if (!duration || !list.length) return [];
  return [...(list[0].at > 0 ? [{ id: 'start', label: '', at: 0 }] : []), ...list].map((item, i, all) => ({ id: item.id, label: item.label, part: ((all[i + 1]?.at ?? duration) - item.at) / duration }));
}

// ── La frase de arriba ──
export function nextTasks(tasks) {
  return tasks.filter(task => !task.done).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || Number(Boolean(b.important)) - Number(Boolean(a.important)));
}
export function workOpening({ space, project, today }) {
  // Lo que sigue es lo tuyo; si no te toca nada, se dice quién tiene lo próximo.
  const tasks = space.tasks.filter(task => task.projectId === project.id), open = nextTasks(tasks), next = open.find(task => !taskPerson(space, task)) || null, day = next ? dueDay(next) : null;
  const when = day == null ? 'someday' : day < today ? 'late' : day === today ? 'today' : 'later';
  const days = project.releaseOn ? calendarDay(project.releaseOn) - today : null;
  const people = space.collaborators.some(person => person.projectId === project.id);
  const missing = [!project.concept?.trim() && 'concept', days == null && 'date', !people && 'people'].filter(Boolean);
  const kind = days == null ? missing.includes('concept') ? 'fresh' : 'shaping' : days > 1 ? 'countdown' : days === 1 ? 'tomorrow' : days === 0 ? 'today' : 'out';
  const theirs = !next && open[0] ? { task: open[0], person: taskPerson(space, open[0]) } : null;
  return { kind, days, next, theirs, day, when, missing, done: tasks.length > 0 && tasks.every(task => task.done) };
}

export function homeIdeas(space, projectId) {
  const mine = projectIdeas(space, projectId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), words = item => item.kind === 'text' && item.text?.trim();
  const quote = mine.find(words) || null;
  return { count: mine.length, quote, rest: mine.filter(item => item !== quote), loose: mine.length ? null : [...looseIdeas(space)].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).sort((a, b) => Number(Boolean(words(b))) - Number(Boolean(words(a))))[0] || null };
}
