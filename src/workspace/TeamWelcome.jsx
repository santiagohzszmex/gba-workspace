import { StudioForm } from './Studios.jsx';
import { tr } from './i18n.mjs';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, CalendarDays, Check, Clapperboard, Clock, Copy, Dumbbell, Feather, Music, Palette, Plus, Presentation, RefreshCw, Shapes, Sparkles, Users } from 'lucide-react';
import { brandIcon64 } from './brandAssets';
import { BRAND, isGrana } from './brand.mjs';
import Nopalera, { PapelPicado, TINTES } from './Nopalera.jsx';
import ArtistIdCredential from './ArtistIdCredential';
import { ARTIST_DISCIPLINES, isPersonalProfile, isWorkspaceProfile, onboardingSteps, PROFILES, tourForProfile, readOnboarding, WELCOME_PROFILES, workspaceArtistChoices, writeOnboarding } from './onboardingModel.mjs';
import { CalendarScene, CaptureScene, CreateScene, DatesScene, HelloLoop, IdeasScene, LibraryScene, PlanScene, ReviewScene, WorkScene, WriteScene } from './WelcomeScenes.jsx';
import './onboarding.css';

// Bienvenida. Modelo para todos los perfiles: una idea por pantalla, poco texto y algo que se
// mueve o se puede probar. No promete funciones que aún no existen (crear un espacio propio).
// Cada cosa se dice una sola vez: el horario no se enseña aquí porque enseguida lo armas con tus respuestas (DaySetup), y al
// terminar el recorrido sigue directo tu GBA ID o tu espacio, sin una pantalla intermedia que repita el botón.
const ICONS = { student: CalendarDays, teacher: Presentation, freelance: Sparkles, studio: Users, company: Building2 };
const DISCIPLINE_ICONS = { music: Music, visual: Palette, audiovisual: Clapperboard, writing: Feather, mixed: Shapes };
const SCHOOL_SCENES = {
  student: {
    line: 'Llevar bata jueves', where: 'Química', seed: { title: 'Pagar la luz', subject: 'Casa', label: 'Mañana' },
    notes: 'Apuntes de fotosíntesis', draft: 'Biología · editado hoy',
  },
  teacher: {
    line: 'Calificar ensayos viernes', where: '3B', seed: { title: 'Preparar la guía del parcial', subject: '3C', label: 'Mañana' },
    notes: 'Guía del ensayo final', draft: 'Historia · 3B · editado hoy',
    dates: [['Examen parcial · 3C', 'mar 15'], ['Entrega de ensayos · 3B', 'vie 18'], ['Cierre de calificaciones', 'lun 21']],
  },
};
const HELLO_MOMENTS = [
  { icon: Plus, title: 'Anotado en segundos', text: 'Ensayo · Historia · viernes', tone: '#2f62d8' },
  { icon: Clock, title: 'Hoy tienes clase', text: 'Matemáticas · 12:30 · B-03', tone: '#13856e' },
  { icon: Dumbbell, title: 'Gimnasio', text: '2 de 3 esta semana', tone: '#b0234f' },
];
// En Grana cada perfil toma un tono de la cochinilla: rosa, carmín y morado (según el mordiente).
const GRANA_TONES = { student: TINTES.rosa.fondo, freelance: TINTES.carmin.fondo, studio: TINTES.morado.fondo };
const toneOf = key => (isGrana && GRANA_TONES[key]) || PROFILES[key]?.tone;
const GRANA_MOMENT_TONES = [TINTES.rosa.fondo, TINTES.morado.fondo, TINTES.carmin.fondo];
const helloMoments = isGrana ? HELLO_MOMENTS.map((moment, i) => ({ ...moment, tone: GRANA_MOMENT_TONES[i] })) : HELLO_MOMENTS;
const storage = () => {
  try { return window.localStorage; } catch { return null; }
};

