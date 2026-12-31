import type { Renovation } from '../../models';
import { siteOf } from '../../utils/links';
import { addDays, capitalize, dayOfMonth, daysBetween, formatDay, formatWeekday } from '../../utils/dates';
import { getTodayMadridDateString } from '../../utils/visitLimits';
import { linesOf } from '../../utils/lines';

type Translate = (key: string, options?: Record<string, unknown>) => string;

export const DESCRIPTION_MAX = 1000;
const ERASED_USER = 'unknown';

export const lengthOf = (item: Pick<Renovation, 'ini_date' | 'fin_date'>) => daysBetween(item.ini_date, item.fin_date) + 1;
export const peopleOf = (item: Renovation) => [...new Set([item.creator_uid, ...(item.participants_uids ?? [])])].filter((uid) => uid && uid !== ERASED_USER);
/** El servidor hi posa un guió quan qui organitzava ha esborrat el compte. */
export const descriptionOf = ({ creator_uid, description }: Renovation) => (creator_uid === ERASED_USER && description === '-' ? '' : description);
export const materialsOf = (item: Renovation) => linesOf(item.materials_needed);

export const isOver = (item: Pick<Renovation, 'fin_date' | 'finished_at'>) => !!item.finished_at || item.fin_date < getTodayMadridDateString();
export const hasStarted = (item: Pick<Renovation, 'ini_date'>) => item.ini_date <= getTodayMadridDateString();

const NOTICE_DAYS = 14;
export const soonAt = (items: readonly Renovation[], refugeId: string, today: string) =>
  items
    .filter((item) => item.refuge_id === refugeId && item.fin_date >= today && item.ini_date <= addDays(today, NOTICE_DAYS))
    .sort((a, b) => a.ini_date.localeCompare(b.ini_date));

const sameMonth = (from: string, to: string) => from.slice(0, 7) === to.slice(0, 7);

export function formatRange(from: string, to: string, locale: string, t: Translate, { weekdays = true } = {}): string {
  const days = daysBetween(from, to) + 1;
  const name = (date: string, short: boolean) => `${weekdays ? `${formatWeekday(date, locale)} ` : ''}${short ? dayOfMonth(date) : formatDay(date, locale)}`;
  const short = sameMonth(from, to) && !locale.startsWith('en');
  if (days === 1) return capitalize(name(from, false));
  if (days === 2) return capitalize(t('reform.pair', { from: name(from, short), to: name(to, false) }));
  return capitalize(t('reform.range', { from: short ? dayOfMonth(from) : formatDay(from, locale), to: formatDay(to, locale) }));
}

const LINK_MAX = 2048;
export type GroupLinkProblem = 'required' | 'noCode' | 'invalid';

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
export const groupAppOf = (link: string): string | null => APP_BY_SITE[siteOf(link)] ?? null;
