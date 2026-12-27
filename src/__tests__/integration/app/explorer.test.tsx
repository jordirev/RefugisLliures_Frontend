/** Mapa, llista, filtres, cerca, capes i desats. */
import { mockNavigation, renderScreen, renderWithClock } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { gone, isolateTests, press, seeText, type, WAIT } from '../../testHelpers/actions';
import React from 'react';
import { AppState, BackHandler } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { MapDocumentOptions, MapEvent } from '../../../features/map/mapDocument';

const mockSent: any[] = [];
let mockEmit: (event: MapEvent) => void = () => undefined;
let mockOptions: MapDocumentOptions | undefined;
jest.mock('../../../features/map/components/MapFrame', () => {
  const ReactActual = jest.requireActual('react');
  return {
    MapFrame: ReactActual.forwardRef(function MapFrame({ onEvent, options }: any, ref: any) {
      ReactActual.useImperativeHandle(ref, () => ({ send: (command: unknown) => mockSent.push(command) }), []);
      mockEmit = onEvent;
      mockOptions = options;
      return null;
    }),
  };
});

import { ExplorerScreen, FiltersScreen, MapLayersScreen, OfflineZonesScreen, SearchScreen } from '../../../features/map';
import { useExplorer } from '../../../features/map/ExplorerContext';
import { RefugeFormScreen, RefugePointScreen } from '../../../features/proposals';
import { SavedScreen } from '../../../features/saved';
import { downloadRepository, avalancheRepository, locationRepository, offlineMapRepository, refugeRepository, userRepository } from '../../../repositories';
import { ME } from '../../../repositories/mock/seed';
import { PATIENCE } from '../../../services/serverStatus';

isolateTests();
beforeEach(() => { mockSent.length = 0; mockOptions = undefined; mockEmit = () => { throw new Error('El mapa encara no s\'ha pintat'); }; });
const mapShown = () => screen.findByTestId(/^(refuge|zone)-map$/, {}, WAIT);
const emit = async (event: MapEvent) => { await mapShown(); await act(async () => { mockEmit(event); }); };
const sent = (type: string) => mockSent.filter((command) => command.type === type);
/** Filtres i mapa alhora: comparteixen l'estat com a l'app. */
const FiltersAndList = () => <><FiltersScreen /><ExplorerScreen /></>;
const LayersAndMap = () => <><MapLayersScreen /><ExplorerScreen /></>;
const SearchAndMap = () => <><SearchScreen /><ExplorerScreen /></>;

