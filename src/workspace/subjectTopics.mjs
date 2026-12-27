// De qué materia habla lo que escribes: «investigar qué es la parábola» es de Matemáticas, aunque la tuya se llame
// «Pensamiento Matemático» o «Fundamentos del Álgebra». Todo se resuelve aquí, en el aparato: no se manda ni se guarda nada.
const plain = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const wordsOf = text => plain(text).match(/[\p{L}\p{N}]+/gu) || [];

// Cada tema: su nombre, cómo se llaman sus materias y de qué se habla en ellas.
// En `names`, «palabra:rama» distingue Álgebra de Geometría. En `sure` basta una palabra; las de `maybe` también se usan fuera de la
// escuela («la presión de las llantas»), así que sólo cuentan si hay otra pista.
const TOPICS = {
  mate: { label: 'Matemáticas', names: 'matematicas matematica matematico mate mates math maths algebra:alg calculo:calc geometria:geo trigonometria:trig aritmetica:arit estadistica:est probabilidad:est precalculo:calc|razonamiento logico|pensamiento variacional:calc',
    sure: 'parabola:geo hiperbola:geo elipse:geo circunferencia:geo hipotenusa:trig cateto:trig pitagoras:trig seno:trig coseno:trig tangente:trig poligono:geo perimetro:geo bisectriz:geo ecuacion:alg inecuacion:alg polinomio:alg binomio:alg trinomio:alg monomio:alg factorizacion:alg factorizar:alg logaritmo:alg matrices:alg derivada:calc derivadas:calc derivar:calc integrales:calc antiderivada:calc fracciones:arit equation:alg equations:alg fraction:arit fracao:arit fracoes:arit equacao:alg equacoes:alg mediana:est varianza:est|desviacion estandar:est|raiz cuadrada:arit|tablas de multiplicar:arit|regla de tres:arit|formula general:alg|plano cartesiano:geo|numeros primos:arit|teorema de pitagoras:trig|funcion lineal:alg|funcion cuadratica:alg|limite de una funcion:calc|quadratic equation:alg|pythagorean theorem:trig|numeros complejos:alg',
    maybe: 'funcion:alg funciones:alg triangulo:geo angulo:geo area:geo vertice:geo pendiente:geo recta:geo limites:calc integral:calc porcentaje:arit multiplicacion:arit division:arit suma:arit decimales:arit promedio:est moda:est grafica:alg conjuntos:alg teorema sucesion:alg matriz:alg' },
  fisica: { label: 'Física', names: 'fisica physics mecanica termodinamica electromagnetismo optica|conservacion de la energia|energia en los procesos',
    sure: 'newton cinematica dinamica electrostatica electromagnetico termodinamica joule vectores aceleracion friccion|caida libre|tiro parabolico|movimiento rectilineo|leyes de newton|ley de ohm|energia cinetica|energia potencial|circuito electrico|principio de pascal',
    maybe: 'fuerza energia velocidad masa presion potencia onda ondas calor temperatura circuito circuitos gravedad densidad electricidad magnetismo vector inercia luz' },
  quimica: { label: 'Química', names: 'quimica quimicas quimico chemistry bioquimica|la materia y sus interacciones|reacciones quimicas',
    sure: 'estequiometria covalente ionico electronegatividad valencia hidrocarburo alcano alqueno oxidacion molaridad electron electrones proton neutron nomenclatura|tabla periodica|periodic table|tabela periodica|enlace quimico|reaccion quimica|numero atomico|mezclas homogeneas|modelo atomico',
    maybe: 'atomo atomos molecula moleculas elemento elementos enlace enlaces mezcla mezclas acido acidos base bases ph solucion soluciones reaccion mol compuesto compuestos carbono' },
  biologia: { label: 'Biología', names: 'biologia biology bio anatomia botanica zoologia genetica ecologia ecosistemas fisiologia organismos',
    sure: 'fotosintesis fotossintese photosynthesis mitosis meiosis celula mitocondria adn arn cromosoma ribosoma cloroplasto ecosistema biodiversidad bacteria eucariota procariota homeostasis taxonomia mendel darwin|cadena alimenticia|cadena trofica|sistema digestivo|sistema nervioso|sistema circulatorio|sistema respiratorio|seleccion natural|respiracion celular',
    maybe: 'gen genes proteina proteinas virus evolucion especie especies tejido tejidos organo organos planta plantas animal animales hongo hongos herencia reproduccion' },
  geografia: { label: 'Geografía', names: 'geografia geography geo',
    sure: 'latitud longitud meridiano meridianos hidrografia orografia cartografia planisferio demografia tectonicas|placas tectonicas|husos horarios|mapa politico|recursos naturales|capas de la tierra|movimientos de la tierra',
    maybe: 'mapa clima climas relieve poblacion continente continentes capital capitales rio rios migracion volcan volcanes sismo region regiones pais paises' },
  historia: { label: 'Historia', names: 'historia historica historico history|estructura socioeconomica',
    sure: 'porfiriato virreinato mesoamerica mexicas aztecas mayas olmecas hidalgo morelos zapata villista cristero feudalismo ilustracion nazismo fascismo colonizacion|revolucion mexicana|revolucion francesa|revolucion industrial|revolucion rusa|guerra mundial|world war|industrial revolution|revolucao industrial|guerra fria|independencia de mexico|conquista de mexico|imperio romano|edad media|expropiacion petrolera|constitucion de 1917|segundo imperio',
    maybe: 'revolucion independencia guerra conquista reforma imperio virrey colonia civilizacion civilizaciones siglo batalla juarez prehistoria antigua' },
  civica: { label: 'Formación Cívica', names: 'civica civismo etica valores paz ciudadania ciudadano|derechos humanos|etica naturaleza y sociedades|de lo humano y lo comunitario',
    sure: 'democracia ciudadania constitucion civismo|derechos humanos|cultura de paz|resolucion de conflictos|division de poderes|garantias individuales|comunicacion asertiva|igualdad de genero|no violencia',
    maybe: 'derechos valores etica justicia leyes gobierno voto elecciones discriminacion respeto tolerancia conflicto conflictos violencia dialogo mediacion' },
  espanol: { label: 'Español', names: 'espanol lengua lenguaje lenguajes comunicacion literatura redaccion ortografia lectura|taller de lectura',
    sure: 'metafora sustantivo sustantivos adjetivo adjetivos adverbio predicado sinonimo sinonimos antonimo antonimos acentuacion ortografia esdrujulas soneto rima rimas quijote|genero literario|generos literarios|figuras retoricas|signos de puntuacion|texto argumentativo|texto expositivo|sujeto y predicado',
    maybe: 'verbo verbos oracion oraciones poema poemas cuento novela fabula leyenda mito resena parrafo parrafos obra acentos narrador resumen ensayo' },
  ingles: { label: 'Inglés', names: 'ingles english|lengua extranjera',
    sure: 'vocabulary grammar listening speaking reading writing verbs|verb to be|verbo to be|present simple|past simple|simple present|simple past|present perfect|irregular verbs|verbos irregulares|phrasal verbs', maybe: 'workbook vocabulario duolingo pronunciacion traducir traduccion' },
  otra: { label: 'Idiomas', names: 'frances aleman italiano portugues japones coreano chino idiomas', sure: '', maybe: 'vocabulario pronunciacion traducir' },
  arte: { label: 'Arte', names: 'arte artes dibujo pintura escultura teatro apreciacion', sure: 'acuarela boceto muralismo surrealismo cubismo impresionismo barroco renacimiento claroscuro bodegon|circulo cromatico|colores primarios|teoria del color', maybe: 'dibujo dibujar pintura pintar escultura mural perspectiva colores retrato frida picasso museo plastilina' },
  musica: { label: 'Música', names: 'musica music solfeo', sure: 'solfeo pentagrama partitura acorde acordes arpegio', maybe: 'ritmo compas melodia cancion guitarra piano flauta escala' },
  computo: { label: 'Computación', names: 'computacion computo compu informatica programacion tecnologia tic robotica|cultura digital', sure: 'excel powerpoint python javascript html algoritmo algoritmos scratch pseudocodigo|diagrama de flujo|hoja de calculo|base de datos|sistema operativo|huella digital', maybe: 'codigo programa programar internet software hardware ciberseguridad word robot' },
  filosofia: { label: 'Filosofía', names: 'filosofia filo humanidades logica etica', sure: 'socrates platon aristoteles descartes nietzsche kant epistemologia silogismo falacia falacias estoicismo existencialismo', maybe: 'argumento razon virtud verdad existencia moral' },
  economia: { label: 'Economía', names: 'economia economics socioeconomica', sure: 'inflacion macroeconomia microeconomia pib|oferta y demanda|producto interno bruto', maybe: 'mercado oferta demanda dinero ahorro impuestos' },
  admin: { label: 'Administración', names: 'administracion admin contabilidad conta emprendimiento negocios mercadotecnia empresas finanzas', sure: 'organigrama foda taylor fayol|analisis foda|proceso administrativo|plan de negocios|recursos humanos|balance general|estado de resultados|mision y vision', maybe: 'empresa empresas marketing ventas cliente liderazgo planeacion presupuesto organizacion' },
  sociales: { label: 'Ciencias Sociales', names: 'sociologia antropologia|ciencias sociales', sure: 'sociologia weber durkheim|clases sociales|hecho social|movimientos sociales', maybe: 'sociedad cultura comunidad familia desigualdad' },
  derecho: { label: 'Derecho', names: 'derecho', sure: 'jurisprudencia|derecho civil|derecho penal|codigo civil', maybe: 'ley leyes contrato' },
  psicologia: { label: 'Psicología', names: 'psicologia', sure: 'freud piaget conductismo psicoanalisis|condicionamiento clasico', maybe: 'emociones conducta personalidad memoria' },
  fisedu: { label: 'Educación Física', names: '|educacion fisica|cultura fisica|activacion fisica', sure: '|test de cooper', maybe: 'uniforme tenis pants' }
};
// Materias que juntan varios temas. Se buscan antes que las demás.
const MIXED = [['saberes y pensamiento cientifico', ['mate', 'fisica', 'quimica', 'biologia']], ['pensamiento cientifico', ['fisica', 'quimica', 'biologia']], ['ciencias naturales', ['biologia', 'fisica', 'quimica']], ['ciencias experimentales', ['biologia', 'fisica', 'quimica']],
  ['ciencias sociales', ['sociales', 'historia', 'economia', 'civica']], ['ciencias de la salud', ['biologia']], ['conciencia historica', ['historia']], ['medio ambiente', ['biologia', 'geografia']], ['ciencias', ['biologia', 'fisica', 'quimica']], ['science', ['biologia', 'fisica', 'quimica']]];
