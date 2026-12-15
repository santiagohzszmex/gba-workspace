// El perfil adapta la experiencia de Workspace. Los cargos y permisos se gestionan por separado.

export const PROFILES = {
  student: {
    label: 'Estudiante', hint: 'Clases, tareas y calificaciones', tone: '#2f62d8', tagline: 'Anota tus tareas, ten tu horario a la mano y lleva tus calificaciones.',
    example: 'tu proyecto de clase', who: 'tu profesor, profesora o quien coordina el proyecto',
    highlights: ['Anota una tarea en una línea, en segundos.', 'Ten tu horario y tu próxima clase a la mano.', 'Ve cómo vas en cada materia.']
  },
  teacher: {
    label: 'Docente', hint: 'Grupos, materiales y fechas', tone: '#13856e', tagline: 'Organiza tus clases, grupos, materiales y fechas.',
    example: 'tu próxima clase', who: 'quien coordina el proyecto compartido',
    highlights: ['Anota pendientes de cada grupo en segundos.', 'Ten tu horario de clases a la mano.', 'Prepara guías y materiales en tus documentos.']
  },
  freelance: {
    label: 'Artista independiente', hint: 'Tu obra, de la idea al estreno', tone: '#b0234f', tagline: 'Música, arte visual, escritura y otras obras que creas por tu cuenta.',
    example: 'tu próxima obra', who: 'la persona con la que colaboras',
    highlights: ['Guarda una idea aunque todavía no tenga proyecto.', 'Reúne tus notas, referencias y pendientes por obra.', 'Ten a la mano las fechas para terminar y publicar.']
  },
  studio: {
    label: 'Estudio o equipo creativo', hint: 'Revistas, video y diseño', tone: '#6248cf', tagline: 'Revistas, productoras, estudios de animación o de diseño.',
    example: 'su próxima revista, corto o colección', who: 'quien dirige tu equipo', space: 'tu estudio',
    highlights: ['Organiza publicaciones, videos y diseños con el mismo flujo.', 'Cada área revisa lo suyo; Dirección da el visto bueno final.', 'Permisos por cargo, con vencimiento y registro de cada cambio.']
  },
  company: {
    label: 'Empresa o marca', hint: 'Campañas con tu equipo', tone: '#b7700f', tagline: 'Coordina contenido con tu equipo y con colaboradores externos.',
    example: 'una campaña', who: 'quien coordina el contenido en tu empresa', space: 'tu empresa',
    highlights: ['Invita a colaboradores externos sólo a lo que necesitan.', 'Aprobaciones claras antes de publicar.', 'Todo el material aprobado, en una sola Biblioteca.']
  }
};

export const TOUR = [
  { id: 'plan', label: 'Planea', title: 'Divide el trabajo', text: example => `Crea una producción para ${example} y divídela en asignaciones, cada una con su responsable y su fecha.` },
  { id: 'create', label: 'Crea', title: 'Cada quien entrega su parte', text: () => 'Escribe, sube imágenes o videos y conversa en la misma asignación, sin perderte en correos.' },
  { id: 'review', label: 'Revisa', title: 'Comentarios con contexto', text: () => 'Quien coordina aprueba o pide cambios. Cada versión queda guardada, con su autoría.' },
  { id: 'library', label: 'Consulta', title: 'Todo lo aprobado, a la mano', text: () => 'Las entregas aceptadas y las referencias quedan en la Biblioteca para todo el equipo.' }
];