describe('Mapa', () => {
  it('hi envia els refugis quan és a punt, i triar-ne un obre la targeta', async () => {
    await renderScreen(ExplorerScreen);
    await mapShown();
    expect(mockOptions).toMatchObject({ picker: false });
    expect(mockSent).toHaveLength(0);
    await emit({ type: 'ready' } as MapEvent);
    await waitFor(() => expect(sent('points').at(-1)?.points.length).toBeGreaterThan(5), WAIT);
    await emit({ type: 'select', id: 'armena' } as MapEvent);
    expect(sent('select').at(-1)).toEqual({ type: 'select', id: 'armena' });
    await press('view-refuge');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Refuge', { id: 'armena' });
    await press('selection-save');
    await emit({ type: 'background' } as MapEvent);
    await gone('selection-card');
  });

  it('«enrere» treu el refugi triat, i sense cap triat surt de l\'app com sempre', async () => {
    const pressed: ((event?: any) => unknown)[] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_name, handler) => { pressed.push(handler); return { remove: () => { pressed.splice(pressed.indexOf(handler), 1); } }; });
    await renderScreen(ExplorerScreen);
    await emit({ type: 'ready' } as MapEvent);
    await waitFor(() => expect(sent('points').at(-1)?.points.length).toBeGreaterThan(5), WAIT);
    expect(pressed).toHaveLength(0);
    await emit({ type: 'select', id: 'armena' } as MapEvent);
    await screen.findByTestId('selection-card', {}, WAIT);
    // Amb un refugi triat, els botons del mapa no hi són; en treure'l, tornen
    const tools = () => screen.getByTestId('map-tools', { includeHiddenElements: true }).props;
    expect(tools()).toMatchObject({ pointerEvents: 'none', accessibilityElementsHidden: true });
    let handled: unknown;
    await act(async () => { handled = pressed.at(-1)!(); });
    expect(handled).toBe(true);
    await gone('selection-card');
    expect(tools()).toMatchObject({ pointerEvents: 'box-none', accessibilityElementsHidden: false });
    expect(pressed).toHaveLength(0);
  });

  it('la meva ubicació centra el mapa', async () => {
    await renderScreen(ExplorerScreen);
    await emit({ type: 'ready' } as MapEvent);
    await press('locate');
    await waitFor(() => expect(sent('view').at(-1)).toMatchObject({ lat: 42.5255, lng: 0.3705 }), WAIT);
  });

  it('des del mapa s’obre l’emergència amb la posició pròpia, no la d’un refugi', async () => {
    await renderScreen(ExplorerScreen);
    await press('open-emergency');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Emergency');
  });

  it('sense permís o sense GPS ho diu', async () => {
    jest.spyOn(locationRepository, 'getLastKnown').mockResolvedValue(null);
    jest.spyOn(locationRepository, 'getCurrent').mockRejectedValue(new Error('gps'));
    await renderScreen(ExplorerScreen);
    await emit({ type: 'ready' } as MapEvent);
    await press('locate');
    expect(await seeText(t('explore.locateDenied'))).toBeTruthy();
  });

  it('no espera el GPS: ensenya l\'última posició i després l\'afina', async () => {
    let answer: (value: any) => void = () => undefined;
    jest.spyOn(locationRepository, 'getCurrent').mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
    await renderScreen(ExplorerScreen);
    await emit({ type: 'ready' } as MapEvent);
    await press('locate');
    await waitFor(() => expect(sent('view').at(-1)).toMatchObject({ lat: 42.5255 }), WAIT);
    await act(async () => answer({ latitude: 42.6, longitude: 0.5 }));
    expect(sent('user').at(-1)).toEqual({ type: 'user', at: { lat: 42.6, lng: 0.5 } });
    expect(sent('view').at(-1)).toMatchObject({ lat: 42.6, lng: 0.5 });
  });

  it('si s\'apaga la ubicació del mòbil, el punt desapareix, i torna en encendre-la', async () => {
    const listeners: ((state: any) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((type: any, listener: any) => { if (type === 'change') listeners.push(listener); return { remove: () => undefined } as any; });
    const back = () => act(async () => { listeners.at(-1)!('active'); });
    const available = jest.spyOn(locationRepository, 'isAvailable').mockResolvedValue(false);
    await renderScreen(ExplorerScreen);
    await emit({ type: 'ready' } as MapEvent);
    await waitFor(() => expect(sent('user').at(-1)?.at).toBeTruthy(), WAIT);
    await back();
    await waitFor(() => expect(sent('user').at(-1)?.at).toBeNull(), WAIT);
    available.mockResolvedValue(true);
    await back();
    await waitFor(() => expect(sent('user').at(-1)?.at).toBeTruthy(), WAIT);
  });

  it('un segon toc apaga la ubicació si es veu; si el mapa s\'ha mogut lluny, hi torna', async () => {
    await renderScreen(ExplorerScreen);
    await emit({ type: 'ready' } as MapEvent);
    await press('locate');
    await waitFor(() => expect(sent('view').length).toBeGreaterThan(0), WAIT);
    await emit({ type: 'user-seen', seen: false } as MapEvent);
    const views = sent('view').length;
    await press('locate');
    await waitFor(() => expect(sent('view').length).toBeGreaterThan(views), WAIT);
    await emit({ type: 'user-seen', seen: true } as MapEvent);
    expect(screen.getByLabelText(t('explore.hideLocation'))).toBeTruthy();
    await press('locate');
    expect(sent('user').at(-1)).toEqual({ type: 'user', at: null });
    expect(screen.getByLabelText(t('explore.locate'))).toBeTruthy();
  });

  it('respon les peces del mapa desat, també si no es poden llegir', async () => {
    const read = jest.spyOn(offlineMapRepository, 'readTile').mockResolvedValue('data:image/png;base64,AA');
    await renderScreen(ExplorerScreen);
    await emit({ type: 'tile', key: 'k1', z: 8, x: 1, y: 2 } as MapEvent);
    expect(sent('tile')).toEqual([{ type: 'tile', key: 'k1', uri: 'data:image/png;base64,AA' }]);
    read.mockRejectedValue(new Error('disc'));
    await emit({ type: 'tile', key: 'k2', z: 8, x: 1, y: 2 } as MapEvent);
    await waitFor(() => expect(sent('tile').at(-1)).toEqual({ type: 'tile', key: 'k2', uri: null }), WAIT);
  });

  const retryButton = () => screen.queryByTestId('error-retry');

  it('si no es poden carregar els refugis, queda el mapa amb els baixats i es pot reintentar', async () => {
    const list = jest.spyOn(refugeRepository, 'list').mockRejectedValue(new Error('500'));
    const [saved] = await offlineMapRepository.listRefuges();
    jest.spyOn(offlineMapRepository, 'listRefuges').mockResolvedValue([saved]);
    jest.spyOn(downloadRepository, 'list').mockResolvedValue([]);
    await renderScreen(ExplorerScreen);
    await waitFor(() => expect(retryButton()).toBeTruthy(), WAIT);
    await emit({ type: 'ready' });
    expect(screen.getByTestId('map-tools')).toBeTruthy();
    expect(await screen.findByText(t('explore.listButton', { count: 1 }), {}, WAIT)).toBeTruthy();
    await press('error-retry');
    expect(await screen.findByText(t('state.errorRefuges'), {}, WAIT)).toBeTruthy();
    let answer: (value: Awaited<ReturnType<typeof refugeRepository.list>>) => void = () => undefined;
    list.mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
    await press('error-retry');
    expect(await screen.findByText(t('state.loadingRefuges'), {}, WAIT)).toBeTruthy();
    expect(retryButton()).toBeNull();
    expect(sent('points').at(-1)?.points).toHaveLength(1);
    await act(async () => { answer([saved, { ...saved, id: 'nou' }]); });
    expect(await screen.findByText(t('explore.listButton', { count: 2 }), {}, WAIT)).toBeTruthy();
    expect(retryButton()).toBeNull();
  });

  it('si no es poden carregar i no n\'hi ha cap de baixat, també es veu el mapa i no una llista buida', async () => {
    jest.spyOn(refugeRepository, 'list').mockRejectedValue(new Error('500'));
    jest.spyOn(offlineMapRepository, 'listRefuges').mockResolvedValue([]);
    jest.spyOn(downloadRepository, 'list').mockResolvedValue([]);
    await renderScreen(ExplorerScreen, { mode: 'list' });
    await waitFor(() => expect(retryButton()).toBeTruthy(), WAIT);
    expect(screen.getByTestId('map-tools')).toBeTruthy();
    expect(screen.queryByTestId('show-list')).toBeNull();
    expect(screen.queryByTestId('list-skeleton')).toBeNull();
  });

  it('sense connexió fa servir els refugis desats', async () => {
    const saved = jest.spyOn(offlineMapRepository, 'listRefuges');
    jest.spyOn(NetInfo, 'addEventListener').mockImplementation((listener) => { listener({ isConnected: false } as any); return () => undefined; });
    jest.spyOn(refugeRepository, 'list').mockRejectedValue(new Error('xarxa'));
    await renderScreen(ExplorerScreen, { mode: 'list' });
    expect(await screen.findByTestId('results-count', {}, WAIT)).toBeTruthy();
    expect(saved).toHaveBeenCalled();
  });
});

