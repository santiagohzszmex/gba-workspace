import React from 'react';
import ReactDOM from 'react-dom/client';
import { AuthProvider } from './context/AuthContext';
import WorkspaceEntry from './workspace/WorkspaceEntry';
import NewVersion from './workspace/NewVersion.jsx';
import { startWorkspacePwa } from './workspace/pwa.mjs';
import './index.css';
import './workspace/workspace.css';
import './workspace/workspaceMobile.css';
import './workspace/motion.css';
import { BRAND, isGrana } from './workspace/brand.mjs';

if (isGrana) import('./workspace/grana/grana.css');

// Workspace web (gba.software/workspace/web). Exige sesión de GBA ID y membresía en el servidor;
// a diferencia del escritorio, no pide licencia ni incluye el actualizador nativo.
startWorkspacePwa();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><AuthProvider productName={BRAND.name}><WorkspaceEntry /></AuthProvider><NewVersion /></React.StrictMode>
);
