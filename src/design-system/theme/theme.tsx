import React, { createContext, useContext } from 'react';
import { themes, type Colors, type Scheme } from '../tokens';

const SchemeContext = createContext<Scheme>('light');

export function ThemeProvider({ scheme, children }: { scheme: Scheme; children: React.ReactNode }) {
  return <SchemeContext.Provider value={scheme}>{children}</SchemeContext.Provider>;
}

export const useScheme = () => useContext(SchemeContext);
export const useColors = (): Colors => themes[useScheme()];

export type Themed<T> = (scheme: Scheme) => T;
export function themed<T>(build: (colors: Colors) => T): Themed<T> {
  const made: Partial<Record<Scheme, T>> = {};
  return (scheme) => (made[scheme] ??= build(themes[scheme]));
}
export const useThemed = <T,>(make: Themed<T>): T => make(useScheme());
