import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider, type Scheme } from '../design-system';

export type AppearanceChoice = 'auto' | 'light' | 'dark';
export const APPEARANCE_CHOICES: readonly AppearanceChoice[] = ['auto', 'light', 'dark'];
const KEY = '@refugis_app_appearance';

const AppearanceContext = createContext<{ choice: AppearanceChoice; choose: (choice: AppearanceChoice) => void } | null>(null);
// Al web no hi és: allà el tema només el decideix l'app
const applyToSystem = (choice: AppearanceChoice) => Appearance.setColorScheme?.(choice);

/** Clar o fosc: com el mòbil o, si se n'ha triat un a Configuració, sempre aquell. La tria és del mòbil, no del compte. */
export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [choice, setChoice] = useState<AppearanceChoice | null>(null);
  useEffect(() => {
    void AsyncStorage.getItem(KEY).catch(() => null).then((saved) => {
      const stored = APPEARANCE_CHOICES.find((item) => item === saved) ?? 'auto';
      // El teclat i les finestres del sistema també l'han de seguir
      if (stored !== 'auto') applyToSystem(stored);
      setChoice(stored);
    });
  }, []);
  const value = useMemo(() => ({
    choice,
    choose: (next: AppearanceChoice) => {
      setChoice(next);
      applyToSystem(next);
      AsyncStorage.setItem(KEY, next).catch(() => undefined);
    },
  }), [choice]);
  // Fins que no se sap la tria no es pinta res: si no, es veuria un instant de l'altre mode
  if (!choice) return null;
  const wanted: Scheme = system === 'dark' ? 'dark' : 'light';
  return (
    <AppearanceContext.Provider value={value}>
      <ThemeProvider scheme={choice === 'auto' ? wanted : choice}>{children}</ThemeProvider>
    </AppearanceContext.Provider>
  );
}

export function useAppearance() {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error('useAppearance ha d’anar dins d’AppearanceProvider');
  return value;
}