describe('Mapa baixat, sense connexió', () => {
  const opensAt = async (latitude: number, longitude: number) => {
    await AsyncStorage.setItem('@refugis_map_preferences', JSON.stringify({ showMe: true }));
    jest.spyOn(NetInfo, 'addEventListener').mockImplementation((listener) => { listener({ isConnected: false } as any); return () => undefined; });
    jest.spyOn(refugeRepository, 'list').mockRejectedValue(new Error('xarxa'));
    jest.spyOn(locationRepository, 'getLastKnown').mockResolvedValue({ latitude, longitude } as any);
    jest.spyOn(offlineMapRepository, 'status').mockResolvedValue({ andorra: { progress: 1, isComplete: true, downloadedAt: null, sizeMb: 21 }, baztan: { progress: 1, isComplete: true, downloadedAt: null, sizeMb: 21 } });
    let focus: { lat: number; lng: number } | null = null;
    const Probe = () => { focus = useExplorer().focus; return null; };
    await renderScreen(Probe);
    await waitFor(() => expect(focus).toBeTruthy(), WAIT);
    await act(async () => { await new Promise((done) => { setTimeout(done, 50); }); });
    return focus!;
  };
  it('lluny de les zones baixades, el mapa s’obre a la més propera', async () => {
    const { lat, lng } = await opensAt(41.4, 2.1);
    expect(lat).toBeCloseTo(42.535);
    expect(lng).toBeCloseTo(1.575);
  });
  it('dins d’una zona baixada, s’obre on ets', async () => {
    expect(await opensAt(42.5, 1.5)).toMatchObject({ lat: 42.5, lng: 1.5 });
  });
});