// Estudiantes y docentes: el recorrido enseña Mi espacio (anotar, horario, documentos), no producciones.
const SCHOOL_TOURS = {
  student: [
    { id: 'capture', label: 'Anota', title: 'Anota en una línea', text: 'Escribe «Ensayo #historia viernes» y queda con su materia y su fecha. Si estás en clase, la materia ya viene puesta.' },
    { id: 'schedule', label: 'Tu horario', title: 'Tu horario, a la mano', text: 'Registra tus materias y sus horas una sola vez. «Para la próxima clase» ya sabe qué día es.' },
    { id: 'write', label: 'Escribe', title: 'Tus apuntes y trabajos', text: 'Escribe apuntes y borradores junto a su materia, en el mismo lugar que tus tareas.' },
    { id: 'grades', label: 'Calificaciones', title: 'Cómo vas en cada materia', text: 'Anota la calificación de cada tarea y mira tu promedio por materia.' },
  ],
  teacher: [
    { id: 'capture', label: 'Anota', title: 'Anota en una línea', text: 'Escribe «Calificar ensayos #3B viernes» y queda con su grupo y su fecha.' },
    { id: 'schedule', label: 'Tu horario', title: 'Tus clases, a la mano', text: 'Registra tus materias o grupos y su horario. «Para la próxima clase» ya sabe qué día es.' },
    { id: 'write', label: 'Prepara', title: 'Tus materiales', text: 'Escribe guías, instrucciones y ejercicios en tus documentos.' },
    { id: 'calendar', label: 'Calendario', title: 'Tus fechas de un vistazo', text: 'Clases, entregas y exámenes en un mismo calendario.' },
  ],
};

export const isPersonalProfile = profile => profile === 'student' || profile === 'teacher';
export const PERSONAL_PROFILES = ['student', 'teacher', 'freelance'];
// Lo que se ofrece hoy (decisión de Santiago, 15 dic 2026): estudiantes, artistas independientes y estudios
// creativos. «Docente» y «Empresa o marca» siguen siendo válidos para cuentas que ya los guardaron, pero no se ofrecen.
export const WELCOME_PROFILES = ['student', 'freelance', 'studio'];
export const OFFERED_PERSONAL_PROFILES = PERSONAL_PROFILES.filter(profile => WELCOME_PROFILES.includes(profile));

export function workspacePersonalProfiles(choices, profile) {
  const list = Array.isArray(choices) ? choices : [];
  return PERSONAL_PROFILES.filter(value => value === profile || list.includes(value));
}

export const ARTIST_DISCIPLINES = {
  music: { label: 'Música y sonido', short: 'Música', project: 'Próximo sencillo', idea: 'Probar otra melodía para el coro', next: 'Escuchar la última mezcla', steps: ['Grabar las voces', 'Mezcla final'] },
  visual: { label: 'Arte visual, ilustración y diseño', short: 'Arte visual', project: 'Serie de ilustraciones', idea: 'Probar una paleta de dos colores', next: 'Elegir el boceto principal', steps: ['Terminar los bocetos', 'Entintar y colorear'] },
  audiovisual: { label: 'Fotografía, video y animación', short: 'Foto y video', project: 'Nuevo cortometraje', idea: 'Filmar una toma al amanecer', next: 'Revisar el primer corte', steps: ['Filmar las tomas', 'Montaje final'] },
  writing: { label: 'Escritura y publicaciones', short: 'Escritura', project: 'Colección de relatos', idea: 'Abrir con la escena del tren', next: 'Releer el primer borrador', steps: ['Terminar el borrador', 'Corrección final'] },
  mixed: { label: 'Varias disciplinas u otra', short: 'Varias', project: 'Próxima obra', idea: 'Guardar una referencia para el proyecto', next: 'Retomar el último borrador', steps: ['Reunir el material', 'Versión final'] },
};

export const ARTIST_GOALS = {
  ideas: 'Guardar y recuperar ideas',
  work: 'Retomar mis obras en proceso',
  dates: 'Preparar una entrega o publicación',
};

export function workspaceArtistChoices(value) {
  const discipline = typeof value?.discipline === 'string' && Object.prototype.hasOwnProperty.call(ARTIST_DISCIPLINES, value.discipline) ? value.discipline : '';
  const goal = typeof value?.goal === 'string' && Object.prototype.hasOwnProperty.call(ARTIST_GOALS, value.goal) ? value.goal : '';
  return discipline || goal ? { discipline, goal } : null;
}

