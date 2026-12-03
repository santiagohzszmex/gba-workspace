// Workspace 1.8.5 · Bienvenida por pasos para quien todavía no pertenece a un equipo.
// El perfil elegido sólo adapta textos y se guarda en este dispositivo: guardarlo en la cuenta requiere la etapa 1 del
// plan de usuarios externos (datos de la cuenta GBA), que espera decisiones de Santiago.

export const PROFILES = {
  student: {
    label: 'Estudiante', tagline: 'Proyectos de clase, servicio social o tu primer equipo creativo.',
    example: 'tu proyecto de clase', who: 'tu profesor, profesora o quien coordina el proyecto',
    highlights: ['Ve en un solo lugar qué te toca y para cuándo.', 'Recibe comentarios claros en cada entrega.', 'Guarda un historial de tu trabajo aprobado.']
  },
  teacher: {
    label: 'Docente o escuela', tagline: 'Coordina los proyectos de tus grupos y revisa sus avances.',
    example: 'el proyecto de tu grupo', who: 'quien ya administra Workspace en tu escuela', space: 'tu grupo o escuela',
    highlights: ['Reparte el trabajo por equipos y áreas.', 'Revisa entregas y pide correcciones sin perder versiones.', 'Sigue las fechas límite de todo el grupo.']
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

export const STEPS = ['hello', 'profile', 'tour', 'next'];

export const onboardingKey = userId => `gba-workspace-bienvenida:${userId || 'anonimo'}`;
export function readOnboarding(storage, userId) {
  try {
    const value = JSON.parse(storage?.getItem(onboardingKey(userId)) || 'null');
    return value && PROFILES[value.profile] ? { profile: value.profile, done: value.done === true } : null;
  } catch { return null; }
}
export function writeOnboarding(storage, userId, value) {
  try {
    if (!value) storage?.removeItem(onboardingKey(userId));
    else if (PROFILES[value.profile]) storage?.setItem(onboardingKey(userId), JSON.stringify({ profile: value.profile, done: Boolean(value.done) }));
  } catch { /* almacenamiento no disponible: la bienvenida sigue funcionando */ }
}