// Palabras de escuela que no dicen de qué materia. «Mapa mental» no es de Geografía ni «línea del tiempo», una clase de Física.
const SCHOOL = 'apunte apuntes investigar investigacion investigaciones tarea tareas homework examen examenes exam parcial parciales extraordinario exponer exposicion exposiciones maqueta ensayo resumen resumenes cuestionario cuestionarios guia ejercicio ejercicios problemario libreta cuaderno glosario bibliografia biblioteca profesor profesora profe maestro maestra monografia infografia triptico rotafolio lapbook antologia laboratorio dictado calificacion calificaciones estudiar estudio pesquisar apostila prova|mapa mental|mapa conceptual|mapas mentales|mapas conceptuales|cuadro comparativo|cuadro sinoptico|linea del tiempo|linea de tiempo|reporte de lectura|reporte de practica|salon de clases|proxima clase|siguiente clase|trabajo en equipo|libro de texto';

const parse = text => { const [single = '', ...phrases] = String(text).split('|'); return [...single.split(' '), ...phrases].filter(Boolean).map(item => { const [term, branch = ''] = item.split(':'); return { term, branch }; }); };
const LEX = new Map();
const put = (term, entry) => LEX.set(term, [...(LEX.get(term) || []), entry]);
for (const [topic, row] of Object.entries(TOPICS)) {
  for (const { term, branch } of parse(row.names)) put(term, { topic, branch, points: 4 });
  for (const { term, branch } of parse(row.sure)) if (!LEX.get(term)?.some(entry => entry.topic === topic)) put(term, { topic, branch, points: 3 });
  for (const { term, branch } of parse(row.maybe)) if (!LEX.get(term)?.some(entry => entry.topic === topic)) put(term, { topic, branch, points: 1 });
}
const SCHOOL_TERMS = new Set(parse(SCHOOL).map(row => row.term));
const LONGEST = 5;
// Singular y plural: «parábolas», «ecuaciones».
const forms = term => [term, ...(term.length > 4 && term.endsWith('s') ? [term.slice(0, -1)] : []), ...(term.length > 5 && term.endsWith('es') ? [term.slice(0, -2)] : [])];
const lookup = (map, term) => { for (const form of forms(term)) if (map.has(form)) return form; return null; };

