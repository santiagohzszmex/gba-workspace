import { createContext, useContext } from 'react';

// Lo único de Mentis que conoce el resto de Grana. Sin MentisHome alrededor (hoy, fuera de la demo) vale null y no hay widget.
export const Mentis = createContext(null);
export const useMentis = () => useContext(Mentis);
