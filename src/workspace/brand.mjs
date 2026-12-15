/* global __WORKSPACE_BRAND__ */
// Nombre visible de la app. Lo interno (repo, tablas, identificador de escritorio, dominio) se queda como Workspace.
// La marca se decide al compilar (scripts/workspace-brand.mjs, Grana por defecto). Fuera de Vite (pruebas) dice Workspace.
const id = typeof __WORKSPACE_BRAND__ !== 'undefined' && __WORKSPACE_BRAND__ === 'grana' ? 'grana' : 'workspace';

export const BRAND = id === 'grana'
  ? { id, name: 'Grana', release: '2.0 Carmín' }
  : { id, name: 'Workspace', release: '' };

export const isGrana = BRAND.id === 'grana';
