/**
 * Dades de contacte legals (DSA / RGPD).
 *
 * PLACEHOLDERS: el titular ha d'omplir-los quan creï els correus operatius
 * (vegeu docs/legal/politica-privacitat-i-termes.ca.md). Es mostren a la confirmació
 * de denúncia i als avisos de moderació perquè l'usuari pugui recórrer.
 */
export const REPORTS_CONTACT_EMAIL = '[CORREU-DENUNCIES]';
export const PRIVACY_CONTACT_EMAIL = '[CORREU-PRIVACITAT]';

/** Correu d'ajuda que surt a la pantalla d'ajuda. */
export const SUPPORT_EMAIL = 'jordi.reverter.tuset@estudiantat.upc.edu';

/** El correu de denúncies encara és un espai per omplir: mentre no n'hi hagi, s'escriu al d'ajuda. */
export const APPEALS_EMAIL = REPORTS_CONTACT_EMAIL.includes('@') ? REPORTS_CONTACT_EMAIL : SUPPORT_EMAIL;