describe('Situar un refugi nou', () => {
  it('el centre del mapa omple les coordenades, i les escrites mouen el mapa', async () => {
    await renderScreen(RefugeFormScreen);
    await mapShown();
    expect(mockOptions).toMatchObject({ picker: true });
    await emit({ type: 'ready' } as MapEvent);
    await emit({ type: 'move', lat: 42.7, lng: 0.6 } as MapEvent);
    await emit({ type: 'move', lat: 42.5241, lng: 0.3471 } as MapEvent);
    expect(screen.getByTestId('latitude').props.value).toBe('42.52410');
    // Al costat de l'Armeña: demana si és el mateix
    expect(await screen.findByTestId('near-same', {}, WAIT)).toBeTruthy();
    await type('latitude', '42.90001');
    await act(async () => { fireEvent(screen.getByTestId('latitude'), 'blur'); });
    expect(sent('view').at(-1)).toMatchObject({ lat: 42.90001, lng: 0.3471 });
    // El mapa hi arriba i arrodoneix: no canvia el que s'ha escrit
    await emit({ type: 'move', lat: 42.900012, lng: 0.347101 } as MapEvent);
    expect(screen.getByTestId('latitude').props.value).toBe('42.90001');
    await press('pick-locate');
    await waitFor(() => expect(sent('view').at(-1)).toMatchObject({ lat: 42.5255 }), WAIT);
  });
});

describe('Corregir on és un refugi', () => {
  const armena = { id: 'armena', latitude: '42.52408', longitude: '0.34708' };

  it('s\'obre on és ara i torna el punt triat a la correcció', async () => {
    await renderScreen(RefugePointScreen, armena);
    await mapShown();
    await emit({ type: 'ready' } as MapEvent);
    expect(mockOptions).toMatchObject({ picker: true, view: { lat: 42.52408, lng: 0.34708, zoom: 15 } });
    // El mapa arrodoneix en obrir-se: encara no s'ha triat res
    await emit({ type: 'move', lat: 42.524083, lng: 0.347077 } as MapEvent);
    expect(screen.getByTestId('latitude').props.value).toBe('42.52408');
    await press('point-here');
    expect(mockNavigation.goBack).toHaveBeenCalled();
    expect(mockNavigation.popTo).not.toHaveBeenCalled();
    await emit({ type: 'move', lat: 42.53, lng: 0.35 } as MapEvent);
    await press('point-here');
    expect(mockNavigation.popTo).toHaveBeenCalledWith('EditRefuge', { id: 'armena', latitude: '42.53000', longitude: '0.35000' });
  });

  it('unes coordenades amb pocs decimals també s\'obren al lloc', async () => {
    await renderScreen(RefugePointScreen, { ...armena, latitude: '42.5', longitude: '0.3' });
    await mapShown();
    expect(mockOptions).toMatchObject({ view: { lat: 42.5, lng: 0.3, zoom: 15 } });
  });
});

