import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, Check, ClipboardCheck, Copy, FileText, GraduationCap, Layers, Library, MessageSquare, PenLine, Presentation, RefreshCw, Sparkles, Users } from 'lucide-react';
import workspaceIcon from '../../src-tauri/icons/64x64.png';
import { PROFILES, STEPS, TOUR, readOnboarding, writeOnboarding } from './onboardingModel.mjs';
import './onboarding.css';

// Workspace 1.8.5 · Bienvenida por pasos para quien entra con su GBA ID y todavía no pertenece a un equipo.
// No promete funciones que aún no existen (crear un espacio propio): eso depende de la etapa 2 del plan.
const ICONS = { student: GraduationCap, teacher: Presentation, freelance: Sparkles, studio: Users, company: Building2 };
const TOUR_ICONS = { plan: Layers, create: PenLine, review: ClipboardCheck, library: Library };
const storage = () => (typeof window === 'undefined' ? null : window.localStorage);

function TourScene({ stage }) {
  if (stage === 'plan') return <div className="gw-ob-scene" data-scene="plan" aria-hidden="true">
    {[['Investigación', 'Ana', 'vie 12'], ['Ilustración', 'Leo', 'lun 15'], ['Redacción', 'Mar', 'mié 17']].map(([area, who, date], i) => <div key={area} className="gw-ob-row" style={{ '--i': i }}><span className="gw-ob-dot" /><b>{area}</b><span className="gw-ob-chip">{who}</span><small>{date}</small></div>)}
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

export default function TeamWelcome({ userId, handle, name, onRefresh, busy, initialStep, initialProfile }) {
  const saved = readOnboarding(storage(), userId);
  const [step, setStep] = useState(STEPS.includes(initialStep) ? initialStep : saved?.done ? 'next' : 'hello');
  const [profile, setProfile] = useState(PROFILES[initialProfile] ? initialProfile : saved?.profile || '');
  const [stage, setStage] = useState('plan');
  const [copied, setCopied] = useState(false);
  const heading = useRef(null), first = useRef(true);
  const id = handle ? `@${String(handle).replace(/^@/, '')}` : '';
  const chosen = PROFILES[profile];
  const index = STEPS.indexOf(step);

  useEffect(() => { if (first.current) { first.current = false; return; } heading.current?.focus({ preventScroll: true }); }, [step]);
  function go(next) {
    if (next === 'next' && profile) writeOnboarding(storage(), userId, { profile, done: true });
    setStep(next);
  }
  function restart() { writeOnboarding(storage(), userId, null); setStage('plan'); setStep('hello'); }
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
        <span className="gw-ob-brand"><img src={workspaceIcon} width="22" height="22" alt="" />Workspace</span>
        <ol className="gw-ob-progress" aria-label={`Paso ${index + 1} de ${STEPS.length}`}>{STEPS.map((s, i) => <li key={s} data-state={i < index ? 'done' : i === index ? 'current' : undefined} />)}</ol>
        {step !== 'next' && <button type="button" className="gw-ob-skip" onClick={() => go('next')}>Saltar introducción</button>}
      </header>

      {step === 'hello' && <div className="gw-ob-body gw-ob-hello" key="hello">
        <div className="gw-ob-copy">
          <p className="gw-ob-eyebrow">Te damos la bienvenida</p>
          <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>{name ? `Hola, ${name}.` : 'Hola.'}<br />Aquí el trabajo creativo avanza en equipo.</h2>
          <p className="gw-ob-lead">Workspace reúne en un solo lugar lo que un equipo necesita para pasar de la idea a la publicación: quién hace qué, para cuándo, las entregas y su revisión.</p>
          <div className="gw-ob-actions"><button type="button" className="gw-ob-primary" onClick={() => go('profile')}>Empezar<ArrowRight size={16} aria-hidden="true" /></button></div>
        </div>
        <div className="gw-ob-stack" aria-hidden="true">
          <div className="gw-ob-float" style={{ '--i': 0 }}><PenLine size={15} /><b>Lo que te toca</b><small>Portada · vence el viernes</small></div>
          <div className="gw-ob-float" style={{ '--i': 1 }}><ClipboardCheck size={15} /><b>Espera tu revisión</b><small>Guion · versión 2</small></div>
          <div className="gw-ob-float" style={{ '--i': 2 }}><Library size={15} /><b>Biblioteca</b><small>12 referencias aprobadas</small></div>
        </div>
      </div>}

      {step === 'profile' && <div className="gw-ob-body" key="profile">
        <p className="gw-ob-eyebrow">Paso 2 de 4</p>
        <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>¿Qué te trae a Workspace?</h2>
        <p className="gw-ob-lead">Elige lo que más se parezca a ti. Así te mostramos ejemplos que te sirvan; puedes cambiarlo después.</p>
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
        <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>Así se trabaja en Workspace</h2>
        <ul className="gw-ob-highlights">{chosen.highlights.map((text, i) => <li key={text} style={{ '--i': i }}><Check size={15} aria-hidden="true" />{text}</li>)}</ul>
        <div className="gw-ob-tour">
          <div className="gw-ob-stages" role="tablist" aria-label="Etapas del trabajo">
            {TOUR.map(item => { const Icon = TOUR_ICONS[item.id]; return <button type="button" role="tab" key={item.id} id={`gw-ob-tab-${item.id}`} aria-selected={stage === item.id} aria-controls="gw-ob-stage" onClick={() => setStage(item.id)}><Icon size={16} aria-hidden="true" />{item.label}</button>; })}
          </div>
          <div className="gw-ob-stage" id="gw-ob-stage" role="tabpanel" aria-labelledby={`gw-ob-tab-${stage}`} key={stage}>
            <div><h3>{TOUR.find(item => item.id === stage).title}</h3><p>{TOUR.find(item => item.id === stage).text(chosen.example)}</p></div>
            <TourScene stage={stage} />
          </div>
        </div>
        <div className="gw-ob-actions">
          <button type="button" className="gw-ob-back" onClick={() => go('profile')}><ArrowLeft size={16} aria-hidden="true" />Atrás</button>
          {stage !== 'library'
            ? <button type="button" className="gw-ob-primary" onClick={() => setStage(TOUR[TOUR.findIndex(item => item.id === stage) + 1].id)}>Siguiente etapa<ArrowRight size={16} aria-hidden="true" /></button>
            : <button type="button" className="gw-ob-primary" onClick={() => go('next')}>Ver mi siguiente paso<ArrowRight size={16} aria-hidden="true" /></button>}
        </div>
      </div>}

      {step === 'next' && <div className="gw-ob-body" key="next">
        <p className="gw-ob-eyebrow">{chosen ? `Tu siguiente paso · ${chosen.label}` : 'Tu siguiente paso'}</p>
        <h2 id="gw-ob-title" ref={heading} tabIndex={-1}>Únete a tu equipo</h2>
        <p className="gw-ob-lead">En Workspace se entra por invitación: así cada persona ve sólo las producciones en las que participa.</p>
        {id && <div className="gw-ob-id"><div><span>Tu GBA ID</span><strong>{id}</strong></div><button type="button" onClick={copy} aria-live="polite">{copied ? <><Check size={15} aria-hidden="true" />Copiado</> : <><Copy size={15} aria-hidden="true" />Copiar</>}</button></div>}
        <ol className="gw-ob-steps">
          <li><strong>Comparte tu GBA ID</strong><span>Envíalo a {chosen?.who || 'la persona que dirige tu equipo o tu producción'}.</span></li>
          <li><strong>Espera la invitación</strong><span>Te incorporará con un cargo y los permisos para las producciones en las que vas a participar.</span></li>
          <li><strong>Actualiza Workspace</strong><span>Verás tus producciones. Cada una abre en «Inicio», con lo que te toca y dónde está cada cosa.</span></li>
        </ol>
        {chosen?.space && <p className="gw-ob-aside">¿Quieres un espacio propio para {chosen.space}? Por ahora, los espacios nuevos los habilita GBA; todavía no se pueden crear desde aquí.</p>}
        <div className="gw-ob-actions">
          <button type="button" className="gw-ob-back" onClick={restart}><ArrowLeft size={16} aria-hidden="true" />{chosen ? 'Ver la introducción otra vez' : 'Ver la introducción'}</button>
          <button type="button" className="gw-ob-primary" disabled={busy} onClick={onRefresh}><RefreshCw size={16} aria-hidden="true" />Ya me invitaron, actualizar</button>
        </div>
        <p className="gw-ob-note">Una licencia de Sepia o de escritorio te deja usar las apps, pero no te une a un equipo: para eso necesitas una invitación.</p>
      </div>}
    </div>
  </section>;
}
