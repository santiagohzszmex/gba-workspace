// Workspace · Espacio personal: reglas de la interfaz (fechas, orden, búsqueda y resumen del día).
import { areaByTopic } from './subjectTopics.mjs';
import { arrangeDesk, deskFromList, deskSize, keepHidden, welcomeNew } from './deskLayout.mjs';
import { calendarDate, calendarDay } from './calendarModel.mjs';

export const PERSONAL_SECTIONS = { home: 'Inicio', tasks: 'Tareas', subjects: 'Áreas', documents: 'Documentos', calendar: 'Calendario' };
export const PRIORITY_RANK = { low: 0, normal: 1, high: 2, urgent: 3 };

export const dayFromDate = value => (value ? calendarDay(String(value).slice(0, 10)) : null);
export const dateFromDay = day => (day == null ? null : calendarDate(day).toISOString().slice(0, 10));

// Las tareas abiertas primero; dentro, por fecha (sin fecha al final) y por prioridad.
export function compareTasks(a, b) {
  return Number(Boolean(a.done_at)) - Number(Boolean(b.done_at))
    || (a.day ?? Infinity) - (b.day ?? Infinity)
    || (PRIORITY_RANK[b.priority] ?? 1) - (PRIORITY_RANK[a.priority] ?? 1)
    || String(a.title).localeCompare(String(b.title), 'es');
}

export const withDay = task => ({ ...task, day: dayFromDate(task.due_on) });

// Grupos de la lista de tareas, en palabras de todos los días.
export function taskGroup(task, today) {
  if (task.done_at) return 'done';
  if (task.day == null) return 'someday';
  if (task.day < today) return 'late';
  if (task.day === today) return 'today';
  if (task.day === today + 1) return 'tomorrow';
  if (task.day <= today + 7) return 'week';
  return 'later';
}
export const TASK_GROUPS = { late: 'Vencidas', today: 'Hoy', tomorrow: 'Mañana', week: 'Próximos 7 días', later: 'Más adelante', someday: 'Sin fecha', done: 'Listas' };

export function groupTasks(tasks, today) {
  const groups = Object.fromEntries(Object.keys(TASK_GROUPS).map(key => [key, []]));
  for (const task of [...tasks].sort(compareTasks)) groups[taskGroup(task, today)].push(task);
  if (groups.done.length) groups.done.sort((a, b) => String(b.done_at).localeCompare(String(a.done_at)));
  return Object.entries(groups).filter(([, rows]) => rows.length).map(([key, rows]) => ({ key, label: TASK_GROUPS[key], rows }));
}

// Resumen para Inicio: lo de hoy (o vencido), lo que viene y los documentos recientes.
export function personalSummary(tasks, documents, today) {
  const open = tasks.filter(task => !task.done_at).sort(compareTasks);
  return {
    focus: open.filter(task => task.day != null && task.day <= today),
    upcoming: open.filter(task => task.day != null && task.day > today).slice(0, 5),
    someday: open.filter(task => task.day == null).length,
    recent: [...documents].sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))).slice(0, 4),
    openCount: open.length
  };
}

// Búsqueda sin acentos ni mayúsculas en títulos, materias y notas.
export const normalize = text => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export function searchPersonal(query, tasks, documents) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return { tasks: [], documents: [] };
  const match = (...fields) => { const text = normalize(fields.join(' ')); return words.every(word => text.includes(word)); };
  return {
    tasks: tasks.filter(task => match(task.title, task.subject, task.notes)).sort(compareTasks).slice(0, 8),
    documents: documents.filter(doc => match(doc.title, doc.subject)).slice(0, 8)
  };
}

// Materias o proyectos que la persona ya escribió, para sugerirlos y filtrar.
export function subjectsOf(tasks, documents) {
  const seen = new Map();
  for (const item of [...tasks, ...documents]) {
    const subject = String(item.subject || '').trim();
    if (subject && !seen.has(normalize(subject))) seen.set(normalize(subject), subject);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'es'));
}