export function artistExample(artist) {
  const choices = workspaceArtistChoices(artist);
  return ARTIST_DISCIPLINES[choices?.discipline || 'mixed'];
}

function artistTour(artist) {
  const { project, idea, next, steps } = artistExample(artist);
  const stages = [
    { id: 'artist-ideas', label: 'Ideas', title: 'Anota la idea al momento', text: `Anota «${idea.toLocaleLowerCase('es-MX')}» como una nota. Puedes decidir a qué obra pertenece cuando la retomes.`, example: [idea, 'Idea suelta'], idea },
    { id: 'artist-work', label: 'Obras', title: 'Tu obra, con su identidad', text: `Junta las notas y pendientes de «${project}» y apunta qué quieres hacer cuando vuelvas.`, example: [project, next], project, next },
    { id: 'artist-dates', label: 'Fechas', title: 'Paso a paso, hasta el estreno', text: 'Pon fechas a los pasos que faltan y encuéntralos en tu calendario.', example: ['Revisar materiales · jueves', 'Preparar entrega · viernes'], steps },
  ];
  const goal = workspaceArtistChoices(artist)?.goal;
  const first = stages.find(stage => stage.id === `artist-${goal}`);
  return first ? [first, ...stages.filter(stage => stage !== first)] : stages;
}

export function tourForProfile(profile, artist) {
  if (!isWorkspaceProfile(profile)) return [];
  if (SCHOOL_TOURS[profile]) return SCHOOL_TOURS[profile];
  if (profile === 'freelance') return artistTour(artist);
  return TOUR.map(({ text, ...stage }) => ({ ...stage, text: text(PROFILES[profile].example) }));
}

export const STEPS = ['hello', 'profile', 'tour', 'next'];
const ARTIST_STEPS = ['hello', 'profile', 'artist', 'tour', 'next'];
export const onboardingSteps = profile => profile === 'freelance' ? ARTIST_STEPS : STEPS;
export const isWorkspaceProfile = profile => typeof profile === 'string' && Object.prototype.hasOwnProperty.call(PROFILES, profile);

export const onboardingKey = userId => `gba-workspace-bienvenida:${userId || 'anonimo'}`;
export function readOnboarding(storage, userId) {
  try {
    const value = JSON.parse(storage?.getItem(onboardingKey(userId)) || 'null');
    const profiles = workspacePersonalProfiles(value?.personalProfiles, value?.profile);
    const artist = profiles.includes('freelance') ? workspaceArtistChoices(value?.artist) : null;
    return value && isWorkspaceProfile(value.profile) ? {
      profile: value.profile,
      done: value.done === true,
      ...(value.pendingSync === true && { pendingSync: true }),
      ...(value.preservePrimary === true && { preservePrimary: true }),
      ...(Array.isArray(value.personalProfiles) && { personalProfiles: profiles }),
      ...(artist && { artist }),
    } : null;
  } catch { return null; }
}
export function writeOnboarding(storage, userId, value) {
  try {
    if (!value) storage?.removeItem(onboardingKey(userId));
    else if (isWorkspaceProfile(value.profile)) {
      const profiles = workspacePersonalProfiles(value.personalProfiles, value.profile);
      const artist = profiles.includes('freelance') ? workspaceArtistChoices(value.artist) : null;
      storage?.setItem(onboardingKey(userId), JSON.stringify({ profile: value.profile, done: Boolean(value.done),
        ...(value.pendingSync && { pendingSync: true }), ...(value.preservePrimary && { preservePrimary: true }),
        ...(Array.isArray(value.personalProfiles) && { personalProfiles: profiles }), ...(artist && { artist }) }));
    }
  } catch { /* almacenamiento no disponible: la bienvenida sigue funcionando */ }
}
