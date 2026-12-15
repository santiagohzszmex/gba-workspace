import React, { useId } from 'react';
import './nopalera.css';

// Identidad de Grana en la entrada: de dónde sale su color. La cochinilla vive en el nopal; aplastada da la grana,
// y la grana tiñe el telar. Como el mar de Ultramar: sólo figuras dibujadas con código (sin imágenes), sólo en la
// entrada, y se mueve contigo (el tinte sube por el telar conforme avanzas). Es adorno: oculto a lectores.
// Los colores van aquí y no en el CSS para que el ajuste de marca no los cambie.

export const TINTES = {
  rosa: { fondo: '#c2466b', linea: '#f0b3c4' },
  carmin: { fondo: '#9b1b34', linea: '#d9707f' },
  morado: { fondo: '#5b2a52', linea: '#a87a9e' },
};
const CLARO = { fondo: '#ebb2c2', linea: '#fbe6ec' };
const TUNA = '#c0305f';

/** El tinte de cada perfil: estudiante rosa, artista carmín, estudio morado. */
export const tinteDe = tone => Object.values(TINTES).find(t => t.fondo === tone) || null;

// Greca escalonada de Mitla (Oaxaca, de donde es la grana): escalones que suben y rematan en gancho.
function Greca({ n, colores }) {
  const id = `greca${n}${useId().replace(/[^a-z0-9]/gi, '')}`;
  const u = [8, 10, 12][n];
  const ancho = 4 * u, alto = 3 * u;
  const trazo = `M0 ${2.5 * u} H${u} V${1.75 * u} H${1.75 * u} V${u} H${2.5 * u} V${0.5 * u} H${3.5 * u} V${1.5 * u} H${2.75 * u} V${u}`;
  return <div className={`np-franja np-franja-${n}`}>
    <svg width="2880" height="200" viewBox="0 0 2880 200" preserveAspectRatio="none">
      <defs><pattern id={id} width={ancho} height={alto} patternUnits="userSpaceOnUse">
        <rect width={ancho} height={alto} fill={colores.fondo} />
        <path d={trazo} fill="none" stroke={colores.linea} strokeWidth={u / 3.2} strokeLinecap="square" />
      </pattern></defs>
      <rect width="2880" height="200" fill={`url(#${id})`} />
      <rect width="2880" height="3" fill={colores.linea} />
    </svg>
  </div>;
}

function Nopal() {
  return <svg className="np-nopal" viewBox="0 0 240 300" width="240" height="300">
    <rect x="104" y="214" width="26" height="90" rx="8" fill="#4d7a3d" />
    <g className="np-penca np-penca-1"><ellipse cx="117" cy="190" rx="58" ry="84" fill="#5f8f4a" /></g>
    <g className="np-penca np-penca-2"><ellipse cx="196" cy="128" rx="38" ry="58" transform="rotate(28 196 128)" fill="#6f9e57" /></g>
    <g className="np-penca np-penca-3"><ellipse cx="46" cy="118" rx="34" ry="54" transform="rotate(-30 46 118)" fill="#6f9e57" /></g>
    <g fill={TUNA}>
      <ellipse className="np-tunita" cx="117" cy="100" rx="11" ry="14" />
      <ellipse className="np-tunita" cx="221" cy="76" rx="10" ry="13" />
      <ellipse className="np-tunita" cx="24" cy="70" rx="9" ry="12" />
    </g>
    <g fill="#3f6a31">{[[92, 150], [140, 168], [104, 222], [150, 236], [80, 200], [186, 116], [206, 150], [52, 104], [36, 140], [120, 130]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" />)}</g>
    {/* Cochinillas: los puntitos blancos (su cera) sobre las pencas. */}
    <g fill="#f6f1e8" stroke="#dcd2c2" strokeWidth="0.7">
      <circle cx="98" cy="178" r="4.6" /><circle cx="106" cy="184" r="3.6" /><circle cx="93" cy="186" r="3.2" />
      <circle cx="190" cy="134" r="4" /><circle cx="197" cy="140" r="3.2" /><circle cx="50" cy="124" r="3.6" />
    </g>
    {/* Una cochinilla aplastada: de ahí sale la grana. */}
    <path className="np-mancha" d="M132 200 q12 -8 20 4 q8 12 -6 17 q-15 4 -17 -9 z" fill="#9b1b34" />
    <circle cx="137" cy="205" r="4" fill="#f6f1e8" />
  </svg>;
}

export default function Nopalera({ tinte = 0.4, tono, compacta = false }) {
  const elegido = tinteDe(tono);
  const frente = elegido || TINTES.morado;
  const medio = frente === TINTES.carmin ? TINTES.morado : TINTES.carmin;
  return <div className={compacta ? 'np np-compacta' : 'np'} aria-hidden="true" style={{ '--tinte': Math.max(0, Math.min(1, tinte)) }}>
    <div className="np-tuna" style={{ background: TUNA }}><span /></div>
    <div className="np-planta"><Nopal /></div>
    <div className="np-telar"><Greca n={0} colores={CLARO} /><Greca n={1} colores={medio} /><Greca n={2} colores={frente} /></div>
  </div>;
}

// Papel picado: sólo para festejar (tu GBA ID está listo). Cae una vez y se mece.
const CORTE = 'M0 0 H60 V58 L54 66 L48 58 L42 66 L36 58 L30 66 L24 58 L18 66 L12 58 L6 66 L0 58 Z '
  + 'M30 12 L38 24 L30 36 L22 24 Z M12 14 h8 v8 h-8 Z M40 14 h8 v8 h-8 Z M12 34 h8 v8 h-8 Z M40 34 h8 v8 h-8 Z '
  + 'M26 44 h8 v6 h-8 Z M8 48 h6 v4 h-6 Z M46 48 h6 v4 h-6 Z';
export function PapelPicado() {
  const colores = [TINTES.rosa.fondo, TINTES.carmin.fondo, TINTES.morado.fondo, '#e9a23b'];
  return <div className="np-papel-picado" aria-hidden="true">
    <svg className="np-cordel" viewBox="0 0 1000 20" preserveAspectRatio="none"><path d="M0 4 Q500 22 1000 4" fill="none" stroke="#8a7a70" strokeWidth="1.4" /></svg>
    <div className="np-banderas">{Array.from({ length: 9 }, (_, i) => <svg key={i} className="np-bandera" viewBox="0 0 60 66" width="60" height="66" style={{ '--i': i, '--y': `${Math.round(Math.sin((i / 8) * Math.PI) * 9)}px` }}>
      <path d={CORTE} fill={colores[i % colores.length]} fillRule="evenodd" />
    </svg>)}</div>
  </div>;
}