// ── Materias y horario ──
// Colores de las materias (datos, no tema: se quedan iguales en cualquier marca).
export const SUBJECT_COLORS = {
  carmin: { label: 'Carmín', ink: '#9b1b34', soft: '#f8e8ea' },
  anil: { label: 'Añil', ink: '#244586', soft: '#e8effb' },
  oro: { label: 'Oro', ink: '#8a6210', soft: '#f8efd9' },
  jade: { label: 'Jade', ink: '#1f6b52', soft: '#e3f2ec' },
  ciruela: { label: 'Ciruela', ink: '#6b2f73', soft: '#f1e6f3' },
  tierra: { label: 'Tierra', ink: '#8a4a24', soft: '#f6e9df' },
  pizarra: { label: 'Pizarra', ink: '#3f4a5a', soft: '#eaedf1' },
  rosa: { label: 'Rosa', ink: '#b03a6c', soft: '#fbe8f0' }
};
export const COLOR_ORDER = Object.keys(SUBJECT_COLORS);
// Áreas: hoy sobre todo materias, pero también trabajo o proyectos, deportes o actividades y lo personal.
// Sólo las materias llevan calificaciones; todas menos «personal» pueden tener horario.
export const AREA_KINDS = {
  materia: { label: 'Materia', plural: 'Materias', grades: true, schedule: true, place: 'Salón', person: 'Docente', example: 'Ej. Biología' },
  trabajo: { label: 'Trabajo o proyecto', plural: 'Trabajo y proyectos', grades: false, schedule: true, place: 'Lugar', person: '', example: 'Ej. Cafetería o Logo para Ana' },
  actividad: { label: 'Deporte o actividad', plural: 'Deportes y actividades', grades: false, schedule: true, place: 'Lugar', person: 'Entrenador o maestro', example: 'Ej. Futbol o Inglés' },
  personal: { label: 'Personal', plural: 'Personal', grades: false, schedule: false, place: '', person: '', example: 'Ej. Casa o Trámites' }
};
export const KIND_ORDER = Object.keys(AREA_KINDS);
export const kindOf = area => AREA_KINDS[area?.kind] ? area.kind : 'materia';
export const hasGrades = area => AREA_KINDS[kindOf(area)].grades;
// Agrupa las áreas por tipo, en el orden de AREA_KINDS, sin grupos vacíos.
export const areasByKind = subjects => KIND_ORDER.map(kind => ({ kind, ...AREA_KINDS[kind], rows: (subjects || []).filter(area => kindOf(area) === kind) })).filter(group => group.rows.length);
export const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const WEEKDAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export const COMMON_SUBJECTS = ['Matemáticas', 'Español', 'Historia', 'Biología', 'Química', 'Física', 'Inglés', 'Geografía', 'Formación Cívica', 'Arte', 'Computación', 'Educación Física'];

// Día de la semana de un día del calendario: lunes = 1 … domingo = 7.
export const weekday = day => ((calendarDate(day).getUTCDay() + 6) % 7) + 1;
export const minutes = time => { const [h, m] = String(time).split(':').map(Number); return h * 60 + m; };
// En un reloj de 12 horas, escribir «12» o «1» con «a.m.» puesto da la madrugada, y «9:30» con «p.m.» puesto, la noche. Estas reglas
// sólo corrigen lo que casi nadie quiso decir; una hora dudosa (7 de la mañana o de la noche) se queda como se escribió.
const later = time => `${String(Number(time.slice(0, 2)) + 12).padStart(2, '0')}${time.slice(2)}`;
const earlier = time => `${String(Number(time.slice(0, 2)) - 12).padStart(2, '0')}${time.slice(2)}`;
const hoursOf = (start, end) => (minutes(end) - minutes(start)) / 60;
// Antes de `dawn` nadie entra a clase: es de la tarde.
export const startHour = (time, dawn = '06:00') => time && time < dawn ? later(time) : time;
// `most`: lo más que puede durar, en horas. Si termina antes de empezar, prueba en la tarde; si dura demasiado, prueba en la mañana.
export function endHour(start, time, most = 14) {
  if (!start || !time) return time;
  if (time <= start) return time < '12:00' && later(time) > start && hoursOf(start, later(time)) <= most ? later(time) : time;
  return hoursOf(start, time) > most && time >= '12:00' && earlier(time) > start ? earlier(time) : time;
}
// Al terminar de escribir una de las dos horas. Un horario larguísimo que empieza de madrugada también era al mediodía.
export function tidyHours(value, field, dawn) {
  if (field === 'end') return { ...value, end: endHour(value.start, value.end) };
  const start = startHour(value.start, dawn), long = start && value.end && start < '04:00' && hoursOf(start, value.end) > 12 && later(start) < value.end;
  return { ...value, start: long ? later(start) : start };
}
export const validSlot = slot => Number.isInteger(slot?.day) && slot.day >= 1 && slot.day <= 7
  && /^([01]\d|2[0-3]):[0-5]\d$/.test(slot.start || '') && /^([01]\d|2[0-3]):[0-5]\d$/.test(slot.end || '') && slot.start < slot.end;
