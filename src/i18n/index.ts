import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, NativeModules } from 'react-native';

// Import translations
import ca from './locales/ca.json';
import es from './locales/es.json';
import en from './locales/en.json';
import fr from './locales/fr.json';
import eu from './locales/eu.json';
import gl from './locales/gl.json';
import oc from './locales/oc.json';
import pt from './locales/pt.json';

// Idiomes de l'app, en l'ordre en què s'ensenyen: alfabètic, pel nom que es veu. L'aranès és `oc`, el codi de l'occità
export const LANGUAGES = {
  oc: { name: 'Aranés', nativeName: 'Aranés' },
  ca: { name: 'Català', nativeName: 'Català' },
  en: { name: 'English', nativeName: 'English' },
  es: { name: 'Español', nativeName: 'Español' },
  eu: { name: 'Euskara', nativeName: 'Euskara' },
  fr: { name: 'Français', nativeName: 'Français' },
  gl: { name: 'Galego', nativeName: 'Galego' },
  pt: { name: 'Português', nativeName: 'Português' },
} as const;

export type LanguageCode = keyof typeof LANGUAGES;

const LANGUAGE_STORAGE_KEY = '@refugis_app_language';

// Get device language
const getDeviceLanguage = (): LanguageCode => {
  let deviceLanguage = 'ca'; // Default to Catalan
  
  try {
    if (Platform.OS === 'ios') {
      deviceLanguage =
        NativeModules.SettingsManager?.settings?.AppleLocale ||
        NativeModules.SettingsManager?.settings?.AppleLanguages?.[0] ||
        'ca';
    } else if (Platform.OS === 'android') {
      deviceLanguage = NativeModules.I18nManager?.localeIdentifier || 'ca';
    }
    
    // Extract language code (e.g., 'ca_ES' -> 'ca')
    const languageCode = deviceLanguage.split(/[-_]/)[0].toLowerCase();
    
    // Return if supported, otherwise default to Catalan
    return (Object.keys(LANGUAGES).includes(languageCode) 
      ? languageCode 
      : 'ca') as LanguageCode;
  } catch (error) {
    console.warn('Error getting device language:', error);
    return 'ca';
  }
};

/**
 * Singular o plural, sense `Intl.PluralRules`: el motor d'Android (Hermes) no el té. Els vuit idiomes només tenen
 * aquestes dues formes, i el zero va en plural a tots menys en francès («0 refuge»).
 */
const pluralRule = (code: string) => ({
  select: (count: number) => (count === 1 || (code.startsWith('fr') && count >= 0 && count < 2) ? 'one' : 'other'),
  resolvedOptions: () => ({ pluralCategories: ['one', 'other'] }),
});

// Initialize i18next
const initI18n = async () => {
  let savedLanguage: string | null = null;
  
  try {
    savedLanguage = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch (error) {
    console.warn('Error loading saved language:', error);
  }

  const initialLanguage = savedLanguage || getDeviceLanguage();

  await i18n
    .use(initReactI18next)
    .init({
      compatibilityJSON: 'v4', // Important for React Native
      resources: {
        ca: { translation: ca },
        es: { translation: es },
        en: { translation: en },
        fr: { translation: fr },
        eu: { translation: eu },
        gl: { translation: gl },
        oc: { translation: oc },
        pt: { translation: pt },
      },
      lng: initialLanguage,
      fallbackLng: 'ca',
      interpolation: {
        escapeValue: false, // React already escapes
      },
      react: {
        useSuspense: false, // Important for React Native
      },
    });

  i18n.services.pluralResolver.getRule = pluralRule;

  return i18n;
};

// Function to change language
export const changeLanguage = async (language: LanguageCode) => {
  try {
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    await i18n.changeLanguage(language);
  } catch (error) {
    console.error('Error changing language:', error);
    // Even if storage fails, change the language in memory
    await i18n.changeLanguage(language);
  }
};

/**
 * Idioma triat en aquest telèfon que el compte encara no té: el servidor no ha respost, o encara no coneix l'idioma.
 * Mentre hi és, mana per sobre del que digui el compte.
 */
const PENDING_LANGUAGE_KEY = '@refugis_app_language_pending';

export const keepLanguageChoice = (language: LanguageCode) => AsyncStorage.setItem(PENDING_LANGUAGE_KEY, language).catch(() => undefined);
export const forgetLanguageChoice = () => AsyncStorage.removeItem(PENDING_LANGUAGE_KEY).catch(() => undefined);

/** Posa l'idioma del compte, tret que se n'hagi triat un altre aquí: llavors el torna, perquè es desi al compte. */
export const applyAccountLanguage = async (accountLanguage?: string | null): Promise<LanguageCode | null> => {
  const account = accountLanguage?.toLowerCase();
  const pending = (await AsyncStorage.getItem(PENDING_LANGUAGE_KEY).catch(() => null)) as LanguageCode | null;
  if (pending && pending !== account) return pending;
  if (pending) await forgetLanguageChoice();
  if (account && account in LANGUAGES) await changeLanguage(account as LanguageCode);
  return null;
};

// Function to get current language
export const getCurrentLanguage = (): LanguageCode => {
  return i18n.language as LanguageCode;
};

// Initialize on import
initI18n();

export default i18n;
