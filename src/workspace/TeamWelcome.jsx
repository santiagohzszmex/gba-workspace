import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Award, Building2, CalendarDays, Check, ClipboardCheck, Clock, Copy, FileText, GraduationCap, Layers, Library, MessageSquare, PenLine, Plus, Presentation, RefreshCw, Sparkles, Users } from 'lucide-react';
import { brandIcon64 } from './brandAssets';
import { BRAND } from './brand.mjs';
import { isPersonalProfile, isWorkspaceProfile, PROFILES, STEPS, tourForProfile, readOnboarding, writeOnboarding } from './onboardingModel.mjs';
import './onboarding.css';

// Workspace 1.8.5 · Bienvenida por pasos para quien entra con su GBA ID y todavía no pertenece a un equipo.
// No promete funciones que aún no existen (crear un espacio propio): eso depende de la etapa 2 del plan.
const ICONS = { student: GraduationCap, teacher: Presentation, freelance: Sparkles, studio: Users, company: Building2 };
const TOUR_ICONS = { plan: Layers, create: PenLine, review: ClipboardCheck, library: Library, capture: Plus, schedule: Clock, write: FileText, grades: Award, calendar: CalendarDays };
const SCHOOL_SCENES = {
  student: {
    line: 'Ensayo #historia viernes', task: 'Ensayo', area: 'Historia', due: 'vie 18',
    schedule: [['Literatura', 'Lu · Mi · Vi', '9:00'], ['Matemáticas', 'Ma · Ju', '12:30'], ['Historia', 'Lu · Mi', '14:00']],
    notes: 'Apuntes de fotosíntesis', draft: 'Biología · editado hoy',
    grades: [['Biología', '9.2'], ['Literatura', '9.5'], ['Matemáticas', '8.4']],
  },
  teacher: {
    line: 'Calificar ensayos #3B viernes', task: 'Calificar ensayos', area: '3B', due: 'vie 18',
    schedule: [['Historia · 3B', 'Lu · Mi', '8:00'], ['Historia · 3C', 'Ma · Ju', '10:00'], ['Taller de lectura', 'Vi', '12:00']],
    notes: 'Guía del ensayo final', draft: 'Historia · 3B · editado hoy',
    dates: [['Examen parcial · 3C', 'mar 15'], ['Entrega de ensayos · 3B', 'vie 18'], ['Cierre de calificaciones', 'lun 21']],
  },
};
const storage = () => {
  try { return window.localStorage; } catch { return null; }
};