// Nombres a medias: «Conciencia Hist.», «Mate 3», «Quim». Y con un dedazo: «Conciencia Histórca». Sólo si el nombre no dijo nada antes.
const SHORT = { mat: 'mate', mats: 'mate', alg: 'mate:alg', calc: 'mate:calc', trigo: 'mate:trig', estad: 'mate:est', prob: 'mate:est', fis: 'fisica', quim: 'quimica', biol: 'biologia', geogr: 'geografia', hist: 'historia', esp: 'espanol', lit: 'espanol', ingl: 'ingles', filos: 'filosofia', econ: 'economia', admon: 'admin', psic: 'psicologia', prog: 'computo', info: 'computo', soc: 'sociales' };
const NAMED = [...LEX].filter(([term, rows]) => !term.includes(' ') && rows.some(row => row.points === 4));
function oneSlip(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, end = 0;
  while (i < a.length && a[i] === b[i]) i++;
  while (end < Math.min(a.length, b.length) - i && a.at(-1 - end) === b.at(-1 - end)) end++;
  const x = a.slice(i, a.length - end), y = b.slice(i, b.length - end);
  return x.length <= 1 && y.length <= 1 || (x.length === 2 && x === y[1] + y[0]);
}
function halfSaid(words) {
  const own = words.filter(word => !EMPTY_WORDS.has(word));
  if (own.length === 1 && own[0] === 'conciencia') return [{ topic: 'historia', branch: '' }];
  for (const word of own) {
    if (COMMON.has(word)) continue;
    if (Object.hasOwn(SHORT, word)) { const [topic, branch = ''] = SHORT[word].split(':'); return [{ topic, branch }]; }
    for (const match of [word.length > 3 && (term => term.startsWith(word)), word.length > 5 && (term => term.length > 5 && oneSlip(word, term))]) {
      const topics = match ? new Set(NAMED.filter(([term]) => match(term)).flatMap(([, rows]) => rows.filter(row => row.points === 4).map(row => row.topic))) : [];
      if (topics.size === 1) return [{ topic: [...topics][0], branch: '' }];
    }
  }
  return [];
}