function TourScene({ item, profile, active }) {
  const school = SCHOOL_SCENES[profile];
  switch (item.id) {
    case 'capture': return <CaptureScene active={active} line={school.line} where={school.where} seed={school.seed} />;
    case 'write': return <WriteScene active={active} title={school.notes} meta={school.draft} />;
    case 'calendar': return <CalendarScene rows={school.dates} />;
    case 'artist-ideas': return <IdeasScene active={active} idea={item.idea} seed="Luz de farol para la portada" />;
    case 'artist-work': return <WorkScene active={active} project={item.project} next={item.next} />;
    case 'artist-dates': return <DatesScene active={active} steps={item.steps} />;
    case 'plan': return <PlanScene active={active} />;
    case 'create': return <CreateScene />;
    case 'review': return <ReviewScene />;
    default: return <LibraryScene />;
  }
}

export default function TeamWelcome({ userId, handle, name, onRefresh, busy, initialStep, initialProfile, initialArtist, initialStage = 'plan', accountProfile, accountArtist, onProfileChange, onAccess, onPersonal, onCreateStudio }) {
  const saved = userId ? readOnboarding(storage(), userId) : null;
  const [profile, setProfile] = useState(isWorkspaceProfile(initialProfile) ? initialProfile : accountProfile || saved?.profile || '');
  const guest = Boolean(onAccess);
  // Quien ya entró con su cuenta no vuelve a ver el saludo: empieza por lo que falta saber.
  const steps = onboardingSteps(profile).filter(item => guest || item !== 'hello');
  // Sin cuenta, «next» es crear el GBA ID en su propia pantalla; al volver de ahí se regresa al recorrido.
  const [step, setStep] = useState(guest && initialStep === 'next' ? profile ? 'tour' : 'profile' : steps.includes(initialStep) ? initialStep : accountProfile || saved?.done ? 'next' : guest ? 'hello' : 'profile');
  const storedArtist = accountArtist === undefined ? saved?.artist : accountArtist;
  const [artist, setArtist] = useState(() => workspaceArtistChoices(initialArtist === undefined ? storedArtist : initialArtist));
  const [stage, setStage] = useState(initialStage);
  const [copied, setCopied] = useState(false);
  const heading = useRef(null), first = useRef(true), advance = useRef(null);
  const id = handle ? `@${String(handle).replace(/^@/, '')}` : '';
  const chosen = PROFILES[profile];
  const independent = profile === 'freelance';
  const personal = independent || isPersonalProfile(profile);
  const personalTitle = independent ? tr("Tu espacio creativo") : tr("Tu espacio personal");
  const tour = tourForProfile(profile, artist);
  // La etapa guardada puede ser de otro recorrido (el perfil cambió): entonces empieza por la primera.
  const current = tour.some(item => item.id === stage) ? stage : tour[0]?.id;
  const stageIndex = tour.findIndex(item => item.id === current);
  const lastStage = stageIndex === tour.length - 1;
  const index = steps.indexOf(step);
  const stepLabel = tr('Paso {step} de {total}', { step: index + 1, total: steps.length });
  const tone = profile ? toneOf(profile) : undefined;
  // El tinte sube por el telar conforme avanzas (como la marea de Ultramar).
  const progress = Math.max(0, index) + (step === 'tour' && tour.length ? (stageIndex + 1) / tour.length : 0);
  const tinte = 0.35 + 0.65 * Math.min(1, progress / Math.max(1, steps.length - 1));
  const festejo = isGrana && step === 'next' && personal;

  useEffect(() => { if (first.current) { first.current = false; return; } heading.current?.focus({ preventScroll: true }); }, [step, current]);
  useEffect(() => () => clearTimeout(advance.current), []);
  function go(next) {
    if (next === 'next' && userId && profile) {
      const choices = independent ? artist : null;
      if (onProfileChange) onProfileChange(profile, choices);
      else writeOnboarding(storage(), userId, { profile, artist: choices, done: true });
      if (personal && onPersonal) { onPersonal(profile); return; }
    }
    setStep(next);
  }
  // Elegir ya es avanzar: la tarjeta se marca y, un instante después, sigue la bienvenida.
  function pickProfile(key) {
    setProfile(key);
    setStage('');
    clearTimeout(advance.current);
    advance.current = setTimeout(() => setStep(key === 'freelance' ? 'artist' : 'tour'), 320);
  }
  function pickDiscipline(key) {
    setArtist(workspaceArtistChoices({ ...artist, discipline: key }));
    setStage('');
    clearTimeout(advance.current);
    advance.current = setTimeout(() => setStep('tour'), 320);
  }
  function restart() { if (userId && !onProfileChange) writeOnboarding(storage(), userId, null); setStage(''); setStep(chosen ? 'tour' : 'profile'); }
  const openAccess = (mode, at = step) => onAccess(mode, { profile, step: at, stage: current || stage, artist: independent ? artist : null });
  async function copy() {
    try { await navigator.clipboard.writeText(id); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  }
  function moveByKey(event, keys, currentKey, attribute) {
    const at = keys.indexOf(currentKey);
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!move) return;
    event.preventDefault();
    const next = keys[(at + move + keys.length) % keys.length];
    event.currentTarget.parentElement?.querySelector(`[${attribute}="${next}"]`)?.focus();
  }

  return <section className={isGrana ? 'gw-onboarding gw-ob-grana' : 'gw-onboarding'} data-step={step} data-profile={profile || undefined} style={tone ? { '--ob-tone': tone } : undefined} aria-labelledby="gw-ob-title">
    {isGrana ? <Nopalera tinte={tinte} tono={tone} /> : <div className="gw-ob-glow" aria-hidden="true" />}
    {festejo && <PapelPicado />}
    <div className="gw-ob-card">
      <header className="gw-ob-top">
        <span className="gw-ob-brand"><img src={brandIcon64} width="22" height="22" alt="" />{BRAND.name}</span>
        <ol className="gw-ob-progress" aria-label={stepLabel}>{steps.map((s, i) => <li key={s} data-state={i < index ? 'done' : i === index ? 'current' : undefined} />)}</ol>
        {onAccess ? <button type="button" className="gw-ob-skip" onClick={() => openAccess('login')}>{tr("Iniciar sesión")}</button>
          : ['artist', 'tour'].includes(step) && <button type="button" className="gw-ob-skip" onClick={() => go('next')}>{tr("Saltar introducción")}</button>}
      </header>

      {step === 'hello' && <div className="gw-ob-body gw-ob-hello" key="hello">
        <div className="gw-ob-copy">
          <h2 id="gw-ob-title" ref={heading} tabIndex={-1}><span className="gw-ob-wave-hand">{tr("Hola.")}</span><br />{tr("Tu día, en orden.")}</h2>
          <div className="gw-ob-actions"><button type="button" className="gw-ob-primary gw-ob-big" onClick={() => go('profile')}>{tr("Empezar")}<ArrowRight size={18} aria-hidden="true" /></button></div>
        </div>
        <HelloLoop moments={helloMoments} />
      </div>}

      {step === 'profile' && <div className="gw-ob-body" key="profile">
        <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>{!guest && name && <><span className="gw-ob-wave-hand">{tr('Hola, {name}.', { name })}</span><br /></>}{tr('¿Qué te trae a {name}?', { name: BRAND.name })}</h2>
        <div className="gw-ob-profiles" role="radiogroup" aria-labelledby="gw-ob-title">
          {WELCOME_PROFILES.map((key, i) => { const item = PROFILES[key]; const Icon = ICONS[key]; const on = profile === key; return <button type="button" role="radio" aria-checked={on} key={key} data-profile={key} tabIndex={on || (!WELCOME_PROFILES.includes(profile) && i === 0) ? 0 : -1} style={{ '--i': i, '--tile': toneOf(key) }} onClick={() => pickProfile(key)} onKeyDown={event => moveByKey(event, WELCOME_PROFILES, key, 'data-profile')}>
            <span className="gw-ob-icon"><Icon size={24} aria-hidden="true" /></span><strong>{tr(item.label)}</strong><span className="gw-ob-hint">{tr(item.hint)}</span>{on && <Check className="gw-ob-check" size={16} aria-hidden="true" />}
          </button>; })}
        </div>
        {guest && <div className="gw-ob-actions">
          <button type="button" className="gw-ob-back" onClick={() => go('hello')}><ArrowLeft size={16} aria-hidden="true" />{tr("Atrás")}</button>
        </div>}
      </div>}

      {step === 'artist' && <div className="gw-ob-body" key="artist">
        <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>{tr("¿Qué creas?")}</h2>
        <div className="gw-ob-disciplines" role="radiogroup" aria-labelledby="gw-ob-title">
          {Object.entries(ARTIST_DISCIPLINES).map(([key, item], i) => { const Icon = DISCIPLINE_ICONS[key]; const on = artist?.discipline === key; return <button type="button" role="radio" aria-checked={on} key={key} data-discipline={key} value={key} title={tr(item.label)} tabIndex={on || (!artist?.discipline && i === 0) ? 0 : -1} style={{ '--i': i }} onClick={() => pickDiscipline(key)} onKeyDown={event => moveByKey(event, Object.keys(ARTIST_DISCIPLINES), key, 'data-discipline')}>
            <span className="gw-ob-icon"><Icon size={26} aria-hidden="true" /></span><strong>{tr(item.short)}</strong>{on && <Check className="gw-ob-check" size={14} aria-hidden="true" />}
          </button>; })}
        </div>
        <div className="gw-ob-actions">
          <button type="button" className="gw-ob-back" onClick={() => go('profile')}><ArrowLeft size={16} aria-hidden="true" />{tr("Atrás")}</button>
          <button type="button" className="gw-ob-back" onClick={() => { setStage(''); go('tour'); }}>{tr("Omitir")}<ArrowRight size={16} aria-hidden="true" /></button>
        </div>
      </div>}

      {step === 'tour' && chosen && <div className="gw-ob-body gw-ob-tour" key="tour">
        <div className="gw-ob-tour-head">
          <span className="gw-ob-tag">{tr(chosen.label)}</span>
          <div className="gw-ob-stages" role="tablist" aria-label={tr("Etapas")}>
            {tour.map((item, i) => <button type="button" role="tab" key={item.id} id={`gw-ob-tab-${item.id}`} aria-selected={current === item.id} aria-controls={`gw-ob-stage-${item.id}`} data-state={i < stageIndex ? 'done' : undefined} onClick={() => setStage(item.id)}><span>{tr(item.label)}</span></button>)}
          </div>
        </div>
        <div className="gw-ob-stage-stack">{tour.map(item => <div className="gw-ob-stage" id={`gw-ob-stage-${item.id}`} role="tabpanel" aria-labelledby={`gw-ob-tab-${item.id}`} aria-hidden={current !== item.id || undefined} data-active={current === item.id} key={item.id}>
          {current === item.id ? <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>{tr(item.title)}</h2> : <h3>{tr(item.title)}</h3>}
          <TourScene item={item} profile={profile} active={current === item.id} />
        </div>)}
        </div>
        <div className="gw-ob-actions">
          <button type="button" className="gw-ob-back" onClick={() => stageIndex > 0 ? setStage(tour[stageIndex - 1].id) : go(independent ? 'artist' : 'profile')}><ArrowLeft size={16} aria-hidden="true" />{tr("Atrás")}</button>
          {!lastStage
            ? <button type="button" className="gw-ob-primary" onClick={() => setStage(tour[stageIndex + 1].id)}>{tr("Siguiente")}<ArrowRight size={16} aria-hidden="true" /></button>
            : <button type="button" className="gw-ob-primary" onClick={() => guest ? openAccess('register', 'next') : go('next')}>{guest ? tr("Crear mi GBA ID") : personal && onPersonal ? tr("Abrir mi espacio") : tr("Continuar")}<ArrowRight size={16} aria-hidden="true" /></button>}
        </div>
      </div>}

      {step === 'next' && personal && <div className="gw-ob-body gw-ob-finish" key="personal-next">
        <div>
          <p className="gw-ob-eyebrow">{tr("Perfil de")} {BRAND.name} · {tr(chosen.label)}</p>
          <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>{personalTitle}</h2>
          <p className="gw-ob-lead">{tr("Tu GBA ID está listo.")}</p>
          <div className="gw-ob-actions gw-ob-actions-start">{onPersonal && <button type="button" className="gw-ob-primary gw-ob-big" onClick={() => onPersonal(profile)}>{tr("Abrir mi espacio")}<ArrowRight size={18} aria-hidden="true" /></button>}<button type="button" className={onPersonal ? 'gw-ob-back' : 'gw-ob-primary'} onClick={() => { setStage(''); go('tour'); }}>{tr("Volver al ejemplo")}</button><button type="button" className="gw-ob-back" onClick={() => go('profile')}>{tr("Cambiar perfil")}</button></div>
          {id && <details className="gw-ob-student-invite"><summary>{tr("Tengo una invitación")}</summary>
            <p>{tr("Envía tu GBA ID a quien coordina el proyecto.")}</p>
            <div className="gw-ob-id"><div><span>{tr("Tu GBA ID")}</span><strong>{id}</strong></div><button type="button" onClick={copy} aria-live="polite">{copied ? tr("Copiado") : tr("Copiar")}</button></div>
            <button type="button" className="gw-ob-back" disabled={busy} onClick={onRefresh}><RefreshCw size={16} aria-hidden="true" />{tr("Comprobar invitación")}</button>
          </details>}
        </div>
        <div className="gw-ob-cred"><ArtistIdCredential handle={handle || ''} profile={tr(chosen.label)} /></div>
      </div>}

      {step === 'next' && !personal && <div className="gw-ob-body" key="next">
        <p className="gw-ob-eyebrow">{chosen ? `Tu siguiente paso · ${tr(chosen.label)}` : tr("Tu siguiente paso")}</p>
        {onCreateStudio ? <><h2 id="gw-ob-title" ref={heading} tabIndex={-1}>{tr('Ponle nombre a tu estudio')}</h2>
          <StudioForm button={tr('Crear estudio')} onSave={onCreateStudio} />
          <h3 className="st-join">{tr('¿Tu equipo ya está aquí?')}</h3></>
          : <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>{tr("Únete a tu equipo")}</h2>}
        {id && <div className="gw-ob-id"><div><span>{tr("Tu GBA ID")}</span><strong>{id}</strong></div><button type="button" onClick={copy} aria-live="polite">{copied ? <><Check size={15} aria-hidden="true" />{tr("Copiado")}</> : <><Copy size={15} aria-hidden="true" />{tr("Copiar")}</>}</button></div>}
        <ol className="gw-ob-steps">
          <li><strong>{tr("Comparte tu GBA ID")}</strong><span>Con {chosen?.who || 'quien dirige tu equipo o tu producción'}.</span></li>
          <li><strong>{tr("Espera la invitación")}</strong><span>{tr("Llega con tu cargo y tus producciones.")}</span></li>
          <li><strong>Actualiza {BRAND.name}</strong><span>{tr("Y empieza en «Inicio».")}</span></li>
        </ol>
        {chosen?.space && !onCreateStudio && <p className="gw-ob-aside">¿Un espacio propio para {chosen.space}? Por ahora los habilita GBA; todavía no se pueden crear desde aquí.</p>}
        <div className="gw-ob-actions">
          <button type="button" className="gw-ob-back" onClick={restart}><ArrowLeft size={16} aria-hidden="true" />{chosen ? tr("Ver la introducción otra vez") : tr("Ver la introducción")}</button>
          <button type="button" className="gw-ob-primary" disabled={busy} onClick={onRefresh}><RefreshCw size={16} aria-hidden="true" />{tr("Ya me invitaron, actualizar")}</button>
        </div>
        <p className="gw-ob-note">{tr("Una licencia de Sepia o de escritorio no te une a un equipo: para eso necesitas una invitación.")}</p>
        {onPersonal && <p className="gw-ob-aside">Mientras tanto, ya puedes usar <button type="button" className="gw-ob-inline" onClick={() => onPersonal()}>tu espacio personal</button>.</p>}
      </div>}
    </div>
  </section>;
}
