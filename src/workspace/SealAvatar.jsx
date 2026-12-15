import React, { useMemo } from 'react';
import { SEAL_COLORS, seal, sealPaths } from './gbaSeal.mjs';
import { workspaceIdentityName } from '../auth/workspaceIdentity.mjs';

// La foto de perfil de una cuenta: el sello de su GBA ID, el mismo que se formó al escribir el nombre al crearla.
export default function SealAvatar({ name, size = 28 }) {
  const paths = useMemo(() => sealPaths(seal(workspaceIdentityName(name || ''))), [name]);
  return <span className="gw-seal-avatar" style={{ width: size, height: size }} aria-hidden="true">
    <svg viewBox="0 0 200 200" focusable="false">{paths.map((path, index) => <path key={SEAL_COLORS[index]} d={path} fill={SEAL_COLORS[index]} fillRule="evenodd" />)}</svg>
  </span>;
}
