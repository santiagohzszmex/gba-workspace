import React, { useEffect, useState } from 'react';
import SaveNotice from './SaveNotice.jsx';
import { BRAND } from './brand.mjs';
import { tr } from './i18n.mjs';
import { packageHere, watchNewVersion } from './newVersion.mjs';

// Avisa cuando ya hay otra versión publicada. Nunca recarga sola: podrías estar escribiendo. Al tocar «Actualizar» espera un momento
// para que termine el guardado automático (hasta 0.9 s).
export default function NewVersion({ watch = watchNewVersion, reload = () => setTimeout(() => location.reload(), 1200) }) {
  const [show, setShow] = useState(false);
  useEffect(() => (watch !== watchNewVersion || packageHere() ? watch(() => setShow(true)) : undefined), [watch]);
  return <div className="gw gw-new-version"><SaveNotice message={show ? tr('Ya hay una versión nueva de {name}.', { name: BRAND.name }) : ''}
    action={{ label: tr('Actualizar'), run: reload }} onDismiss={() => setShow(false)} /></div>;
}
