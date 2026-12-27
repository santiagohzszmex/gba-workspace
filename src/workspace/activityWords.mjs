// Cómo se pregunta por una actividad: en futbol se juega, en el gimnasio se entrena y un libro se lee. Si no se reconoce el
// nombre, a una actividad se va («¿Fuiste?») y lo personal queda hecho («¿Ya quedó?»). Los textos se traducen al mostrarlos.
import { kindOf, normalize } from './personalModel.mjs';

const WORDS = [
  ['¿Jugaste?', 'Sí, jugué', 'futbol futbolito fut soccer football basquet basquetbol basketball basket voleibol volleyball voley tenis tennis padel beisbol baseball softbol americano tochito rugby hockey ajedrez chess golf squash badminton fronton handball balonmano futebol basquete volei tenis xadrez'],
  ['¿Entrenaste?', 'Sí, entrené', 'gimnasio gym box boxeo boxing karate judo taekwondo jiujitsu crossfit pesas entrenamiento entrenar training calistenia atletismo lucha mma funcional ejercicio workout pilates yoga ciclismo escalada musculacao treino'],
  ['¿Corriste?', 'Sí, corrí', 'correr running run trotar corrida'],
  ['¿Nadaste?', 'Sí, nadé', 'natacion nadar swimming swim natacao'],
  ['¿Bailaste?', 'Sí, bailé', 'baile bailar danza dance ballet zumba salsa bachata danca'],
  ['¿Leíste?', 'Sí, leí', 'leer lectura reading read ler leitura'],
  ['¿Cocinaste?', 'Sí, cociné', 'cocinar cocina cooking cook cozinhar'],
  ['¿Practicaste?', 'Sí, practiqué', 'musica music guitarra guitar piano canto violin bateria coro banda bajo idiomas ingles english frances aleman italiano portugues japones coreano dibujo dibujar pintura pintar teatro languages desenho']
].map(([ask, yes, names]) => ({ ask, yes, names: new Set(names.split(' ')) }));
const found = name => { const words = normalize(name).split(/[^\p{L}\p{N}]+/u); return WORDS.find(row => words.some(word => row.names.has(word))) || null; };
// Un deporte, un taller o un pasatiempo que se reconoce por su nombre: no es una materia.
export const soundsLikeActivity = name => Boolean(found(name)) && !/\b(educacion|historia|teoria|taller|clase)\b/.test(normalize(name)) && !['¿Leíste?', '¿Practicaste?'].includes(found(name).ask);
export function activityWords(area) {
  const known = found(area?.name);
  if (known) return { ask: known.ask, yes: known.yes };
  return kindOf(area) === 'personal' ? { ask: '¿Ya quedó?', yes: 'Sí, listo' } : { ask: '¿Fuiste?', yes: 'Sí, fui' };
}
// «Hoy tocaba futbol»: a media frase, un deporte va en minúscula. Los nombres propios se quedan como los escribiste.
export const midSentence = area => { const name = String(area?.name || '').trim(); return found(name) && !/\p{Lu}/u.test(name.slice(1)) && !/^(english|french|german|spanish)\b/i.test(name) ? name.charAt(0).toLocaleLowerCase('es') + name.slice(1) : name; };
