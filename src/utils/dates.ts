/** Dates del calendari en format AAAA-MM-DD i text en l'idioma de l'app. */

const pad = (n: number) => String(n).padStart(2, '0');
type Formatter = Pick<Intl.DateTimeFormat, 'format'>;
const formatters = new Map<string, Formatter>();

/** Crear un `Intl.DateTimeFormat` és car: se'n guarda un per idioma i format. */
function formatter(locale: string, options: Intl.DateTimeFormatOptions): Formatter {
  const key = `${locale}|${JSON.stringify(options)}`;
  let cached = formatters.get(key);
  if (!cached) {
    cached = locale.startsWith('oc') ? araneseFormatter(options) : new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options });
    formatters.set(key, cached);
  }
  return cached;
}

/** L'aranès, a mà: la majoria de telèfons no el tenen a `Intl`, i hi posarien els noms en l'idioma del sistema. */
const ARANESE = {
  months: ['gèr', 'hereuèr', 'març', 'abriu', 'mai', 'junh', 'junhsèga', 'agost', 'seteme', 'octobre', 'noveme', 'deseme'],
  shortMonths: ['gèr', 'her.', 'març', 'abr.', 'mai', 'junh', 'jga.', 'ago.', 'set.', 'oct.', 'nov.', 'des.'],
  weekdays: ['dimenge', 'deluns', 'dimars', 'dimèrcles', 'dijaus', 'diuendres', 'dissabte'],
  shortWeekdays: ['dg.', 'dl.', 'dm.', 'dc.', 'dj.', 'du.', 'ds.'],
};
/** Només els formats d'aquest fitxer: dia de la setmana sol, o dia, mes i any («1 d'abriu de 2026»). */
const araneseFormatter = ({ weekday, day, month, year }: Intl.DateTimeFormatOptions): Formatter => ({
  format: (value) => {
    const date = new Date(value as Date);
    if (weekday) return ARANESE[weekday === 'long' ? 'weekdays' : 'shortWeekdays'][date.getUTCDay()];
    const name = ARANESE[month === 'long' ? 'months' : 'shortMonths'][date.getUTCMonth()];
    const monthText = !day ? name : /^[ao]/.test(name) ? `d'${name}` : `de ${name}`;
    return [day && date.getUTCDate(), monthText, year && `de ${date.getUTCFullYear()}`].filter(Boolean).join(' ');
  },
});

