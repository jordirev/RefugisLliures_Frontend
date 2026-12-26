import { addDays, addMonths, daysBetween, formatAge, formatDay, formatLongDate, formatMonthOf, formatMonthYear, formatRelative, formatShortMonth, formatWeekday, isDay, mondayIndex, weekdayNames, weekOf } from '../../../utils/dates';
import { t } from '../../testHelpers/realCatalan';

describe('Dates', () => {
  it('el canvi d\'hora no menja cap dia', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
  });
  it('una data que no ho és no fa petar res', () => {
    for (const bad of ['', 'demà', '2026-13-40', undefined as any]) {
      expect([formatDay(bad, 'ca'), formatLongDate(bad, 'ca'), formatRelative(bad, 'ca', t), formatAge(bad, t)]).toEqual(['', '', '', '']);
      expect(addDays(bad, 1)).toBe(bad);
      expect(isDay(bad)).toBe(false);
    }
    expect([isDay('2026-02-28'), isDay('2026-02-30'), isDay('2026-02-28T10:00')]).toEqual([true, false, false]);
  });
  it('canvia d\'any', () => expect([addMonths('2026-12', 1), addMonths('2026-01', -1)]).toEqual(['2027-01', '2025-12']));
  it('la setmana comença en dilluns', () => {
    expect(weekOf('2026-12-23')).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
    expect(mondayIndex(2026, 11, 27)).toBe(6);
  });
  it('«Desembre 2026»', () => expect(formatMonthOf('2026-12', 'ca')).toBe('Desembre 2026'));
  it('en basc, la terminació de l\'any depèn de com es llegeix', () => {
    expect(formatDay('2026-12-12', 'eu')).toBe('abenduaren 12a');
    expect([2025, 2026, 2030, 2031].map((year) => formatLongDate(`${year}-03-01`, 'eu'))).toEqual(['2025eko martxoaren 1a', '2026ko martxoaren 1a', '2030eko martxoaren 1a', '2031ko martxoaren 1a']);
    expect([formatMonthOf('2026-12', 'eu'), formatMonthYear('2025-03-01', 'eu')]).toEqual(['2026ko abendua', '2025eko martxoa']);
  });
  it.each([['gl', '12 de decembro', '12 de decembro de 2026', 'Decembro 2026', 'decembro de 2026'], ['pt', '12 de dezembro', '12 de dezembro de 2026', 'Dezembro 2026', 'dezembro de 2026']])('dates en %s', (locale, ...expected) => {
    expect([formatDay('2026-12-12', locale), formatLongDate('2026-12-12', locale), formatMonthOf('2026-12', locale), formatMonthYear('2026-12-12', locale)]).toEqual(expected);
  });
  it('l\'aranès no depèn del telèfon', () => {
    expect([formatDay('2026-12-12', 'oc'), formatDay('2026-04-01', 'oc'), formatLongDate('2026-10-23', 'oc')]).toEqual(['12 de deseme', '1 d\'abriu', '23 d\'octobre de 2026']);
    expect([formatMonthOf('2026-07', 'oc'), formatMonthYear('2025-03-01', 'oc'), formatShortMonth('2026-02-01', 'oc')]).toEqual(['Junhsèga 2026', 'març de 2025', 'her.']);
    expect([formatWeekday('2026-12-26', 'oc'), weekdayNames('oc').join(' ')]).toEqual(['dissabte', 'dl. dm. dc. dj. du. ds. dg.']);
  });
  it('el temps que fa es diu en paraules', () => {
    const now = new Date('2026-12-23T12:00:00Z');
    expect(formatRelative('2026-12-22T11:00:00Z', 'ca', t as any, now)).toBe(t('time.yesterday'));
    expect(formatRelative('2026-12-20T11:00:00Z', 'ca', t as any, now)).toBe(t('time.days', { count: 3 }));
    expect(formatAge('2026-12-12', t as any, now)).toBe('Fa 11 dies');
  });
});