const names = new Map();
// Los temas de una materia por su nombre: [{ topic, branch }]. «Física II» → física; «Fundamentos del Álgebra» → matemáticas, álgebra.
export function topicsOf(name) {
  const words = wordsOf(name), key = words.join(' ');
  if (names.has(key)) return names.get(key);
  const mixed = MIXED.find(([label]) => ` ${key} `.includes(` ${label} `));
  const found = mixed ? mixed[1].map(topic => ({ topic, branch: '' })) : [];
  if (!mixed) scan(words, (term) => {
    const rows = (LEX.get(term) || []).filter(entry => entry.points === 4);
    for (const { topic, branch } of rows) if (!found.some(item => item.topic === topic && item.branch === branch)) found.push({ topic, branch });
    return rows.length > 0;
  }, LEX);
  if (!found.length) found.push(...halfSaid(words));
  if (names.size > 500) names.clear();
  names.set(key, found);
  return found;
}
// El nombre del tema principal, para decirlo en la pantalla: «Matemáticas».
export const topicLabels = name => [...new Set(topicsOf(name).map(row => TOPICS[row.topic].label))];

// Recorre las palabras, primero las frases más largas. Lo que ya se entendió no se vuelve a contar.
function scan(words, visit, ...maps) {
  const used = words.map(() => false);
  for (let size = Math.min(LONGEST, words.length); size > 0; size--) for (let i = 0; i + size <= words.length; i++) {
    if (used.slice(i, i + size).some(Boolean)) continue;
    const said = words.slice(i, i + size).join(' ');
    for (const map of maps) { const term = lookup(map, said); if (term && visit(term, i, size, map)) { used.fill(true, i, i + size); break; } }
  }
  return used;
}