function TourScene({ stage, profile }) {
  const school = SCHOOL_SCENES[profile];
  if (stage === 'capture') return <div className="gw-ob-scene" data-scene="capture" aria-hidden="true">
    <div className="gw-ob-line"><Plus size={15} />{school.line}<span className="gw-ob-caret" /></div>
    <div className="gw-ob-row" style={{ '--i': 1 }}><span className="gw-ob-dot" /><b>{school.task}</b><span className="gw-ob-chip">{school.area}</span><small>{school.due}</small></div>
  </div>;
  if (stage === 'schedule') return <div className="gw-ob-scene" data-scene="schedule" aria-hidden="true">
    {school.schedule.map(([name, days, at], i) => <div key={name} className="gw-ob-row" style={{ '--i': i }}><span className="gw-ob-time">{at}</span><b>{name}</b><small>{days}</small></div>)}
  </div>;
  if (stage === 'write') return <div className="gw-ob-scene" data-scene="write" aria-hidden="true">
    <div className="gw-ob-doc"><FileText size={16} /><i /><i /><i className="short" /></div>
    <div className="gw-ob-row" style={{ '--i': 1 }}><FileText size={14} /><b>{school.notes}</b><small>{school.draft}</small></div>
  </div>;
  if (stage === 'grades') return <div className="gw-ob-scene" data-scene="grades" aria-hidden="true">
    {school.grades.map(([name, avg], i) => <div key={name} className="gw-ob-row" style={{ '--i': i }}><span className="gw-ob-dot" /><b>{name}</b><small><strong>{avg}</strong> de 10</small></div>)}
  </div>;
  if (stage === 'calendar') return <div className="gw-ob-scene" data-scene="calendar" aria-hidden="true">
    {school.dates.map(([title, date], i) => <div key={title} className="gw-ob-row" style={{ '--i': i }}><span className="gw-ob-dot" /><b>{title}</b><small>{date}</small></div>)}
  </div>;
  if (stage === 'plan') return <div className="gw-ob-scene" data-scene="plan" aria-hidden="true">
    {[['Investigación', 'vie 12', 'Ana'], ['Ilustración', 'lun 15', 'Leo'], ['Redacción', 'mié 17', 'Mar']].map(([title, date, who], i) => <div key={title} className="gw-ob-row" style={{ '--i': i }}><span className="gw-ob-dot" /><b>{title}</b><span className="gw-ob-chip">{who}</span><small>{date}</small></div>)}
  </div>;
  if (stage === 'create') return <div className="gw-ob-scene" data-scene="create" aria-hidden="true">
    <div className="gw-ob-doc"><FileText size={16} /><i /><i /><i className="short" /></div>
    <div className="gw-ob-bubble" style={{ '--i': 1 }}><MessageSquare size={13} />¿Uso la paleta de otoño?</div>
    <div className="gw-ob-bubble mine" style={{ '--i': 2 }}>Sí, la que está en la Biblioteca.</div>
  </div>;
  if (stage === 'review') return <div className="gw-ob-scene" data-scene="review" aria-hidden="true">
    <div className="gw-ob-versions">{['Versión 1', 'Versión 2', 'Versión 3'].map((v, i) => <span key={v} style={{ '--i': i }} data-current={i === 2 || undefined}>{v}</span>)}</div>
    <div className="gw-ob-comment" style={{ '--i': 3 }}>«Ajusta el título de la portada.»</div>
    <div className="gw-ob-approve" style={{ '--i': 4 }}><Check size={14} />Aprobada por el área</div>
  </div>;
  return <div className="gw-ob-scene" data-scene="library" aria-hidden="true">
    {['Concepto', 'Paleta', 'Portada', 'Texto final', 'Guion', 'Render'].map((t, i) => <div key={t} className="gw-ob-file" style={{ '--i': i }}><FileText size={15} /><span>{t}</span></div>)}
  </div>;
}

