// El perfil adapta la experiencia de Workspace. Los cargos y permisos se gestionan por separado.

export const PROFILES = {
  student: {
    label: 'Estudiante', tagline: 'Anota tus tareas, ten tu horario a la mano y lleva tus calificaciones.',
    example: 'tu proyecto de clase', who: 'tu profesor, profesora o quien coordina el proyecto',
    highlights: ['Anota una tarea en una línea, en segundos.', 'Ten tu horario y tu próxima clase a la mano.', 'Ve cómo vas en cada materia.']
  },
  teacher: {
    label: 'Docente', tagline: 'Organiza tus clases, grupos, materiales y fechas.',
    example: 'tu próxima clase', who: 'quien coordina el proyecto compartido',
    highlights: ['Anota pendientes de cada grupo en segundos.', 'Ten tu horario de clases a la mano.', 'Prepara guías y materiales en tus documentos.']
  },
  freelance: {
    label: 'Creativo independiente', tagline: 'Ilustración, video, diseño o escritura por tu cuenta o por encargo.',
    example: 'un encargo', who: 'el equipo o cliente con el que vas a trabajar',
    highlights: ['Entrega tus archivos originales sin perder calidad.', 'Conversa con quien revisa justo en cada asignación.', 'Recibe cambios precisos: en el texto, en la imagen o en el momento exacto del video.']
  },
  studio: {
    label: 'Estudio o equipo creativo', tagline: 'Revistas, productoras, estudios de animación o de diseño.',
    example: 'su próxima revista, corto o colección', who: 'quien dirige tu equipo', space: 'tu estudio',
    highlights: ['Organiza publicaciones, videos y diseños con el mismo flujo.', 'Cada área revisa lo suyo; Dirección da el visto bueno final.', 'Permisos por cargo, con vencimiento y registro de cada cambio.']
  },
  company: {
    label: 'Empresa o marca', tagline: 'Coordina contenido con tu equipo y con colaboradores externos.',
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

export function tourForProfile(profile) {
  if (!isWorkspaceProfile(profile)) return [];
  if (SCHOOL_TOURS[profile]) return SCHOOL_TOURS[profile];
  return TOUR.map(({ text, ...stage }) => ({ ...stage, text: text(PROFILES[profile].example) }));
}

export const STEPS = ['hello', 'profile', 'tour', 'next'];
export const isWorkspaceProfile = profile => typeof profile === 'string' && Object.prototype.hasOwnProperty.call(PROFILES, profile);

export const onboardingKey = userId => `gba-workspace-bienvenida:${userId || 'anonimo'}`;
export function readOnboarding(storage, userId) {
  try {
    const value = JSON.parse(storage?.getItem(onboardingKey(userId)) || 'null');
    return value && isWorkspaceProfile(value.profile) ? {
      profile: value.profile,
      done: value.done === true,
      ...(value.pendingSync === true && { pendingSync: true }),
    } : null;
  } catch { return null; }
}
export function writeOnboarding(storage, userId, value) {
  try {
    if (!value) storage?.removeItem(onboardingKey(userId));
    else if (isWorkspaceProfile(value.profile)) storage?.setItem(onboardingKey(userId), JSON.stringify({ profile: value.profile, done: Boolean(value.done), ...(value.pendingSync && { pendingSync: true }) }));
  } catch { /* almacenamiento no disponible: la bienvenida sigue funcionando */ }
}
