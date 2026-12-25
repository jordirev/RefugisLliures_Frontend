import type { Renovation } from '../../models';
import { siteOf } from '../../utils/links';
import { capitalize, dayOfMonth, daysBetween, formatDay, formatWeekday } from '../../utils/dates';

type Translate = (key: string, options?: Record<string, unknown>) => string;

export const lengthOf = (item: Pick<Renovation, 'ini_date' | 'fin_date'>) => daysBetween(item.ini_date, item.fin_date) + 1;
/** Qui l'organitza també hi va, i el servidor no el compta entre els apuntats. */
export const peopleOf = (item: Renovation) => [...new Set([item.creator_uid, ...(item.participants_uids ?? [])])].filter(Boolean);
/** El material arriba com un sol text: una cosa per línia. */
export const materialsOf = (item: Renovation) => (item.materials_needed ?? '').split('\n').map((line) => line.trim()).filter(Boolean);

const sameMonth = (from: string, to: string) => from.slice(0, 7) === to.slice(0, 7);

/** «Dissabte 23 i diumenge 24 de gener», «Del 1 al 3 de maig». */
export function formatRange(from: string, to: string, locale: string, t: Translate, { weekdays = true } = {}): string {
  const days = daysBetween(from, to) + 1;
  const name = (date: string, short: boolean) => `${weekdays ? `${formatWeekday(date, locale)} ` : ''}${short ? dayOfMonth(date) : formatDay(date, locale)}`;
  // En anglès el mes va davant del dia: escurçar-lo donaria «23 and 24 January»
  const short = sameMonth(from, to) && !locale.startsWith('en');
  if (days === 1) return capitalize(name(from, false));
  if (days === 2) return capitalize(t('reform.pair', { from: name(from, short), to: name(to, false) }));
  return capitalize(t('reform.range', { from: short ? dayOfMonth(from) : formatDay(from, locale), to: formatDay(to, locale) }));
}

const LINK_MAX = 2048;
export type GroupLinkProblem = 'required' | 'noCode' | 'invalid';

/** Accepta qualsevol enllaç, i avisa si el de WhatsApp o Telegram no porta cap invitació. */
export function checkGroupLink(text: string): { link: string } | { problem: GroupLinkProblem } {
  const trimmed = text.trim();
  if (!trimmed) return { problem: 'required' };
  const link = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const address = link.slice(link.indexOf('//') + 2);
  const [site] = address.split('/', 1);
  if (link.length > LINK_MAX || /\s/.test(link) || /[?#@\\]/.test(site) || !/[^.]\.[^.]/.test(site)) return { problem: 'invalid' };
  const host = site.toLowerCase().replace(/^www\./, '');
  const code = address.slice(site.length + 1);
  if (host === 'wa.me' || (host.endsWith('whatsapp.com') && (host !== 'chat.whatsapp.com' || code.length < 10))) return { problem: 'noCode' };
  if ((host === 't.me' || host === 'telegram.me') && !code) return { problem: 'noCode' };
  return { link };
}

const APP_BY_SITE: Record<string, string> = { 'chat.whatsapp.com': 'WhatsApp', 'whatsapp.com': 'WhatsApp', 't.me': 'Telegram', 'telegram.me': 'Telegram', 'signal.group': 'Signal' };
/** L'aplicació del grup, segons el lloc exacte on porta: el nom pot sortir a qualsevol altra part de l'enllaç. */
export const groupAppOf = (link: string): string | null => APP_BY_SITE[siteOf(link)] ?? null;
