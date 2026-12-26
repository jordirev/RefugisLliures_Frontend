import React, { createContext, useContext } from 'react';
import { themes, type Colors, type Scheme } from '../tokens';

const SchemeContext = createContext<Scheme>('light');

/** Diu a tota l'app si és de dia o de nit. En canviar, les pantalles es pinten de nou sense perdre res del que tenen a mig fer. */
export function ThemeProvider({ scheme, children }: { scheme: Scheme; children: React.ReactNode }) {
  return <SchemeContext.Provider value={scheme}>{children}</SchemeContext.Provider>;
}

export const useScheme = () => useContext(SchemeContext);
export const useColors = (): Colors => themes[useScheme()];

/** Estils (o qualsevol taula) que depenen dels colors. Es calculen un sol cop per mode. */
export type Themed<T> = (scheme: Scheme) => T;
export function themed<T>(build: (colors: Colors) => T): Themed<T> {
  const made: Partial<Record<Scheme, T>> = {};
  return (scheme) => (made[scheme] ??= build(themes[scheme]));
}
export const useThemed = <T,>(make: Themed<T>): T => make(useScheme());
