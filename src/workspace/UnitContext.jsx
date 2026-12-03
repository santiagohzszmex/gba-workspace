import { createContext, useContext } from 'react';

// Workspace 1.8.5 · Nombre de la unidad (el equipo) para los textos de la interfaz, en vez de «GIMG» fijo.
export const UnitContext = createContext('');
export const useUnitName = () => useContext(UnitContext) || 'tu equipo';
