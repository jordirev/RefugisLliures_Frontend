import { groupByTown } from '../../../features/map/areas';
import { activeFilters, filterRefuges, NO_FILTERS, suggestRemoval } from '../../../features/map/filters';
import { searchRefuges } from '../../../features/map/search';
import type { Location } from '../../../models';

const refuge = (id: string, extra: Partial<Location> = {}) => ({ id, name: id, coord: { lat: 42, long: 1 }, type: 'non gardé', ...extra }) as Location;
const list = [
  refuge('Refuge de Armeña', { region: 'Plan', departement: 'Osca', condition: 2.6, altitude: 1855, places: 20, info_comp: { eau: 1 } as any }),
  refuge('Orri de la Coma', { region: 'Alós d’Àneu', departement: 'Lleida', type: 'orri', altitude: 2100 }),
  refuge('Cabana armada', { region: 'Plan', departement: 'Osca', condition: 1, places: 40 }),
];
const ids = (items: readonly Location[]) => items.map((item) => item.id);

describe('Filtres', () => {
  it('sense filtres surten tots, també els que no tenen dades', () => {
    expect(filterRefuges(list, NO_FILTERS)).toHaveLength(3);
  });
  it('només surten els estats marcats; un refugi sense valorar no n\'és cap, i la mitjana s\'arrodoneix', () => {
    expect(ids(filterRefuges(list, { ...NO_FILTERS, conditions: [3] }))).toEqual(['Refuge de Armeña']);
    expect(ids(filterRefuges(list, { ...NO_FILTERS, conditions: [1, 3] }))).toEqual(['Refuge de Armeña', 'Cabana armada']);
    expect(filterRefuges(list, { ...NO_FILTERS, conditions: [2] })).toHaveLength(0);
  });
  it('marcar tots els tipus és el mateix que no marcar-ne cap', () => {
    const all = { ...NO_FILTERS, kinds: ['open', 'orri', 'emergency', 'shepherd', 'closed'] as const };
    expect(filterRefuges(list, all)).toHaveLength(3);
    expect(activeFilters(all)).toEqual([]);
  });
  it('xemeneia i estufa són filtres diferents', () => {
    const warm = [refuge('Amb xemeneia', { info_comp: { cheminee: 1, poele: 0 } as any }), refuge('Amb estufa', { info_comp: { cheminee: 0, poele: 1 } as any })];
    expect(ids(filterRefuges(warm, { ...NO_FILTERS, amenities: ['cheminee'] }))).toEqual(['Amb xemeneia']);
    expect(ids(filterRefuges(warm, { ...NO_FILTERS, amenities: ['poele'] }))).toEqual(['Amb estufa']);
  });
  it('l\'últim valor de places vol dir «o més»', () => {
    expect(ids(filterRefuges(list, { ...NO_FILTERS, places: [10, 20] }))).toEqual(['Refuge de Armeña', 'Cabana armada']);
    expect(ids(filterRefuges(list, { ...NO_FILTERS, places: [10, 19] }))).toEqual([]);
  });
  it('filtra per tipus, lloc i equipaments alhora', () => {
    expect(ids(filterRefuges(list, { ...NO_FILTERS, kinds: ['orri'] }))).toEqual(['Orri de la Coma']);
    expect(ids(filterRefuges(list, { ...NO_FILTERS, place: 'Osca', amenities: ['eau'] }))).toEqual(['Refuge de Armeña']);
  });
  it('cada filtre actiu sap com queda la cerca sense ell', () => {
    const filters = { ...NO_FILTERS, conditions: [3] as const, amenities: ['eau', 'bois'] as const };
    const active = activeFilters(filters);
    expect(active.map((item) => item.id)).toEqual(['conditions', 'eau', 'bois']);
    expect(active[2].without.amenities).toEqual(['eau']);
  });
  it('sense resultats, proposa treure el filtre que en deixa veure més', () => {
    expect(suggestRemoval(list, { ...NO_FILTERS, place: 'Osca', kinds: ['orri'] })).toMatchObject({ filter: { id: 'kinds' }, count: 2 });
    expect(suggestRemoval(list, { ...NO_FILTERS, place: 'Osca', kinds: ['orri'], amenities: ['bois'] })).toBeNull();
  });
});

describe('Cerca', () => {
  it('no mira accents ni majúscules, i posa primer els que hi comencen', () => {
    expect(ids(searchRefuges(list, 'ARMEN').refuges)).toEqual(['Refuge de Armeña']);
    expect(ids(searchRefuges(list, 'or').refuges)[0]).toBe('Orri de la Coma');
  });
  it('troba municipis amb els seus refugis', () => {
    expect(searchRefuges(list, 'plan').places).toEqual([expect.objectContaining({ name: 'Plan', region: 'Osca', refuges: [list[0], list[2]] })]);
  });
  it('troba un refugi per l\'altre nom que té, sense connexió ni preguntar-ho al servidor', () => {
    const eycherque = refuge("Cabane de l'Eycherque", { coord: { lat: 42.737955, long: 1.923847 } });
    expect(ids(searchRefuges([...list, eycherque], 'cayrol').refuges)).toEqual(["Cabane de l'Eycherque"]);
  });
  it('primer els municipis amb més refugis, i els refugis del municipi per ordre alfabètic', () => {
    const bielsa = [refuge('Zeta', { region: 'Bielsa' }), refuge('Alba', { region: 'Bielsa' }), refuge('Mig', { region: 'Bielsa' })];
    const result = searchRefuges([refuge('Sol', { region: 'Vall de Biel' }), ...bielsa], 'biel');
    expect(result.places.map((place) => place.name)).toEqual(['Bielsa', 'Vall de Biel']);
    expect(ids(result.refuges)).toEqual(['Alba', 'Mig', 'Sol', 'Zeta']);
  });
  it('amb una lletra no busca', () => expect(searchRefuges(list, 'a')).toEqual({ places: [], refuges: [] }));
});

describe('Zones', () => {
  it('per proximitat, primer la zona del refugi més proper; si no, per ordre alfabètic', () => {
    const near = [list[1], list[0], list[2]];
    expect(groupByTown(near, true).map((area) => area.name)).toEqual(['Alós d’Àneu', 'Plan']);
    expect(groupByTown([...near].reverse(), true).map((area) => area.name)).toEqual(['Plan', 'Alós d’Àneu']);
    expect(groupByTown([...near].reverse(), false).map((area) => area.name)).toEqual(['Alós d’Àneu', 'Plan']);
  });
  it('sense municipi fa servir la zona gran', () => {
    expect(groupByTown([refuge('X', { region: null, departement: 'Andorra' })], false)[0].name).toBe('Andorra');
  });
});