describe('Llista', () => {
  it('per zones: cada municipi amb els seus refugis, i l’ordre es manté a dins', async () => {
    const [base] = await refugeRepository.list();
    const made = (id: string, region: string | null, altitude: number) => ({ ...base, id, name: id, region, departement: region && 'Aragón', altitude });
    jest.spyOn(refugeRepository, 'list').mockResolvedValue([made('a', 'Plan', 1000), made('b', 'Benasque', 1200), made('c', null, 3000), made('d', 'Benasque', 2000)] as any);
    await renderScreen(ExplorerScreen, { mode: 'list' });
    await screen.findByTestId('refuge-a', {}, WAIT);
    const lines = () => screen.getAllByTestId(/^(refuge-(?!map|list)|area-)/).map((item) => item.props.testID);
    await press('sort');
    await press('sort-altitude');
    await press('group-town');
    expect(lines()).toEqual(['area-Benasque', 'refuge-d', 'refuge-b', 'area-Plan', 'refuge-a', `area-${t('explore.group.unknown')}`, 'refuge-c']);
    await press('group-all');
    expect(lines()).toEqual(['refuge-c', 'refuge-d', 'refuge-b', 'refuge-a']);
  });

  it('també des de la llista es pot afegir un refugi', async () => {
    await renderScreen(ExplorerScreen, { mode: 'list' });
    await screen.findByTestId('results-count', {}, WAIT);
    await press('propose-refuge-list');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RefugeForm');
  });

  // La llista només pinta les primeres files: cada cas té una sola zona
  it.each([['abcdefg', 'abcde'], ['vwxyz', 'vwxyz']])('una zona amb «%s» n’ensenya «%s»', async (all, first) => {
    const [base] = await refugeRepository.list();
    jest.spyOn(refugeRepository, 'list').mockResolvedValue([...all].map((id) => ({ ...base, id, name: id, region: 'Aston' })));
    await renderScreen(ExplorerScreen, { mode: 'list' });
    await screen.findByTestId(`refuge-${all[0]}`, {}, WAIT);
    await press('sort');
    await press('sort-name');
    await press('group-town');
    const shown = () => screen.getAllByTestId(/^refuge-(?!map|list)/).map((item) => item.props.testID.replace('refuge-', '')).join('');
    await waitFor(() => expect(shown()).toBe(first), WAIT);
    if (all === first) {
      // Amb 5 justos no hi ha res més per veure
      expect(screen.queryByTestId('more-Aston')).toBeNull();
      return;
    }
    expect(screen.getByText(t('explore.group.more', { count: all.length }))).toBeTruthy();
    await press('more-Aston');
    await waitFor(() => expect(shown()).toBe(all), WAIT);
  });

  it('per estat, altitud o places, de més a menys i al revés, i els que no en tenen sempre al final', async () => {
    const [base] = await refugeRepository.list();
    const made = (id: string, condition?: number, altitude?: number, places?: number) => ({ ...base, id, name: id, condition, altitude, places });
    jest.spyOn(refugeRepository, 'list').mockResolvedValue([made('sense'), made('pobre', 0, 1500, 0), made('excellent', 3, 900, 4), made('be', 2, 2400, 12)] as any);
    await renderScreen(ExplorerScreen, { mode: 'list' });
    await screen.findByTestId('refuge-pobre', {}, WAIT);
    const order = () => screen.getAllByTestId(/^refuge-(?!map|list)/).map((item) => item.props.testID.replace('refuge-', ''));
    expect(screen.queryByTestId('sort-reverse')).toBeNull();
    await press('sort');
    await press('sort-condition');
    expect(order()).toEqual(['excellent', 'be', 'pobre', 'sense']);
    await press('sort-reverse');
    expect(order()).toEqual(['pobre', 'be', 'excellent', 'sense']);
    expect(screen.getByText(t('explore.sort.conditionReversed'))).toBeTruthy();
    // Un altre criteri torna a començar de més a menys
    await press('sort');
    await press('sort-altitude');
    expect(order()).toEqual(['be', 'pobre', 'excellent', 'sense']);
    await press('sort-reverse');
    expect(order()).toEqual(['excellent', 'pobre', 'be', 'sense']);
    await press('sort');
    await press('sort-places');
    expect(order()).toEqual(['be', 'excellent', 'pobre', 'sense']);
    await press('sort-reverse');
    expect(order()).toEqual(['pobre', 'excellent', 'be', 'sense']);
  });

  it('s\'ordena per distància, nom o altitud', async () => {
    await renderScreen(ExplorerScreen, { mode: 'list' });
    await screen.findByTestId('results-count', {}, WAIT);
    const order = () => screen.getAllByTestId(/^refuge-(?!map|list)/).map((item) => item.props.testID);
    await press('sort');
    await press('sort-altitude');
    const byAltitude = order();
    await press('sort');
    await press('sort-name');
    expect(order()).not.toEqual(byAltitude);
    await press('sort');
    await press('sort-distance');
    await press(order()[0]);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Refuge', { id: expect.any(String) });
    await press('show-map');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Tabs', { screen: 'Map', params: { mode: 'map' } });
  });
});

