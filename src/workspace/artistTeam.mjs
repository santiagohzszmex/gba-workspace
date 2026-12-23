// Equipo de una obra: a quién le toca cada pendiente, la conversación de cada uno y qué parte de la obra ve cada quien.
// Sin DOM: lo usan la pantalla y las pruebas. En todo el modelo, '' es el dueño del espacio (el artista).
import { tr } from './i18n.mjs';

// Ya no está en la obra: no aceptó o se salió.
export const isAway = person => ['declined', 'left'].includes(person?.status);
// En una cuenta real hay personas anotadas sólo en tu lista (sin invitación); en la demo, todas cuentan como invitadas.
export const isLinked = (person, live) => !live || Boolean(person?.shared);
export const workPeople = (space, projectId) => (space.collaborators || []).filter(person => person.projectId === projectId && !isAway(person));
// A quién le toca. Si esa persona ya no está en la obra, el pendiente vuelve a ser tuyo.
export const taskPerson = (space, task) => task?.personId ? workPeople(space, task.projectId).find(person => person.id === task.personId) || null : null;
export const firstName = name => String(name || '').trim().split(/\s+/)[0] || '';
export function personName(space, id, me = '') {
  if (id === me) return tr('Tú');
  if (!id) return space.owner || space.profile?.alias || tr('El artista');
  return (space.people || space.collaborators || []).find(person => person.id === id)?.name || tr('Alguien del equipo');
}

const plain = text => String(text || '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es-MX');
const ME = ['yo', 'mi', 'me', 'eu', 'mim'];
const matches = (person, key) => [plain(person.gbaId).replace(/^@/, ''), ...plain(person.name).split(/\s+/), plain(person.name).replace(/\s+/g, '')].some(word => word && word.startsWith(key));

// «Fotos de la portada @Ana viernes»: saca a la persona de la línea. Un nombre que no está en la obra se queda en el texto.
export function personInLine(text, people) {
  let person;
  const rest = String(text || '').replace(/(^|\s)@([\p{L}\p{N}_.-]+)/gu, (all, space, tag) => {
    if (person !== undefined) return all;
    const key = plain(tag).replace(/[.\-_]+$/, '');
    const exact = people.find(item => plain(item.gbaId) === `@${key}` || plain(firstName(item.name)) === key);
    const found = exact || (key.length >= 2 ? people.find(item => matches(item, key)) : null);
    if (found) person = found.id; else if (ME.includes(key)) person = ''; else return all;
    return space;
  }).replace(/\s+/g, ' ').trim();
  return { text: rest, personId: person ?? '' };
}
// Mientras escribes «@», a quién puedes elegir.
export function mentionOptions(text, people) {
  const typing = /(^|\s)@([\p{L}\p{N}_.-]*)$/u.exec(String(text || ''));
  if (!typing) return [];
  const key = plain(typing[2]);
  return people.filter(person => !key || matches(person, key)).slice(0, 5);
}
export const completeMention = (text, person) => String(text).replace(/@[\p{L}\p{N}_.-]*$/u, `@${firstName(person.name)} `);

// Filtro de «Mi trabajo»: todos, los tuyos o los de una persona.
export const tasksFor = (space, tasks, who) => who === 'all' ? tasks : tasks.filter(task => (taskPerson(space, task)?.id || '') === who);

// Quién puede qué en un pendiente. A quien le toca, siempre puede marcarlo y escribir en él, aunque sólo vea la obra.
const accessOf = (space, personId) => { const person = (space.collaborators || space.people || []).find(item => item.id === personId); return person?.status === 'active' ? person.access : null; };
export function canMarkTask(space, task, personId) {
  if (!personId) return true;
  const access = accessOf(space, personId);
  return Boolean(access) && (task.personId === personId || access === 'edit');
}
export function canTalkInTask(space, task, personId) {
  if (!personId) return true;
  const access = accessOf(space, personId);
  return Boolean(access) && (task.personId === personId || ['edit', 'comment'].includes(access));
}
// Un pendiente «espera respuesta» si lo último que se dijo lo dijo alguien más.
export const waitsForReply = (task, me = '') => { const last = (task.comments || []).at(-1); return last && last.by !== me && !task.done ? last : null; };

// Lo que ve un colaborador: sólo esta obra y sólo lo que sirve para trabajar en ella. Las ideas, la nota para retomar, las
// decisiones, las piezas, los contactos y las otras obras nunca salen del espacio.
export function sharedWork(space, personId) {
  const person = (space.collaborators || []).find(item => item.id === personId);
  const project = person && space.projects.find(item => item.id === person.projectId);
  if (!person || !project) return null;
  const invited = person.status !== 'active';
  const pick = (item, keys) => Object.fromEntries(keys.filter(key => item[key] !== undefined).map(key => [key, item[key]]));
  const base = {
    owner: space.profile?.alias || '',
    me: pick(person, ['id', 'name', 'gbaId', 'role', 'access', 'status']),
    project: pick(project, invited ? ['id', 'title', 'format', 'accent', 'palette', 'coverId'] : ['id', 'title', 'format', 'accent', 'palette', 'coverId', 'concept', 'releaseOn', 'currentVersionId', 'closedAt']),
  };
  // Mientras no acepta, sólo sabe de qué obra se trata.
  if (invited) return { ...base, people: [], tasks: [], versions: [], documents: [] };
  const mine = list => (list || []).filter(item => item.projectId === project.id);
  return { ...base,
    people: workPeople(space, project.id).map(item => pick(item, ['id', 'name', 'role', 'access', 'status'])),
    tasks: mine(space.tasks).map(item => pick(item, ['id', 'projectId', 'personId', 'title', 'due', 'notes', 'done', 'comments', 'updatedAt'])),
    versions: mine(space.versions), documents: mine(space.documents) };
}
