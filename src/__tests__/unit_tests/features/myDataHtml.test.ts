import { createInstance } from 'i18next';
import ca from '../../../i18n/locales/ca.json';
import { myDataHtml } from '../../../features/profile/pdf/myDataHtml';
import type { DataExport } from '../../../models';

const i18n = createInstance();
void i18n.init({ lng: 'ca', resources: { ca: { translation: ca } }, interpolation: { escapeValue: false }, initAsync: false });

const empty: DataExport = {
  account: { username: 'Marta', language: 'ca', created_at: '2026-10-01T10:00:00Z', age_confirmed_at: '2026-10-01T10:00:00Z', age_threshold: 16, moderation_strikes: 1 },
  sign_in: { email: 'marta@exemple.com', providers: [{ provider: 'google.com', display_name: 'Marta Soler' }, { provider: 'password' }] },
  activity: { favourite_refuges: [], visited_refuges: [], planned_visits: [], experiences: [], doubts: [], answers: [], renovations_created: [], renovations_joined: [], renovations_expelled: [], proposals: [] },
  avatar: [], media: [], moderation: { reports_sent: [], notices: [] }, notifications: { devices: [], muted: [] },
};
const html = (changes: Partial<DataExport> = {}) => myDataHtml({ data: { ...empty, ...changes }, logo: '', fonts: { 400: '', 500: '', 600: '', 700: '' }, today: '2026-12-27' }, i18n.t, 'ca');
const refuge_name = 'Cabana de Pau';
const created_at = '2026-10-12T10:00:00Z';

it('explica el compte i com s’hi entra, i no ensenya els apartats buits', () => {
  const page = html();
  for (const text of ['Marta', 'marta@exemple.com', 'Google, Correu i contrasenya', 'Marta Soler', '16 anys o més, confirmada el 1 d’octubre de 2026', 'Dades del 27 de desembre de 2026.']) expect(page).toContain(text);
  expect(page.match(/<h2>/g)).toHaveLength(2);
  expect(page).not.toContain('class="exp"');
});

it('cada apartat surt amb paraules, no amb codis', () => {
  const page = html({
    activity: {
      favourite_refuges: [{ refuge_name, created_at }],
      visited_refuges: [{ refuge_name, visited_on: null }],
      planned_visits: [{ refuge_name, visit_date: '2026-12-31', num_visitors: 3 }],
      experiences: [{ refuge_name, comment: 'Molt bé', condition: 2, visited_on: '2026-08-15' }],
      doubts: [{ refuge_name, message: 'Hi ha aigua?', created_at }],
      answers: [{ message: 'Sí que n’hi ha', created_at }],
      renovations_created: [{ refuge_name, ini_date: '2027-01-16', fin_date: '2027-01-21', description: 'Sostre nou', materials_needed: 'Claus', group_link: 'https://t.me/x' }],
      renovations_joined: [{ created_at }],
      renovations_expelled: [{ refuge_name, ini_date: '2027-02-01', fin_date: '2027-02-01', expelled_at: created_at }],
      proposals: [{ refuge_name, action: 'update', status: 'rejected', payload: { places: 6, info_comp: { cheminee: 0, eau: 1 } }, comment: 'Ho he vist', rejection_reason: 'No és cert', created_at }],
    },
    avatar: [{ uploaded_at: created_at }],
    media: [{ refuge_name, media_type: 'video', uploaded_at: created_at }],
    moderation: {
      reports_sent: [{ content_type: 'doubt', reason: 'fraud_scam_spam', details: 'És publicitat', created_at }],
      notices: [{ action: 'remove_and_strike', content_type: 'media', statement: 'No és aquest refugi', created_at }],
    },
    notifications: { devices: [{ seen_at: created_at }], muted: ['proposals', 'cosa_nova'] },
  });
  for (const text of [
    'Sense data', '3 persones', '31 de desembre de 2026', 'Molt bé', '<em>Bé</em>', 'Hi ha aigua?', 'Sí que n’hi ha', '16 de gener de 2027 – 21 de gener de 2027', 'Material: Claus', 'Grup: https://t.me/x',
    '<i>1 de febrer de 2027</i>', 'Correcció · Cabana de Pau', 'Places: 6', 'Xemeneia: No n’hi ha', 'Aigua a prop: N’hi ha', 'Ho he vist', 'Motiu: No és cert', 'Rebutjada', '<em>Vídeo</em>',
    'Spam o frau', 'És publicitat', 'Hem retirat una foto teva', 'No és aquest refugi', 'Les teves propostes',
  ]) expect(page).toContain(text);
  expect(page).not.toMatch(/undefined|null|NaN|cosa_nova|fraud_scam/);
});

it('el que s’ha escrit no pot posar-hi codi', () => {
  const nasty = '</style><img src=x onerror=alert(1)>';
  const page = html({ account: { ...empty.account, username: nasty }, activity: { ...empty.activity, doubts: [{ refuge_name: nasty, message: nasty, created_at }] } });
  expect(page).not.toContain('<img src=x');
  expect(page.match(/<\/style>/g)).toHaveLength(1);
});