/** En basc `Intl` escriu «abenduaren 12(a)» i «2026(e)ko»: els parèntesis són una terminació per triar, i la tria depèn del número. */
const tidy = (text: string) => text.replace(/\((a)\)/g, '$1').replace(/(\d{4})\(e\)ko/g, (_, year: string) => `${year}${basqueYearEnding(year)}`);
/** Els números que acaben en consonant (bat, bost, hamar, hamabost, ehun) volen una «e». */
const basqueYearEnding = (year: string) => ((Number(year) % 100 === 0 && Number(year) % 1000 !== 0) || [1, 5, 10, 15].includes(Number(year) % 100 % 20) ? 'eko' : 'ko');

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const toISODate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
/** El dia d'un moment, segons el rellotge del telèfon: a la una de la matinada, a UTC encara és ahir. */
export const localDay = (moment: string) => toISODate(new Date(moment));
/** Dia de calendari sense hora: a migdia UTC cap fus horari el canvia de dia. */
export const parseDay = (iso: string) => new Date(`${String(iso ?? '').slice(0, 10)}T12:00:00Z`);
const isValid = (date: Date) => !Number.isNaN(date.getTime());
/** Un dia que existeix, en format AAAA-MM-DD. */
export const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && isValid(parseDay(value)) && parseDay(value).toISOString().startsWith(value);
/** Una data que no ho és no ha de fer petar la pantalla: `Intl` llança, i aquí surt un text buit. */
const print = (locale: string, options: Intl.DateTimeFormatOptions, date: Date) => (isValid(date) ? formatter(locale, options).format(date) : '');
export const addDays = (iso: string, days: number) => {
  const date = parseDay(iso);
  if (!isValid(date)) return iso;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
export const daysBetween = (from: string, to: string) => Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 86_400_000);
export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
/** 0 = dilluns ... 6 = diumenge. */
export const mondayIndex = (year: number, month: number, day: number) => (new Date(Date.UTC(year, month, day)).getUTCDay() + 6) % 7;
export const addMonths = (month: string, delta: number) => {
  const [year, m] = month.split('-').map(Number);
  const total = year * 12 + (m - 1) + delta;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
};
export const weekOf = (iso: string): string[] => {
  const date = parseDay(iso);
  const monday = addDays(iso, -mondayIndex(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
};

export const weekdayNames = (locale: string) =>
  Array.from({ length: 7 }, (_, index) => formatter(locale, { weekday: 'short' }).format(new Date(Date.UTC(2024, 0, 1 + index, 12))));
export const formatMonth = (year: number, month: number, locale: string) =>
  locale.startsWith('eu') ? formatMonthYear(`${year}-${pad(month + 1)}-15`, locale) : capitalize(`${formatter(locale, { month: 'long' }).format(new Date(Date.UTC(year, month, 15)))} ${year}`);
/** «Desembre 2026», a partir de `2026-12`. */
export const formatMonthOf = (month: string, locale: string) => formatMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, locale);
/** «12 de desembre». */
export const formatDay = (iso: string, locale: string) => tidy(print(locale, { day: 'numeric', month: 'long' }, parseDay(iso)));
/** «12 de desembre de 2026». */
export const formatLongDate = (iso: string, locale: string) => tidy(print(locale, { day: 'numeric', month: 'long', year: 'numeric' }, parseDay(iso))).replace(' del ', ' de ');
/** «dissabte 23 de gener», sense coma. */
export const formatWeekday = (iso: string, locale: string) => print(locale, { weekday: 'long' }, parseDay(iso));
export const formatShortMonth = (iso: string, locale: string) => print(locale, { month: 'short' }, parseDay(iso)).replace(/^(de |d['’])/, '');
export const formatMonthYear = (iso: string, locale: string) => tidy(print(locale, { month: 'long', year: 'numeric' }, parseDay(iso))).replace(' del ', ' de ');
export const dayOfMonth = (iso: string) => parseDay(iso).getUTCDate();
export { capitalize };

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** «fa 20 h», «fa 2 dies» i, a partir d'una setmana, la data. */
export function formatRelative(iso: string, locale: string, t: Translate, now: Date = new Date()): string {
  if (!isValid(parseDay(iso))) return '';
  const hasTime = iso.length > 10;
  const then = hasTime ? new Date(iso) : parseDay(iso);
  const hours = Math.floor((now.getTime() - then.getTime()) / 3_600_000);
  if (hasTime && hours < 1) return t('time.now');
  if (hasTime && hours < 24) return t('time.hours', { count: hours });
  const days = hasTime ? Math.max(1, Math.floor(hours / 24)) : daysBetween(iso, toISODate(now));
  if (days <= 0) return t('time.today');
  if (days === 1) return t('time.yesterday');
  if (days < 7) return t('time.days', { count: days });
  return formatLongDate(iso, locale);
}

/** «Fa 11 dies», «Fa 3 mesos»: per saber si una informació és recent. */
export function formatAge(iso: string, t: Translate, now: Date = new Date()): string {
  if (!isValid(parseDay(iso))) return '';
  const days = Math.max(0, daysBetween(iso, toISODate(now)));
  if (days === 0) return capitalize(t('time.today'));
  if (days < 60) return capitalize(t('time.days', { count: days }));
  if (days < 730) return capitalize(t('time.months', { count: Math.floor(days / 30.44) }));
  return capitalize(t('time.years', { count: Math.floor(days / 365.25) }));
}