export const subjectByName = (subjects, name) => (subjects || []).find(item => normalize(item.name) === normalize(name));
export const colorOf = (subjects, name) => SUBJECT_COLORS[subjectByName(subjects, name)?.color] || null;
export const nextColor = subjects => COLOR_ORDER[(subjects || []).length % COLOR_ORDER.length];

// «Lun y Mié · 8:00–9:30»: agrupa los días que comparten horario.
export function scheduleText(schedule = []) {
  const byTime = new Map();
  for (const slot of [...schedule].sort((a, b) => a.day - b.day || minutes(a.start) - minutes(b.start))) {
    const key = `${slot.start}–${slot.end}`;
    byTime.set(key, [...(byTime.get(key) || []), WEEKDAYS_SHORT[slot.day - 1]]);
  }
  const list = days => days.length > 1 ? `${days.slice(0, -1).join(', ')} y ${days.at(-1)}` : days[0];
  return [...byTime].map(([time, days]) => `${list(days)} · ${time.replace(/^0/, '').replace(/–0/, '–')}`).join(' / ');
}

// `off`: los días en los que esa área está de vacaciones (ver freeDays.mjs).
export const resting = (subject, day) => Boolean(subject?.off) && subject.off.some(item => item.from <= day && day <= item.to);
// Clases de un día, en orden de hora.
export function classesOn(subjects, day) {
  const wd = weekday(day);
  return (subjects || []).flatMap(subject => resting(subject, day) ? [] : (subject.schedule || []).filter(slot => slot.day === wd).map(slot => ({ subject, start: slot.start, end: slot.end })))
    .sort((a, b) => minutes(a.start) - minutes(b.start) || a.subject.name.localeCompare(b.subject.name, 'es'));
}

// La siguiente clase de una materia después de hoy (para «próxima clase»).
// `days` lo trae la escuela entera: sus días, aunque algunos ya tengan cada clase puesta.
export function nextClassDay(subject, today) {
  const days = new Set(subject?.days || (subject?.schedule || []).map(slot => slot.day));
  if (!days.size) return null;
  for (let offset = 1; offset <= (subject.off ? 200 : 7); offset++) if (days.has(weekday(today + offset)) && !resting(subject, today + offset)) return today + offset;
  return null;
}

// Minutos del día en Ciudad de México (para saber en qué clase estás).
export function mexicoMinutes(now = new Date()) {
  return minutes(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now));
}

// La clase en la que estás (desde 5 minutos antes) o de la que acabas de salir (hasta 20 minutos después).
// Si se enciman, gana la que empezó más tarde: es la más reciente.
export function currentClass(subjects, day, at, { before = 5, after = 20 } = {}) {
  const found = classesOn(subjects, day).filter(item => at >= minutes(item.start) - before && at <= minutes(item.end) + after);
  return found.length ? found[found.length - 1].subject : null;
}

// Pendientes, vencidas y promedio de una materia (en su escala, de 10 o de 100).
export function subjectStats(subject, tasks, today) {
  const mine = (tasks || []).filter(task => normalize(task.subject) === normalize(subject.name));
  const open = mine.filter(task => !task.done_at);
  const graded = mine.filter(task => task.grade != null && task.grade !== '');
  const average = graded.length ? Math.round(graded.reduce((sum, task) => sum + Number(task.grade), 0) / graded.length * 10) / 10 : null;
  return { open: open.length, late: open.filter(task => task.day != null && task.day < today).length, graded: graded.length, average,
    next: [...open].sort(compareTasks)[0] || null };
}
export const gradeText = (grade, scale = 10) => grade == null || grade === '' ? '' : `${Number(grade).toLocaleString('es-MX', { maximumFractionDigits: 2 })}/${scale}`;

// ── Registro rápido ──
// Se escribe como se habla: «Ejercicios pág. 52 #mate viernes !».
//   fecha al final: hoy, mañana, pasado mañana, el viernes, el 15, 15 de diciembre, 15/12, en 3 días,
//   la próxima semana, próxima clase (con el horario de la materia);
//   #materia en cualquier lugar (basta el principio del nombre); ! importante, !! urgente.
const DAYS = { lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6, domingo: 7 };
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const NUMBERS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
const LEAD = String.raw`(?:\s+|^)(?:para\s+)?(?:el\s+|este\s+|el\s+pr[oó]ximo\s+|pr[oó]ximo\s+|la\s+)?`;