const EMPTY_WORDS = new Set('a al de del la las lo los el en y e o u un una uno para por con sin que es son mi mis tu tus su sus se me the of and to for in on do da dos das os um uma com i ii iii iv v vi vii 1 2 3 4 5 6'.split(' '));
// Palabras de los nombres de materia que no distinguen a ninguna.
const COMMON = new Set('fundamentos fundamento introduccion temas tema selectos taller pensamiento formacion cultura conciencia basico basica basicos general ciencias ciencia estudio estudios clase clases materia grupo laboratorio practica practicas desarrollo proyecto proyectos seminario curso avanzado avanzada intermedio superior aplicada aplicado aplicadas teoria social sociales natural naturales digital humano humana'.split(' '));
const kindOf = area => area?.kind || 'materia';
// Vueltas de todos los días: con ellas, dos palabras sueltas no bastan («pagar la luz», «cita con la doctora»).
const ERRANDS = new Set('comprar compra pagar pago llamar cita doctor doctora dentista super mandado cocinar lavar recoger banco cumpleanos regalo'.split(' '));
// Temas que también son de un trabajo: solos no bastan para decir que es de la escuela.
const WORKY = new Set(['computo', 'admin', 'economia', 'derecho', 'arte', 'musica', 'ingles', 'otra']);
const isVerb = word => /(?:ar|er|ir)$/.test(word);

// Lo que aprendió de ti: en qué materia pusiste antes esas mismas palabras. Un tema que ya conoce cuenta desde la primera vez;
// cualquier otra palabra, si la usaste dos veces en la misma materia y en ninguna otra.
function habits(tasks, areas) {
  const seen = new Map(), known = new Set(areas.map(area => plain(area.name).trim()));
  for (const task of (tasks || []).slice(0, 300)) {
    const subject = plain(task.subject).trim();
    if (!known.has(subject)) continue;
    for (const word of new Set(wordsOf(task.title))) {
      if (word.length < 5 || EMPTY_WORDS.has(word) || COMMON.has(word) || lookup(SCHOOL_TERMS, word) || LOOSE.has(word)) continue;
      const row = seen.get(word) || new Map(); row.set(subject, (row.get(subject) || 0) + 1); seen.set(word, row);
    }
  }
  return word => { const row = seen.get(word); if (!row || row.size !== 1) return null; const [[subject, times]] = row; return times >= 2 || LEX.has(lookup(LEX, word)) ? subject : null; };
}
// Y también el tema: si pusiste «Segunda Guerra Mundial» en «Bloque 3», la Revolución Francesa va ahí. Sólo cuando ninguna de tus
// áreas dice ese tema en su nombre y siempre lo pusiste en la misma.
function habitTopics(tasks, areas) {
  const known = new Set(areas.map(area => plain(area.name).trim())), said = new Set(areas.flatMap(area => topicsOf(area.name).map(row => row.topic))), seen = new Map();
  for (const task of (tasks || []).slice(0, 300)) {
    const subject = plain(task.subject).trim();
    if (!known.has(subject)) continue;
    scan(wordsOf(task.title), term => {
      const rows = LEX.get(term).filter(entry => entry.points >= 3);
      for (const { topic } of rows) if (!said.has(topic)) seen.set(topic, (seen.get(topic) || new Set()).add(subject));
      return rows.length > 0;
    }, LEX);
  }
  return new Map([...seen].filter(([, subjects]) => subjects.size === 1).map(([topic, [subject]]) => [topic, subject]));
}
const LOOSE = new Set('pagina paginas capitulo capitulos leer hacer terminar entregar escribir traer llevar comprar imprimir equipo libro libros lunes martes miercoles jueves viernes sabado domingo manana proxima siguiente semana revisar buscar material materiales cartulina final primera segunda tercera'.split(' '));

/**
 * De qué área habla un texto.
 * areas: las tuyas. tasks: lo que ya anotaste. here: el área en la que estás. nextDay(area): su próximo día.
 * Regresa null (no se sabe) o { area, subject, because, sure, school }:
 *   area · la tuya, y subject · su nombre; because · la palabra que lo dijo. Nunca propone una materia que no tienes.
 *   school · habla de la escuela, aunque no se sepa de cuál de tus materias (area: null): entonces se pregunta.
 */
