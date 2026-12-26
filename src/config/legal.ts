/**
 * Dades de contacte legals (DSA / RGPD).
 *
 * PLACEHOLDERS: el titular ha d'omplir-los quan creï els correus operatius
 * (vegeu docs/legal/politica-privacitat-i-termes.ca.md). Es mostren a la confirmació
 * de denúncia i als avisos de moderació perquè l'usuari pugui recórrer.
 */
export const REPORTS_CONTACT_EMAIL = '[CORREU-DENUNCIES]';
export const PRIVACY_CONTACT_EMAIL = '[CORREU-PRIVACITAT]';

export const SUPPORT_EMAIL = 'refugislliuresapp@gmail.com';

export const APPEALS_EMAIL = REPORTS_CONTACT_EMAIL.includes('@') ? REPORTS_CONTACT_EMAIL : SUPPORT_EMAIL;