function dayOfMonth(today, d, m) {
  const base = calendarDate(today), year = base.getUTCFullYear();
  for (const y of [year, year + 1]) for (let month = m ?? base.getUTCMonth(); month < (m == null ? base.getUTCMonth() + 13 : m + 1); month++) {
    const date = new Date(Date.UTC(y, month, d));
    if (date.getUTCDate() !== d) continue;
    const day = calendarDay(date.toISOString().slice(0, 10));
    if (day >= today) return day;
  }
  return null;
}

function trailingDate(text, today, subject) {
  const plain = text.normalize('NFD').replace(/[̀-ͯ]/g, '');
  const tries = [
    [new RegExp(`${LEAD}(?:proxima|siguiente)\\s+clase$`, 'i'), () => subject ? nextClassDay(subject, today) ?? 'no-class' : 'no-class'],
    [/(?:\s+|^)(?:para\s+)?pasado\s+manana$/i, () => today + 2],
    [/(?:\s+|^)(?:para\s+)?manana$/i, () => today + 1],
    [/(?:\s+|^)(?:para\s+)?hoy$/i, () => today],
    [/(?:\s+|^)(?:para\s+)?(?:la\s+)?(?:proxima|siguiente)\s+semana$/i, () => { for (let o = 1; o <= 7; o++) if (weekday(today + o) === 1) return today + o; return null; }],
    [/(?:\s+|^)(?:para\s+)?en\s+(\d{1,3}|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(dias?|semanas?)$/i, m => { const n = NUMBERS[m[1].toLowerCase()] ?? Number(m[1]); return today + n * (/^semana/i.test(m[2]) ? 7 : 1); }],
    [new RegExp(`${LEAD}(lunes|martes|miercoles|jueves|viernes|sabado|domingo)$`, 'i'), m => { const target = DAYS[m[1].toLowerCase()]; for (let o = 1; o <= 7; o++) if (weekday(today + o) === target) return today + o; return null; }, /\b(?:de|del|los)\s+\S+$/i],
    [/(?:\s+|^)(?:para\s+)?(?:el\s+)?(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)$/i, m => dayOfMonth(today, Number(m[1]), MONTHS.indexOf(m[2].toLowerCase()))],
    [/(?:\s+|^)(?:para\s+)?(?:el\s+)?(\d{1,2})\/(\d{1,2})$/, m => Number(m[2]) >= 1 && Number(m[2]) <= 12 ? dayOfMonth(today, Number(m[1]), Number(m[2]) - 1) : null],
    [/(?:\s+|^)(?:para\s+)?el\s+(\d{1,2})$/i, m => Number(m[1]) >= 1 && Number(m[1]) <= 31 ? dayOfMonth(today, Number(m[1]), null) : null]
  ];
  for (const [pattern, value, unless] of tries) {
    const match = plain.match(pattern);
    if (!match || (unless && unless.test(plain.slice(0, match.index + match[0].length)) && /\b(?:de|del|los)\s+(lunes|martes|miercoles|jueves|viernes|sabado|domingo)$/i.test(plain))) continue;
    const day = value(match);
    if (day == null) continue;
    const title = text.slice(0, match.index).trim();
    if (!title) return null; // una palabra sola es el título, no una fecha vacía
    return { title: cleanTitle(stripLabel(title)) || title, day, nextClass: pattern.source.includes('clase') };
  }
  return null;
}

// Un aviso pegado (de Teams, la plataforma de la escuela o WhatsApp) trae la fecha en medio:
// «Entrega: Ensayo final · Fecha límite: 15 de diciembre, 23:59». Sólo se aceptan fechas inequívocas.
const LABEL = /(?:^|\s)(?:(?:fecha\s+(?:limite|de\s+entrega|de\s+cierre)|se\s+entrega|entregar|entrega|vence|cierra|para\s+el|para|antes\s+del?|el)\s*:?\s*)+$/i;
// «Cuestionario 2 - entrega» → «Cuestionario 2»: sólo si la etiqueta va después de un separador.
const TRAILING_LABEL = /\s*[·•|,;:–—-]\s*(?:fecha\s+(?:limite|de\s+entrega|de\s+cierre)|se\s+entrega|entrega|vence|cierra)\s*:?\s*$/i;
const stripLabel = title => { const m = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(TRAILING_LABEL); return m ? title.slice(0, m.index) : title; };
const TIME = /^\s*,?\s*(?:a\s+las\s+|hasta\s+las\s+)?\d{1,2}(?::\d{2})?\s*(?:h(?:rs?)?|a\.?\s*m\.?|p\.?\s*m\.?)?(?=\W|$)/i;
function exactDay(year, month, d) {
  const date = new Date(Date.UTC(year, month, d));
  return date.getUTCMonth() === month && date.getUTCDate() === d ? calendarDay(date.toISOString().slice(0, 10)) : null;
}
function anywhereDate(text, today) {
  const plain = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const tries = [
    [/(?:(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo),?\s+)?(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?:,?\s+(?:de|del)\s+(\d{4}))?/i,
      m => m[3] ? exactDay(Number(m[3]), MONTHS.indexOf(m[2].toLowerCase()), Number(m[1])) : dayOfMonth(today, Number(m[1]), MONTHS.indexOf(m[2].toLowerCase()))],
    [/(\d{4})-(\d{2})-(\d{2})/, m => exactDay(Number(m[1]), Number(m[2]) - 1, Number(m[3]))],
    [/(\d{1,2})\/(\d{1,2})\/(\d{2}(?:\d{2})?)(?!\d)/, m => exactDay(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), Number(m[2]) - 1, Number(m[1]))],
    [/(\d{1,2})\/(\d{1,2})(?![\d/])/, (m, before) => LABEL.test(before) && Number(m[2]) <= 12 ? dayOfMonth(today, Number(m[1]), Number(m[2]) - 1) : null]
  ];
  for (const [pattern, value] of tries) {
    const match = plain.match(pattern);
    if (!match) continue;
    const before = plain.slice(0, match.index);
    const day = value(match, before);
    if (day == null) continue;
    const label = before.match(LABEL);
    const start = label ? label.index : match.index;
    let end = match.index + match[0].length;
    const time = plain.slice(end).match(TIME);
    if (time) end += time[0].length;
    const title = cleanTitle(`${text.slice(0, start)} ${text.slice(end)}`);
    if (!title) return null;
    return { title, day };
  }
  return null;
}
// Quita separadores sueltos y etiquetas que sólo estorban («Tarea:», «Entrega:»).
function cleanTitle(text) {
  return text.replace(/\s+/g, ' ')
    .replace(/^(?:\s*(?:tarea|actividad|asignaci[oó]n|entrega|pendiente)\s*:\s*)+/i, '')
    .replace(/(?:\s*[·•|,;:.–—-]\s*)+$/u, '').replace(/^(?:\s*[·•|,;:–—-]\s*)+/u, '')
    .replace(/\s*[·•|]\s*(?:[·•|]\s*)+/gu, ' · ').trim();
}