export default function TeamWelcome({ userId, handle, name, onRefresh, busy, initialStep, initialProfile, initialStage = 'plan', accountProfile, onProfileChange, onAccess, onPersonal }) {
  const saved = userId ? readOnboarding(storage(), userId) : null;
  const [step, setStep] = useState(STEPS.includes(initialStep) ? initialStep : accountProfile || saved?.done ? 'next' : 'hello');
  const [profile, setProfile] = useState(isWorkspaceProfile(initialProfile) ? initialProfile : accountProfile || saved?.profile || '');
  const [stage, setStage] = useState(initialStage);
  const [copied, setCopied] = useState(false);
  const heading = useRef(null), first = useRef(true);
  const id = handle ? `@${String(handle).replace(/^@/, '')}` : '';
  const chosen = PROFILES[profile];
  const student = profile === 'student';
  const personal = isPersonalProfile(profile);
  const personalTitle = 'Tu espacio personal';
  const tour = tourForProfile(profile);
  // La etapa guardada puede ser de otro recorrido (el perfil cambió): entonces empieza por la primera.
  const current = tour.some(item => item.id === stage) ? stage : tour[0]?.id;
  const stageIndex = tour.findIndex(item => item.id === current);
  const lastStage = stageIndex === tour.length - 1;
  const index = STEPS.indexOf(step);

  useEffect(() => { if (first.current) { first.current = false; return; } heading.current?.focus({ preventScroll: true }); }, [step]);
  function go(next) {
    if (next === 'next' && userId && profile) {
      if (onProfileChange) onProfileChange(profile);
      else writeOnboarding(storage(), userId, { profile, done: true });
    }
    setStep(next);
  }
  function restart() { if (userId && !onProfileChange) writeOnboarding(storage(), userId, null); setStage(''); setStep('hello'); }
  const openAccess = mode => onAccess(mode, { profile, step, stage });
  async function copy() {
    try { await navigator.clipboard.writeText(id); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  }
  function pickByKey(event, current) {
    const keys = Object.keys(PROFILES), at = keys.indexOf(current);
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!move) return;
    event.preventDefault();
    const next = keys[(at + move + keys.length) % keys.length];
    setProfile(next);
    event.currentTarget.parentElement?.querySelector(`[data-profile="${next}"]`)?.focus();
  }

  return <section className="gw-onboarding" data-step={step} aria-labelledby="gw-ob-title">
    <div className="gw-ob-glow" aria-hidden="true" />
    <div className="gw-ob-card">
      <header className="gw-ob-top">
        <span className="gw-ob-brand"><img src={brandIcon64} width="22" height="22" alt="" />{BRAND.name}</span>
        <ol className="gw-ob-progress" aria-label={`Paso ${index + 1} de ${STEPS.length}`}>{STEPS.map((s, i) => <li key={s} data-state={i < index ? 'done' : i === index ? 'current' : undefined} />)}</ol>
        {onAccess ? <button type="button" className="gw-ob-skip" onClick={() => openAccess('login')}>Iniciar sesión</button>
          : step !== 'next' && <button type="button" className="gw-ob-skip" onClick={() => go('next')}>Saltar introducción</button>}
      </header>

      {step === 'hello' && <div className="gw-ob-body gw-ob-hello" key="hello">
        <div className="gw-ob-copy">
          <p className="gw-ob-eyebrow">Te damos la bienvenida</p>
          <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>{name ? `Hola, ${name}.` : 'Hola.'}<br />Tus clases y tus tareas, en orden.</h2>
          <p className="gw-ob-lead">Anota una tarea en segundos, ten tu horario a la mano y escribe tus trabajos, todo en un solo lugar.</p>
          <div className="gw-ob-actions"><button type="button" className="gw-ob-primary" onClick={() => go('profile')}>Empezar<ArrowRight size={16} aria-hidden="true" /></button></div>
          <p className="gw-ob-note">Para estudiantes y docentes. También para estudios y equipos creativos.</p>
        </div>
        <div className="gw-ob-stack" aria-hidden="true">
          <div className="gw-ob-float" style={{ '--i': 0 }}><Plus size={15} /><b>Anotado en segundos</b><small>Ensayo · Historia · viernes</small></div>
          <div className="gw-ob-float" style={{ '--i': 1 }}><Clock size={15} /><b>Hoy tienes clase</b><small>Matemáticas · 12:30 · B-03</small></div>
          <div className="gw-ob-float" style={{ '--i': 2 }}><Award size={15} /><b>Promedio de Biología</b><small>9.2 de 10</small></div>
        </div>
      </div>}

      {step === 'profile' && <div className="gw-ob-body" key="profile">
        <p className="gw-ob-eyebrow">Paso 2 de 4</p>
        <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>¿Qué te trae a {BRAND.name}?</h2>
        <p className="gw-ob-lead">{onAccess ? 'Elige el perfil que mejor describa lo que quieres hacer. Se guardará con tu GBA ID cuando completes el registro.' : `Elige el perfil que mejor describa lo que quieres hacer en ${BRAND.name}.`}</p>
        <div className="gw-ob-profiles" role="radiogroup" aria-labelledby="gw-ob-title">
          {Object.entries(PROFILES).map(([key, item], i) => { const Icon = ICONS[key]; const on = profile === key; return <button type="button" role="radio" aria-checked={on} key={key} data-profile={key} tabIndex={on || (!profile && i === 0) ? 0 : -1} style={{ '--i': i }} onClick={() => setProfile(key)} onKeyDown={event => pickByKey(event, profile || key)}>
            <span className="gw-ob-icon"><Icon size={22} aria-hidden="true" /></span><strong>{item.label}</strong><span>{item.tagline}</span>{on && <Check className="gw-ob-check" size={16} aria-hidden="true" />}
          </button>; })}
        </div>
        <div className="gw-ob-actions">
          <button type="button" className="gw-ob-back" onClick={() => go('hello')}><ArrowLeft size={16} aria-hidden="true" />Atrás</button>
          <button type="button" className="gw-ob-primary" disabled={!profile} onClick={() => go('tour')}>Continuar<ArrowRight size={16} aria-hidden="true" /></button>
        </div>
      </div>}

      {step === 'tour' && chosen && <div className="gw-ob-body" key="tour">
        <p className="gw-ob-eyebrow">Paso 3 de 4 · {chosen.label}</p>
        <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>Así se trabaja en {BRAND.name}</h2>
        <ul className="gw-ob-highlights">{chosen.highlights.map((text, i) => <li key={text} style={{ '--i': i }}><Check size={15} aria-hidden="true" />{text}</li>)}</ul>
        <div className="gw-ob-tour">
          <div className="gw-ob-stages" role="tablist" aria-label="Etapas del trabajo">
            {tour.map(item => { const Icon = TOUR_ICONS[item.id]; return <button type="button" role="tab" key={item.id} id={`gw-ob-tab-${item.id}`} aria-selected={current === item.id} aria-controls={`gw-ob-stage-${item.id}`} onClick={() => setStage(item.id)}><Icon size={16} aria-hidden="true" />{item.label}</button>; })}
          </div>
          <div className="gw-ob-stage-stack">{tour.map(item => <div className="gw-ob-stage" id={`gw-ob-stage-${item.id}`} role="tabpanel" aria-labelledby={`gw-ob-tab-${item.id}`} aria-hidden={current !== item.id || undefined} data-active={current === item.id} key={item.id}>
            <div><h3>{item.title}</h3><p>{item.text}</p></div>
            <TourScene stage={item.id} profile={profile} />
          </div>)}
          </div>
        </div>
        <div className="gw-ob-actions">
          <button type="button" className="gw-ob-back" onClick={() => go('profile')}><ArrowLeft size={16} aria-hidden="true" />Atrás</button>
          {!lastStage
            ? <button type="button" className="gw-ob-primary" onClick={() => setStage(tour[stageIndex + 1].id)}>Siguiente etapa<ArrowRight size={16} aria-hidden="true" /></button>
            : <button type="button" className="gw-ob-primary" onClick={() => go('next')}>Ver mi siguiente paso<ArrowRight size={16} aria-hidden="true" /></button>}
        </div>
      </div>}

      {step === 'next' && onAccess && <div className="gw-ob-body" key="access">
        <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>{personal ? personalTitle : 'Continúa con tu GBA ID'}</h2>
        <p className="gw-ob-lead">{personal ? `Con tu GBA ID tienes tu espacio personal en ${BRAND.name}: tareas, horario, documentos y calendario, sólo para ti. Crea tu cuenta desde aquí.` : `Crea tu cuenta para ${BRAND.name} y los demás productos de GBA, o entra con el GBA ID que ya tienes.`}</p>
        <div className="gw-ob-actions gw-ob-actions-start">
          <button type="button" className="gw-ob-primary" onClick={() => openAccess('register')}>Crear GBA ID<ArrowRight size={16} aria-hidden="true" /></button>
          <button type="button" className="gw-ob-back" onClick={() => go(profile ? 'tour' : 'hello')}><ArrowLeft size={16} aria-hidden="true" />Atrás</button>
        </div>
      </div>}

      {step === 'next' && !onAccess && personal && <div className="gw-ob-body" key="personal-next">
        <p className="gw-ob-eyebrow">Perfil de {BRAND.name} · {chosen.label}</p>
        <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>{personalTitle}</h2>
        <p className="gw-ob-lead">{onPersonal ? student ? 'Tu GBA ID está listo. Tu espacio personal ya te espera: arma tu semestre con tus materias y su horario, y anota tu primera tarea.' : 'Tu GBA ID está listo. Tu espacio personal ya te espera: registra tus clases y su horario, y anota tu primer pendiente.' : 'Tu GBA ID está listo.'}</p>
        <div className="gw-ob-actions gw-ob-actions-start">{onPersonal && <button type="button" className="gw-ob-primary" onClick={onPersonal}>Abrir mi espacio<ArrowRight size={16} aria-hidden="true" /></button>}<button type="button" className={onPersonal ? 'gw-ob-back' : 'gw-ob-primary'} onClick={() => {setStage('');go('tour');}}>Volver al ejemplo</button><button type="button" className="gw-ob-back" onClick={() => go('profile')}>Cambiar perfil</button></div>
        {id && <details className="gw-ob-student-invite"><summary>Tengo una invitación</summary>
          <p>Si vas a participar en un proyecto compartido, puedes enviar tu GBA ID a quien lo coordina.</p>
          <div className="gw-ob-id"><div><span>Tu GBA ID</span><strong>{id}</strong></div><button type="button" onClick={copy} aria-live="polite">{copied ? 'Copiado' : 'Copiar'}</button></div>
          <button type="button" className="gw-ob-back" disabled={busy} onClick={onRefresh}><RefreshCw size={16} aria-hidden="true" />Comprobar invitación</button>
        </details>}
      </div>}

      {step === 'next' && !onAccess && !personal && <div className="gw-ob-body" key="next">
        <p className="gw-ob-eyebrow">{chosen ? `Tu siguiente paso · ${chosen.label}` : 'Tu siguiente paso'}</p>
        <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>Únete a tu equipo</h2>
        <p className="gw-ob-lead">En {BRAND.name} se entra por invitación: así cada persona ve sólo las producciones en las que participa.</p>
        {id && <div className="gw-ob-id"><div><span>Tu GBA ID</span><strong>{id}</strong></div><button type="button" onClick={copy} aria-live="polite">{copied ? <><Check size={15} aria-hidden="true" />Copiado</> : <><Copy size={15} aria-hidden="true" />Copiar</>}</button></div>}
        <ol className="gw-ob-steps">
          <li><strong>Comparte tu GBA ID</strong><span>Envíalo a {chosen?.who || 'la persona que dirige tu equipo o tu producción'}.</span></li>
          <li><strong>Espera la invitación</strong><span>Te incorporará con un cargo y los permisos para las producciones en las que vas a participar.</span></li>
          <li><strong>Actualiza {BRAND.name}</strong><span>Verás tus producciones. Cada una abre en «Inicio», con lo que te toca y dónde está cada cosa.</span></li>
        </ol>
        {chosen?.space && <p className="gw-ob-aside">¿Quieres un espacio propio para {chosen.space}? Por ahora, los espacios nuevos los habilita GBA; todavía no se pueden crear desde aquí.</p>}
        <div className="gw-ob-actions">
          <button type="button" className="gw-ob-back" onClick={restart}><ArrowLeft size={16} aria-hidden="true" />{chosen ? 'Ver la introducción otra vez' : 'Ver la introducción'}</button>
          <button type="button" className="gw-ob-primary" disabled={busy} onClick={onRefresh}><RefreshCw size={16} aria-hidden="true" />Ya me invitaron, actualizar</button>
        </div>
        <p className="gw-ob-note">Una licencia de Sepia o de escritorio te deja usar las apps, pero no te une a un equipo: para eso necesitas una invitación.</p>
        {onPersonal && <p className="gw-ob-aside">Mientras llega tu invitación, ya puedes usar <button type="button" className="gw-ob-inline" onClick={onPersonal}>tu espacio personal</button> para tus propias tareas y documentos.</p>}
      </div>}
    </div>
  </section>;
}