export function guessArea(text, areas = [], { tasks = [], here = null, nextDay } = {}) {
  const original = String(text || '').match(/[\p{L}\p{N}]+/gu) || [], words = original.map(plain);
  if (!words.length || !areas.length) return null;
  const studies = areas.some(area => kindOf(area) === 'materia'), hits = [];
  let school = false;
  const errand = words.some(word => ERRANDS.has(word));
  // 1. El nombre completo de una de tus áreas.
  const whole = ` ${words.join(' ')} `;
  // 2. Temas y palabras de escuela.
  const used = scan(words, (term, i, size, map) => {
    if (map === SCHOOL_TERMS) { school = true; return true; }
    hits.push({ said: original.slice(i, i + size).join(' '), entries: LEX.get(term) }); return true;
  }, SCHOOL_TERMS, LEX);
  const learned = habits(tasks, areas), learnedTopics = habitTopics(tasks, areas), scores = [];
  for (const area of areas) {
    const kind = kindOf(area), own = wordsOf(area.name), key = own.join(' '), topics = topicsOf(area.name), mine = plain(area.name).trim();
    let score = 0, because = '', most = 0, clues = 0;
    const add = (points, word) => { score += points; clues += 1; if (points > most) { most = points; because = word; } };
    // Un trabajo llamado «Café» necesita «en» o «del»: «comprar café» no habla de tu trabajo. Y «Leer» es también lo que haces en Historia.
    const strong = own.filter(word => word.length > 2 && !EMPTY_WORDS.has(word) && !COMMON.has(word));
    const preceded = i => i > 0 && ['en', 'del', 'de', 'al', 'el', 'la', 'para'].includes(words[i - 1]);
    if (kind === 'materia' || kind === 'actividad') {
      if (key && whole.includes(` ${key} `) && !(own.length === 1 && isVerb(own[0]))) add(8, area.name);
      else { const said = strong.filter(word => !isVerb(word) && words.some((item, i) => forms(item).includes(word) && !(used[i] && hits.some(hit => hit.said.includes(' ') && plain(hit.said).split(' ').includes(item))))); if (said.length) add(4 + said.length / strong.length, original[words.findIndex(item => forms(item).includes(said[0]))]); }
    } else if (key && !(own.length === 1 && isVerb(own[0]))) {
      const at = words.findIndex((_, i) => words.slice(i, i + own.length).join(' ') === key);
      if (at >= 0 && (preceded(at) || own.length > 1)) add(8, area.name);
    }
    for (const hit of hits) {
      let top = 0;
      for (const entry of hit.entries) for (const topic of topics) if (topic.topic === entry.topic)
        top = Math.max(top, entry.points + (topic.branch && entry.branch ? topic.branch === entry.branch ? 1 : -.5 : 0));
      for (const entry of hit.entries) if (learnedTopics.get(entry.topic) === mine) top = Math.max(top, entry.points);
      // Fuera de las materias («Inglés» como actividad, «Conciencia Histórica» guardada como personal) sólo cuentan las palabras claras.
      if (kind !== 'materia' && top < 3) top = 0;
      if (top) add(top, hit.said);
    }
    words.forEach((word, i) => { if (learned(word) === mine) add(3.5, original[i]); });
    if (score > 0) scores.push({ area, score, because, clues });
  }
  if (!studies && !scores.length) return null;
  scores.sort((a, b) => b.score - a.score);
  const best = scores[0], enough = best && (best.score >= 3 || (best.score >= 1 && school) || (best.clues >= 2 && !errand));
  if (enough) {
    // Dos áreas del mismo tema: la que estás tomando y, si no, la que es materia y la que toca antes.
    const tied = scores.filter(row => best.score - row.score < .5), day = area => nextDay?.(area) ?? Infinity;
    const chosen = scores.find(row => here && row.area.id === here.id && row.score >= 3) || [...tied].sort((a, b) => (kindOf(b.area) === 'materia') - (kindOf(a.area) === 'materia') || day(a.area) - day(b.area) || b.score - a.score)[0];
    return { area: chosen.area, subject: chosen.area.name, because: chosen.because, sure: best.score >= 3, school: kindOf(chosen.area) === 'materia' };
  }
  if (!studies) return null;
  // Un tema claro que no es de ninguna de tus áreas: es de la escuela, y se pregunta de cuál en vez de inventar una.
  const totals = new Map();
  for (const hit of hits) for (const entry of hit.entries) totals.set(entry.topic, (totals.get(entry.topic) || 0) + entry.points);
  const [topic] = [...totals].sort((a, b) => b[1] - a[1]);
  return school || (topic?.[1] >= 3 && !errand && !WORKY.has(topic[0])) ? { area: null, subject: '', because: '', sure: false, school: true } : null;
}
// «#mate» también encuentra «Pensamiento Matemático».
export function areaByTopic(tag, areas = []) {
  const wanted = topicsOf(tag);
  const found = wanted.length ? areas.filter(area => topicsOf(area.name).some(own => wanted.some(row => row.topic === own.topic && (!row.branch || row.branch === own.branch)))) : [];
  return found.find(area => kindOf(area) === 'materia') || found[0] || null;
}