// Fechas en inglés y portugués al final del registro rápido.
const EN_DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const PT_DAYS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
function internationalDate(title, today) {
  const normalized = normalize(title);
  const en = normalized.match(/\s+(?:on\s+|by\s+)?(today|tonight|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/);
  const pt = normalized.match(/\s+(?:(?:para|ate|na|no)\s+)?(depois de amanha|hoje|amanha|domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?$/);
  const match = en || pt;
  if (!match) return null;
  const word = match[1];
  const dayOfWeek = (en ? EN_DAYS : PT_DAYS).indexOf(word);
  const daysAhead = dayOfWeek >= 0 ? ((dayOfWeek - weekday(today) + 7) % 7 || 7)
    : word === 'depois de amanha' ? 2 : ['tomorrow', 'amanha'].includes(word) ? 1 : 0;
  return { title: title.slice(0, match.index).trim(), day: today + daysAhead };
}

export function artistTaskLine(text, today) {
  const title = text.trim();
  const date = internationalDate(title, today) || trailingDate(title, today) || anywhereDate(title, today);
  if (!Number.isInteger(date?.day)) return { title, due: '' };
  return { title: date.title, due: dateFromDay(date.day) };
}

// fallbackSubject: la materia que ya se sabe (el filtro o la clase de ahora) para «próxima clase» sin «#».
export function quickTask(text, today, subjects = [], { fallbackSubject = '' } = {}) {
  let words = String(text || '').normalize('NFC').trim().replace(/\s+/g, ' ');
  const result = {};
  // #materia
  words = words.replace(/(^|\s)#([\p{L}\p{N}_.-]+)/gu, (all, space, tag) => {
    if (result.subject) return all;
    const key = normalize(tag).replace(/[_.-]/g, ' ');
    const found = (subjects || []).find(s => normalize(s.name) === key) || (subjects || []).find(s => normalize(s.name).startsWith(key)) || (subjects || []).find(s => normalize(s.name).replace(/\s+/g, '').startsWith(key.replace(/\s+/g, '')));
    const related = found ? null : areaByTopic(key, subjects); // «#mate» también es «Pensamiento Matemático»
    const common = COMMON_SUBJECTS.find(name => normalize(name) === key) || (key.length >= 3 && COMMON_SUBJECTS.find(name => normalize(name).startsWith(key)));
    result.subject = found ? found.name : related ? related.name : common || tag.charAt(0).toUpperCase() + tag.slice(1).replace(/[_]/g, ' ');
    return space;
  }).replace(/\s+/g, ' ').trim();
  // ! importante, !! urgente
  words = words.replace(/(^|\s)(!{1,3})(?=\s|$)/g, (all, space, marks) => { result.priority = marks.length > 1 ? 'urgent' : 'high'; return space; }).replace(/\s+/g, ' ').trim();
  const date = trailingDate(words, today, subjectByName(subjects, result.subject || fallbackSubject)) || anywhereDate(words, today) || internationalDate(words, today);
  const out = { title: date ? date.title : words, day: date && date.day !== 'no-class' ? date.day : null };
  if (date?.day === 'no-class') out.needsSchedule = true;
  if (date?.nextClass && date.day !== 'no-class') out.nextClass = true;
  if (result.subject) out.subject = result.subject;
  if (result.priority) out.priority = result.priority;
  return out;
}

// Abrir para anotar: el acceso directo «Nueva tarea» (?nueva-tarea=1) y «Compartir» en Android
// (?tarea-titulo=…&tarea-texto=…&tarea-enlace=…).
export const LAUNCH_KEYS = ['nueva-tarea', 'tarea-titulo', 'tarea-texto', 'tarea-enlace'];
export function readLaunch(search = '') {
  const query = new URLSearchParams(search);
  const [title, body, link] = ['tarea-titulo', 'tarea-texto', 'tarea-enlace'].map(key => (query.get(key) || '').replace(/\s+/g, ' ').trim());
  // Muchas apps mandan su propio nombre como título («Teams»): sólo se usa si dice algo que el texto no dice.
  const useTitle = title && (!body || (title.split(' ').length > 1 && !body.toLowerCase().includes(title.toLowerCase())));
  const text = [useTitle ? title : '', body, body.includes(link) ? '' : link].filter(Boolean).join(' · ').slice(0, 200);
  return query.get('nueva-tarea') === '1' || text ? { text } : null;
}

// ── Inicio con widgets ──
// «Tu día» y «Lo que viene» arriba; «Cómo vas» y el documento donde te quedaste, abajo. Anotar vive en el botón de
// arriba. En computadora se mueven y se estiran; en el celular quedan fijos. Se guarda en la cuenta.
export const HOME_WIDGETS = {
  classes: { label: 'Tu día', text: 'Lo que tienes con horario y tu tiempo libre.', sizes: ['small', 'medium', 'large'], needs: 'areas', desk: { w: 24, h: 8, minW: 5, minH: 3 } },
  upcoming: { label: 'Lo que viene', text: 'Tus pendientes de los próximos siete días.', sizes: ['small', 'medium', 'large'], desk: { w: 24, h: 8, minW: 5, minH: 5 } },
  habits: { label: 'Actividades', text: 'Lo que haces cada semana. Márcalo con un toque.', sizes: ['small', 'medium', 'large'], needs: 'habits', desk: { w: 12, h: 9, minW: 5, minH: 5 } },
  grades: { label: 'Cómo vas', text: 'Tu promedio y la materia que más te necesita.', sizes: ['small', 'medium', 'large'], needs: 'grades', desk: { w: 12, h: 9, minW: 5, minH: 5 } },
  docs: { label: 'Te quedaste aquí', text: 'Lo último que escribiste, para seguir.', sizes: ['small', 'medium', 'large'], desk: { w: 12, h: 9, minW: 5, minH: 5 } },
  counts: { label: 'Pendientes', text: 'Cuántas tienes atrasadas, para hoy y para la semana.', sizes: ['small', 'medium'], optional: true, desk: { w: 6, h: 7, minW: 5, minH: 5 } }
};
export const WIDGET_SIZES = { small: 'Chico', medium: 'Mediano', large: 'Grande' };
export const PHONE_WIDGETS = ['mentis', ...Object.keys(HOME_WIDGETS)];
export const DEFAULT_HOME = [{ id: 'classes', size: 'large' }, { id: 'upcoming', size: 'large' }, { id: 'habits', size: 'medium' }, { id: 'grades', size: 'medium' }, { id: 'docs', size: 'medium' }];
// Widgets del inicio anterior: si aparecen en lo guardado, ese acomodo era de otro inicio y se empieza con el nuevo.
const RETIRED = ['focus', 'quick'];
// Widgets que no son de Mi espacio (Mentis): su lugar se guarda igual, aunque hoy no se vean.
const GUESTS = { mentis: ['small', 'medium', 'large'], sinmentis: ['small'], sinhabits: ['small'] };
const sizesOf = id => HOME_WIDGETS[id]?.sizes || GUESTS[id];
const defaultSize = id => sizesOf(id).includes('medium') ? 'medium' : sizesOf(id)[0];
// Limpia lo guardado: sin widgets desconocidos ni repetidos, y cada uno en un tamaño que admite.
export function normalizeHome(list) {
  if (!Array.isArray(list) || list.some(item => RETIRED.includes(item?.id))) return DEFAULT_HOME.map(item => ({ ...item }));
  const seen = new Set();
  return list.filter(item => sizesOf(item?.id) && !seen.has(item.id) && seen.add(item.id))
    .map(item => ({ id: item.id, size: sizesOf(item.id).includes(item.size) ? item.size : defaultSize(item.id),
      ...(['x', 'y', 'w', 'h'].every(key => Number.isFinite(item[key])) && { x: item.x, y: item.y, w: item.w, h: item.h }) }));
}
// En computadora el inicio es un escritorio: el mismo inicio guardado, con lugar y tamaño libres para cada widget.
export const DESK_RULES = Object.fromEntries(Object.entries(HOME_WIDGETS).map(([id, { label, text, desk }]) => [id, { label, text, ...desk }]));
export const isOriginalHome = home => !home.some(item => Number.isFinite(item.x)) && sameHome(home, DEFAULT_HOME);
const sameHome = (a, b) => a.length === b.length && a.every((item, i) => item.id === b[i].id && item.size === b[i].size);
export function homeToDesk(home, available, rules = DESK_RULES, start = DEFAULT_HOME.map(({ id }) => ({ id }))) {
  if (home.some(item => Number.isFinite(item.x))) return arrangeDesk(home, rules, available, []);
  // Un inicio de antes, en lista: el original usa su acomodo; uno personalizado conserva orden y tamaños.
  const width = { small: 6, medium: 12, large: 24 };
  return sameHome(home, DEFAULT_HOME) ? arrangeDesk(null, rules, available, start)
    : welcomeNew(deskFromList(home.filter(item => available.includes(item.id)).map(({ id, size }) => ({ id, w: width[size] })), rules), home, rules, available);
}
export const deskToHome = (desk, home, available) => normalizeHome(keepHidden(desk, home, available, []).map(item => available.includes(item.id) ? { ...item, size: deskSize(item.w, sizesOf(item.id)) } : item));
// Los que tienen sentido con tus datos: «Tu día» necesita áreas; «Cómo vas», alguna materia; «Actividades», alguna que se cuente por semana.
export const widgetsAvailable = (subjects = [], habits = false) => Object.keys(HOME_WIDGETS).filter(id => {
  const needs = HOME_WIDGETS[id].needs;
  return !needs || (needs === 'habits' ? habits : needs === 'areas' ? subjects.length > 0 : subjects.some(hasGrades));
});
// «Pendientes»: vencidas, para hoy, en los próximos 7 días y sin fecha.
export function homeCounts(tasks, today) {
  const open = (tasks || []).filter(task => !task.done_at);
  return { late: open.filter(t => t.day != null && t.day < today).length, today: open.filter(t => t.day === today).length,
    week: open.filter(t => t.day != null && t.day > today && t.day <= today + 7).length, someday: open.filter(t => t.day == null).length };
}
