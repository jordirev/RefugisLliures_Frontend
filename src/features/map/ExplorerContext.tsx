import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRefuges } from '../../hooks/useRefugesQuery';
import type { Location } from '../../models';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../contexts/AuthContext';
import { locationRepository, offlineMapRepository, type UserCoordinates } from '../../repositories';
import { useIsOffline } from '../shared/useConnectivity';
import { distanceKm } from '../shared/refugeView';
import { filterRefuges, NO_FILTERS, type RefugeFilters } from './filters';

export type MapLayer = 'osm' | 'topo';
export type Representation = 'cluster' | 'heatmap';
export type SortBy = 'distance' | 'name' | 'altitude';
/** On ha d'anar el mapa. `id` canvia a cada petició: demanar dues vegades el mateix lloc també el mou. */
export interface MapFocus { id: number; lat: number; lng: number; zoom: number }

const PREFERENCES_KEY = '@refugis_map_preferences';
const MAX_RECENT = 5;
interface Preferences { layer: MapLayer; representation: Representation; recent: string[] }
const DEFAULTS: Preferences = { layer: 'osm', representation: 'cluster', recent: [] };

interface ExplorerValue extends Preferences {
  isOffline: boolean;
  all: readonly Location[];
  results: readonly Location[];
  isLoading: boolean;
  isError: boolean;
  retry: () => void;
  filters: RefugeFilters;
  setFilters: (filters: RefugeFilters) => void;
  sortBy: SortBy;
  setSortBy: (sort: SortBy) => void;
  selected: Location | null;
  select: (id: string | null) => void;
  focus: MapFocus | null;
  /** Centra el mapa en un refugi i el deixa triat. */
  showOnMap: (refuge: Location) => void;
  showArea: (refuges: readonly Location[]) => void;
  userLocation: UserCoordinates | null;
  /** Fals si no hi ha permís o el GPS no respon. */
  locate: () => Promise<UserCoordinates | null>;
  setLayer: (layer: MapLayer) => void;
  setRepresentation: (representation: Representation) => void;
  addRecent: (query: string) => void;
}

const ExplorerContext = createContext<ExplorerValue | null>(null);
const NO_REFUGES: readonly Location[] = [];

/** Façana de l'exploració: refugis, filtres, tria i preferències del mapa, compartits per mapa, llista, cerca i filtres. */
export function ExplorerProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isOfflineMode } = useAuth();
  const noSignal = useIsOffline();
  const isOffline = noSignal || isOfflineMode;
  const { data, isLoading, isError, refetch } = useRefuges(undefined, isAuthenticated);
  const downloaded = useQuery({ queryKey: ['offline-refuges'], queryFn: () => offlineMapRepository.listRefuges(), enabled: isOffline && !data, networkMode: 'always' });
  const [filters, setFilters] = useState(NO_FILTERS);
  const [chosenSort, setSortBy] = useState<SortBy | null>(null);
  const [selectedId, select] = useState<string | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [userLocation, setUserLocation] = useState<UserCoordinates | null>(null);
  const [preferences, setPreferences] = useState(DEFAULTS);

  useEffect(() => {
    AsyncStorage.getItem(PREFERENCES_KEY).then((saved) => saved && setPreferences({ ...DEFAULTS, ...JSON.parse(saved) })).catch(() => undefined);
    // Sense demanar permís: el permís només es demana quan algú toca «La meva ubicació»
    locationRepository.getLastKnown().then((position) => {
      if (!position) return;
      setUserLocation(position);
      setFocus((current) => current ?? { id: 1, lat: position.latitude, lng: position.longitude, zoom: 10 });
    }).catch(() => undefined);
  }, []);

  const update = useCallback((change: Partial<Preferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...change };
      AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, []);
  const moveTo = useCallback((lat: number, lng: number, zoom: number) => setFocus((current) => ({ id: (current?.id ?? 0) + 1, lat, lng, zoom })), []);
  const showOnMap = useCallback((refuge: Location) => {
    select(refuge.id);
    moveTo(refuge.coord.lat, refuge.coord.long, 13);
  }, [moveTo]);
  const showArea = useCallback((refuges: readonly Location[]) => {
    if (!refuges.length) return;
    select(null);
    const average = (pick: (refuge: Location) => number) => refuges.reduce((sum, refuge) => sum + pick(refuge), 0) / refuges.length;
    moveTo(average((refuge) => refuge.coord.lat), average((refuge) => refuge.coord.long), refuges.length > 1 ? 11 : 13);
  }, [moveTo]);
  const locate = useCallback(async () => {
    const position = await locationRepository.getCurrent();
    if (!position) return null;
    setUserLocation(position);
    moveTo(position.latitude, position.longitude, 12);
    return position;
  }, [moveTo]);

  const all = data ?? (isOffline ? downloaded.data : undefined) ?? NO_REFUGES;
  const sortBy = chosenSort ?? (userLocation ? 'distance' : 'name');
  const results = useMemo(() => {
    const found = filterRefuges(all, filters);
    if (sortBy === 'distance' && userLocation) {
      const distance = new Map(found.map((refuge) => [refuge.id, distanceKm(userLocation, refuge.coord)]));
      return found.sort((a, b) => distance.get(a.id)! - distance.get(b.id)!);
    }
    if (sortBy === 'altitude') return found.sort((a, b) => (b.altitude ?? 0) - (a.altitude ?? 0));
    return found.sort((a, b) => a.name.localeCompare(b.name));
  }, [all, filters, sortBy, userLocation]);
  const selected = useMemo(() => all.find((refuge) => refuge.id === selectedId) ?? null, [all, selectedId]);

  const value = useMemo<ExplorerValue>(() => ({
    ...preferences, isOffline, all, results, isLoading, isError: isError && !isOffline && all.length === 0, retry: refetch, filters, setFilters, sortBy, setSortBy, selected, select, focus, showOnMap, showArea, userLocation, locate,
    setLayer: (layer) => update({ layer }),
    setRepresentation: (representation) => update({ representation }),
    addRecent: (query) => update({ recent: [query, ...preferences.recent.filter((item) => item !== query)].slice(0, MAX_RECENT) }),
  }), [preferences, isOffline, all, results, isLoading, isError, refetch, filters, sortBy, selected, focus, showOnMap, showArea, userLocation, locate, update]);
  return <ExplorerContext.Provider value={value}>{children}</ExplorerContext.Provider>;
}

export function useExplorer(): ExplorerValue {
  const value = useContext(ExplorerContext);
  if (!value) throw new Error('useExplorer ha d’anar dins d’ExplorerProvider');
  return value;
}