describe('Filtres', () => {
  it('no s\'apliquen fins a «Mostrar», i cada pastilla en treu un', async () => {
    await renderScreen(FiltersAndList, { mode: 'list' });
    await screen.findByTestId('results-count', {}, WAIT);
    const count = () => screen.getByTestId('results-count').props.children;
    const before = count();
    // Cap marcat vol dir tots: només es marca el que es vol veure
    expect(screen.getByTestId('kind-open').props.accessibilityState.selected).toBe(false);
    await press('kind-open');
    await press('condition-2');
    await press('condition-3');
    expect(screen.getByTestId('condition-2').props.accessibilityState.checked).toBe(true);
    await press('amenity-cheminee');
    const [lowest, highest] = [screen.getByLabelText(t('explore.filter.minAltitude')), screen.getByLabelText(t('explore.filter.maxAltitude'))];
    await act(async () => { fireEvent(lowest, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } }); });
    await act(async () => { fireEvent(screen.getByLabelText(t('explore.filter.maxPlaces')), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } }); });
    expect(highest).toBeTruthy();
    expect(count()).toBe(before);
    await press('filters-apply');
    expect(mockNavigation.goBack).toHaveBeenCalled();
    expect(count()).not.toBe(before);
    expect(screen.getByLabelText(t('explore.filtersActive', { count: 5 }))).toBeTruthy();
    await press('filters-clear');
    await press('filters-apply');
    expect(count()).toBe(before);
  });
});

