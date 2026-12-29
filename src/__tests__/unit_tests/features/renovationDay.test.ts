import { descriptionOf, isOver, peopleOf } from '../../../features/renovations/renovationView';
import type { Renovation } from '../../../models';

const item = (fields: Partial<Renovation>) => ({ creator_uid: 'pau', participants_uids: ['nuria'], description: 'Pintar', ...fields }) as Renovation;

describe('una reforma acaba quan s\'acaba el dia a Madrid', () => {
  afterEach(() => jest.useRealTimers());
  it.each([
    ['2027-07-10T21:59:59Z', false], ['2027-07-10T22:00:00Z', true],
    ['2027-01-10T22:59:59Z', false], ['2027-01-10T23:00:00Z', true],
  ])('%s', (now, over) => {
    jest.useFakeTimers({ now: new Date(now) });
    expect(isOver({ fin_date: `${now.slice(0, 8)}10` })).toBe(over);
  });
});

it('qui ha esborrat el compte no compta com a persona, i el guió del seu text no s\'ensenya', () => {
  const erased = item({ creator_uid: 'unknown', description: '-' });
  expect(peopleOf(erased)).toEqual(['nuria']);
  expect(descriptionOf(erased)).toBe('');
  expect(descriptionOf(item({}))).toBe('Pintar');
});
