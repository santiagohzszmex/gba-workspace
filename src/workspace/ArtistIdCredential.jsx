import { tr } from './i18n.mjs';
import React, { useEffect, useRef, useState } from 'react';
import { workspaceIdentityName } from '../auth/workspaceIdentity.mjs';
import { SEAL_COLORS as colors, seal, sealPaths } from './gbaSeal.mjs';


export default function ArtistIdCredential({ handle, profile }) {
  const name = workspaceIdentityName(handle);
  const figure = useRef(null);
  const [initialShape] = useState(() => seal(name));
  const currentShape = useRef(initialShape);

  useEffect(() => {
    const target = seal(name);
    const paint = shape => {
      currentShape.current = shape;
      sealPaths(shape).forEach((path, index) => figure.current?.children[index].setAttribute('d', path));
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) {
      paint(target);
      return;
    }
    const from = currentShape.current;
    const start = performance.now();
    let frame;
    function animate(now) {
      const elapsed = Math.min((now - start) / 340, 1);
      const eased = 1 - (1 - elapsed) ** 3;
      paint(target.map((value, i) => from[i] + (value - from[i]) * eased));
      if (elapsed < 1) frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [name]);

  return <div className="wa-artist-credential" aria-hidden="true">
    <span className="wa-artist-card-mark">GBA ID</span>
    <svg ref={figure} className="wa-artist-seal" viewBox="0 0 200 200" focusable="false">
      {sealPaths(initialShape).map((path, index) => <path key={colors[index]} d={path} fill={colors[index]} fillRule="evenodd" />)}
    </svg>
    <div className="wa-artist-card-owner">
      <strong>{name || tr("Tu nombre")}</strong>
      <span>{profile}</span>
    </div>
  </div>;
}