describe('Cerca', () => {
  it('un poble filtra i centra el mapa, i es recorda', async () => {
    await renderScreen(SearchAndMap);
    await emit({ type: 'ready' } as MapEvent);
    await waitFor(() => expect(sent('points').at(-1)?.points.length).toBeGreaterThan(5), WAIT);
    await type('search-input', 'seira');
    await press('place-Seira');
    expect(mockNavigation.popTo).toHaveBeenCalledWith('Tabs', { screen: 'Map', params: { mode: 'list' } });
    await waitFor(() => expect(sent('view').length).toBeGreaterThan(0), WAIT);
    await type('search-input', 'zzzzz');
    expect(await seeText(t('explore.search.none', { query: 'zzzzz' }))).toBeTruthy();
    await press('search-clear');
    await act(async () => { fireEvent.press(screen.getAllByText('Seira')[0]); });
    expect(screen.getByTestId('search-input').props.value).toBe('Seira');
  });

  it('la creu d’una cerca recent només treu aquella, i no la busca', async () => {
    const mine = `@refugis_recent_searches:${ME}`;
    await AsyncStorage.setItem(mine, JSON.stringify(['Seira', 'Benasque']));
    // La llista d'abans no deia de quin compte era
    await AsyncStorage.setItem('@refugis_map_preferences', JSON.stringify({ recent: ['Bielsa'] }));
    await renderScreen(SearchAndMap);
    await screen.findByTestId('recent-Seira', {}, WAIT);
    expect(screen.queryByTestId('recent-Bielsa')).toBeNull();
    await press('remove-recent-Seira');
    expect(screen.queryByTestId('recent-Seira')).toBeNull();
    expect(screen.getByTestId('recent-Benasque')).toBeTruthy();
    expect(screen.getByTestId('search-input').props.value).toBe('');
    // En tornar a obrir l'app continua fora
    expect(JSON.parse((await AsyncStorage.getItem(mine))!)).toEqual(['Benasque']);
    expect(await AsyncStorage.getItem('@refugis_map_preferences')).not.toContain('Bielsa');
  });
});

describe('Capes i mapa sense connexió', () => {
  it('canvia la capa i la representació', async () => {
    await renderScreen(LayersAndMap);
    await emit({ type: 'ready' } as MapEvent);
    await press('layer-topo');
    expect(sent('layer').at(-1)).toEqual({ type: 'layer', layer: 'topo' });
    await press('representation-heatmap');
    expect(sent('points').at(-1).representation).toBe('heatmap');
  });

  it('una zona es tria al mapa, es baixa, es pot aturar, es reprèn i s\'elimina', async () => {
    let finish: (done: boolean) => void = () => undefined;
    const partial = { progress: 0.4, isComplete: false, downloadedAt: null, sizeMb: 17 };
    const status = jest.spyOn(offlineMapRepository, 'status').mockResolvedValue({ andorra: partial });
    const download = jest.spyOn(offlineMapRepository, 'download').mockImplementation((_zone, onProgress, signal) => new Promise((resolve) => {
      onProgress(0.2); onProgress(0.2); onProgress(0.4);
      finish = resolve;
      signal.addEventListener('abort', () => resolve(false));
    }));
    await renderScreen(OfflineZonesScreen);
    await emit({ type: 'ready' } as MapEvent);
    await emit({ type: 'area', id: 'andorra' });
    expect(screen.getByTestId('zone-name')).toHaveTextContent('Andorra');
    expect(sent('areas').at(-1)).toMatchObject({ selected: 'andorra' });
    await press('offline-download');
    expect(download.mock.calls[0][0]).toBe('andorra');
    expect(screen.getByTestId('offline-summary')).toHaveTextContent(/40/);
    // Mentre una es baixa, una altra espera torn, i se'n pot desdir
    await press('zone-next');
    await press('offline-download');
    expect(await seeText(t('layers.waiting'))).toBeTruthy();
    await press('offline-stop');
    expect(download).toHaveBeenCalledTimes(1);
    await press('zone-previous');
    await press('offline-stop');
    await screen.findByTestId('offline-download', {}, WAIT);
    expect(screen.queryByText(t('layers.failed'))).toBeNull();
    // Si falla sense que ningú l'aturi, s'avisa
    await press('offline-download');
    await act(async () => { finish(false); });
    expect(await seeText(t('layers.failed'))).toBeTruthy();
    await press('offline-download');
    status.mockResolvedValue({ andorra: { progress: 1, isComplete: true, downloadedAt: '2026-12-01T10:00:00Z', sizeMb: 20 } });
    await act(async () => { finish(true); });
    await screen.findByTestId('offline-delete', {}, WAIT);
    expect(sent('areas').at(-1).areas.find((area: { id: string }) => area.id === 'andorra').state).toBe('ready');
    const remove = jest.spyOn(offlineMapRepository, 'remove');
    status.mockResolvedValue({});
    await press('offline-delete');
    expect(remove).toHaveBeenCalledWith('andorra');
    await screen.findByTestId('offline-download', {}, WAIT);
  });
});

