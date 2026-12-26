import { createSorter, rankNames, type SortBy } from '../../../features/map/sorting';
import { letterOfLine, letterStarts } from '../../../features/map/letters';
import type { Location } from '../../../models';

const refuge = (id: string, name: string, altitude: number | null, lat = 42) => ({ id, name, altitude, coord: { lat, long: 1 } }) as unknown as Location;
const all = [refuge('b', 'Orri', 2000, 42.5), refuge('c', 'Àger', null, 42.1), refuge('a', 'Bony', 2400, 42.3), refuge('d', 'Zuriza', 2000, 42.2)];
const ids = (sort: ReturnType<typeof createSorter>, ...args: [SortBy, boolean?, any?]) => sort(...args).map((item) => item.id).join('');

describe('Ordenar refugis', () => {
  const sorter = createSorter(all, rankNames(all));
  it.each<[SortBy, boolean, string]>([['name', false, 'cabd'], ['altitude', false, 'abdc'], ['altitude', true, 'bdac']])('%s, girat: %s', (by, reversed, expected) => {
    expect(ids(sorter, by, reversed)).toBe(expected);
  });
  it('per distància, primer el més proper', () => expect(ids(sorter, 'distance', false, { latitude: 42, longitude: 1 })).toBe('cdab'));
  it('tornar a un ordre d\'abans dona la mateixa llista, sense tornar-la a fer', () => {
    const first = sorter('name');
    sorter('altitude');
    expect(sorter('name')).toBe(first);
    expect(sorter('altitude', true)).not.toBe(sorter('altitude'));
  });
});

describe('Lletres de la barra lateral', () => {
  it('cada lletra porta a la seva primera línia: sense accents, i el que no és lletra va a part', () => {
    expect(letterStarts(['7 Claus', 'Àger', 'Arres', null, 'Bony', 'Écrins'])).toEqual([{ letter: '#', line: 0 }, { letter: 'A', line: 1 }, { letter: 'B', line: 4 }, { letter: 'E', line: 5 }]);
  });
  it('cada línia és de l\'última lletra que ha començat', () => {
    const starts = [{ letter: 'A', line: 0 }, { letter: 'B', line: 4 }];
    expect([0, 3, 4, 90].map((line) => letterOfLine(starts, line)).join('')).toBe('AABB');
  });
});
