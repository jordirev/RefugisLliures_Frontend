/**
 * Els tests de pantalla fan servir els textos catalans de debò: així una clau que falta fa fallar el test
 * en lloc de sortir escrita a la pantalla.
 */
import i18next from 'i18next';
import ca from '../../i18n/locales/ca.json';

export const missingKeys = new Set<string>();
const i18n = i18next.createInstance();
i18n.init({
  lng: 'ca', fallbackLng: 'ca', resources: { ca: { translation: ca } }, interpolation: { escapeValue: false }, initAsync: false,
  parseMissingKeyHandler: (key) => { missingKeys.add(key); return key; },
});
const value = { t: i18n.t, i18n, ready: true };
export const useTranslation = () => value;
export const initReactI18next = { type: '3rdParty', init: () => undefined };
export const t = i18n.t;
