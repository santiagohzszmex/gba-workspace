// El perfil adapta la experiencia de Workspace. Los cargos y permisos se gestionan por separado.

export const PROFILES = {
  student: {
    label: 'Estudiante', tagline: 'Organiza tus apuntes, entregas y proyectos de clase.',
    example: 'tu proyecto de clase', who: 'tu profesor, profesora o quien coordina el proyecto',
    highlights: ['Ten tus fechas en un calendario.', 'Escribe y reúne tus documentos.', 'Lleva el control de tus avances.']
  },
  teacher: {
    label: 'Docente', tagline: 'Organiza tus clases, materiales y fechas.',
    example: 'tu próxima clase', who: 'quien coordina el proyecto compartido',
    highlights: ['Planea tus clases en el calendario.', 'Prepara instrucciones y materiales.', 'Reúne tus apuntes y documentos.']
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

const STUDENT_TOUR = {
  plan: { title: 'Organiza tus fechas', text: 'Pon en el calendario tus entregas y el tiempo que quieres dedicarle a tu proyecto de clase.' },
  create: { title: 'Crea tus documentos', text: 'Escribe apuntes, esquemas y borradores en el mismo lugar donde organizas tu proyecto.' },
  review: { title: 'Revisa tu avance', text: 'Vuelve a leer tu borrador, anota qué falta y guarda la versión que vas a entregar.' },
  library: { title: 'Encuentra lo que guardaste', text: 'Vuelve a tus apuntes, fuentes y entregas desde la Biblioteca de tu proyecto.' },
};

const TEACHER_TOUR = {
  plan: { title: 'Organiza tus próximas clases', text: 'Reserva fechas para preparar actividades, revisar materiales y actualizar tus apuntes.' },
  create: { title: 'Escribe tus materiales', text: 'Prepara instrucciones, guías y ejercicios en tus documentos personales.' },
  review: { title: 'Revisa lo que preparaste', text: 'Vuelve a tus borradores y actualízalos antes de compartirlos con tus estudiantes.' },
  library: { title: 'Retoma tus materiales', text: 'Encuentra tus guías, apuntes y actividades cuando vuelvas a necesitarlos.' },
};

export const isPersonalProfile = profile => profile === 'student' || profile === 'teacher';

export function tourForProfile(profile) {
  if (!isWorkspaceProfile(profile)) return [];
  const personalTour = profile === 'student' ? STUDENT_TOUR : profile === 'teacher' ? TEACHER_TOUR : null;
  return TOUR.map(({ text, ...stage }) => personalTour ? { ...stage, ...personalTour[stage.id] } : { ...stage, text: text(PROFILES[profile].example) });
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