describe('Desats', () => {
  it('els visitats surten per anys', async () => {
    await renderScreen(SavedScreen, { list: 'visited' });
    expect(await seeText(t('saved.highest'))).toBeTruthy();
    await press('saved-list-favourites');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Tabs', { screen: 'Saved', params: { list: 'favourites' } });
  });

  it('buit porta al mapa, i un error que dura es pot reintentar', async () => {
    const list = jest.spyOn(userRepository, 'listFavourites').mockRejectedValue(new Error('500'));
    const wait = await renderWithClock(SavedScreen, 'saved-screen');
    await wait(PATIENCE - 1_000);
    expect(screen.queryByText(t('state.errorSaved'))).toBeNull();
    expect(list.mock.calls.length).toBeGreaterThan(1);
    await wait(1_500);
    expect(screen.getByText(t('state.errorSaved'))).toBeTruthy();
    jest.useRealTimers();
    list.mockResolvedValue([]);
    await press('error-retry');
    await press('saved-open-map');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Tabs', { screen: 'Map' });
  });

  it('sense el perfil no diu que no hi ha res desat: ho torna a demanar sola i, si dura, avisa', async () => {
    const profile = jest.spyOn(userRepository, 'getById').mockResolvedValue(null);
    const wait = await renderWithClock(SavedScreen, 'saved-screen');
    await wait(PATIENCE - 1_000);
    expect(screen.queryByText(t('saved.emptyTitle'))).toBeNull();
    expect(screen.queryByText(t('state.errorSaved'))).toBeNull();
    await wait(1_500);
    expect(screen.getByText(t('state.errorSaved'))).toBeTruthy();
    jest.useRealTimers();
    profile.mockRestore();
    await press('error-retry');
    expect((await screen.findAllByTestId(/^refuge-/, {}, WAIT)).length).toBeGreaterThan(0);
    expect(screen.queryByText(t('state.errorSaved'))).toBeNull();
  });

  it('sense connexió, l\'error no culpa el servidor', async () => {
    jest.spyOn(NetInfo, 'addEventListener').mockImplementation((listener) => { listener({ isConnected: false } as any); return () => undefined; });
    jest.spyOn(userRepository, 'listFavourites').mockRejectedValue(new Error('network'));
    await renderScreen(SavedScreen);
    expect(await seeText(t('state.errorOffline'))).toBeTruthy();
    expect(screen.queryByText(t('state.errorText'))).toBeNull();
  });
});

describe('Allaus', () => {
  it('l’interruptor pinta les zones sota els refugis i les torna a treure', async () => {
    await renderScreen(LayersAndMap);
    await emit({ type: 'ready' } as MapEvent);
    await screen.findByTestId('toggle-avalanches', {}, WAIT);
    expect(sent('zones')).toHaveLength(0);
    await press('toggle-avalanches');
    expect(screen.getByTestId('toggle-avalanches').props.accessibilityState.checked).toBe(true);
    const { zones } = sent('zones').at(-1);
    expect(zones).toHaveLength(40);
    // D'Aragó no se'n pot ensenyar el nivell: hi ha la zona, sense color
    expect(zones.filter((zone: any) => zone.color === null)).toHaveLength(20);
    await press('toggle-avalanches');
    expect(sent('zones').at(-1).zones).toEqual([]);
  });

  it('fora de temporada no hi ha res per encendre', async () => {
    const list = jest.spyOn(avalancheRepository, 'listZones').mockResolvedValue([]);
    await renderScreen(MapLayersScreen);
    await waitFor(() => expect(list).toHaveBeenCalled(), WAIT);
    await screen.findByTestId('representation', {}, WAIT);
    expect(screen.queryByTestId('toggle-avalanches')).toBeNull();
  });
});
