import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRefuges } from '../../hooks/useRefugesQuery';
import type { Location } from '../../models';
import { useQuery } from '@tanstack/react-query';
import { contains, MAP_ZONES } from '../../config/mapZones';
import { queryKeys } from '../../config/queryClient';
import { useAuth } from '../../contexts/AuthContext';
import { downloadRepository, locationRepository, offlineMapRepository, type UserCoordinates } from '../../repositories';
import { useIsOffline } from '../shared/useConnectivity';
import { distanceKm } from '../shared/refugeView';
import { filterRefuges, NO_FILTERS, type RefugeFilters } from './filters';
import { canReverse as canReverseSort, createSorter, rankNames, type SortBy } from './sorting';

export type { SortBy };

export type MapLayer = 'osm' | 'topo';
export type Representation = 'cluster' | 'heatmap';
/** On ha d'anar el mapa. `id` canvia a cada petició: demanar dues vegades el mateix lloc també el mou. */
export interface MapFocus { id: number; lat: number; lng: number; zoom: number }

const PREFERENCES_KEY = '@refugis_map_preferences';
const MAX_RECENT = 5;
const recentKey = (uid: string) => `@refugis_recent_searches:${uid}`;
interface Preferences { layer: MapLayer; representation: Representation; /** Fals si l'usuari ha apagat la ubicació: no torna sola en obrir l'app. */ showMe: boolean; /** Zones d'allaus pintades al mapa. */ showAvalanches: boolean }
const DEFAULTS: Preferences = { layer: 'osm', representation: 'cluster', showMe: true, showAvalanches: false };

interface ExplorerValue extends Preferences {
  /** Últimes cerques d'aquest compte. */
  recent: readonly string[];
  isOffline: boolean;
  all: readonly Location[];
  results: readonly Location[];
  isLoading: boolean;
  /** No s'ha pogut carregar la llista, tot i tenir connexió: `all` només té els baixats. */
  isError: boolean;
  /** Torna a demanar la llista i diu si ha tornat a fallar. */
  retry: () => Promise<{ isError: boolean }>;
  /** La llista classificada per municipis. No canvia l'ordre, ni el mapa. */
  byTown: boolean;
  setByTown: (byTown: boolean) => void;
  filters: RefugeFilters;
  setFilters: (filters: RefugeFilters) => void;
  sortBy: SortBy;
  setSortBy: (sort: SortBy) => void;
  /** Si l'ordre triat es pot girar, i si ho està. */
  canReverse: boolean;
  isReversed: boolean;
  reverseSort: () => void;
  selected: Location | null;
  select: (id: string | null) => void;
  focus: MapFocus | null;
  /** Centra el mapa en un refugi i el deixa triat. */
  showOnMap: (refuge: Location) => void;
  showArea: (refuges: readonly Location[]) => void;
  userLocation: UserCoordinates | null;
  /** Fals si no hi ha permís o el GPS no respon. */
  locate: () => Promise<UserCoordinates | null>;
  /** L'usuari ha demanat veure's al mapa. */
  isLocated: boolean;
  hideLocation: () => void;
  setLayer: (layer: MapLayer) => void;
  setRepresentation: (representation: Representation) => void;
  setShowAvalanches: (show: boolean) => void;
  addRecent: (query: string) => void;
  removeRecent: (query: string) => void;
}

const ExplorerContext = createContext<ExplorerValue | null>(null);
/** Si l'última posició coneguda queda més lluny que això de la bona, el mapa es torna a centrar. */
const FAR_KM = 0.05;
/** La posició amb què s'obre el mapa, abans que ningú l'hagi mogut. */
const FIRST = 1;
const NO_REFUGES: readonly Location[] = [];
/** Quan no arriba la llista del servidor: els refugis del mapa baixat i, per davant, els que s'han baixat sencers. */
async function listOffline() {
  const [onMap, copies] = await Promise.all([offlineMapRepository.listRefuges(), downloadRepository.isAvailable ? downloadRepository.list() : []]);
  const whole = copies.map((copy) => copy.refuge);
  const ids = new Set(whole.map((refuge) => refuge.id));
  return [...whole, ...onMap.filter((refuge) => !ids.has(refuge.id))];
}

/** A sota de les baixades: en baixar o treure un refugi, aquesta llista també es torna a llegir. */
const OFFLINE_KEY = [...queryKeys.downloads(), 'explorer'] as const;

/** Façana de l'exploració: refugis, filtres, tria i preferències del mapa, compartits per mapa, llista, cerca i filtres. */
export function ExplorerProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, isAuthenticated, isOfflineMode } = useAuth();
  const uid = firebaseUser?.uid;
  const noSignal = useIsOffline();
  const isOffline = noSignal || isOfflineMode;
  const { data, isLoading, isError, refetch } = useRefuges(undefined, isAuthenticated);
  const isMissing = !data && (isOffline || isError);
  const downloaded = useQuery({ queryKey: OFFLINE_KEY, queryFn: listOffline, enabled: isMissing, networkMode: 'always' });
  const [filters, setFilters] = useState(NO_FILTERS);
  const [chosen, setChosen] = useState<{ sort: SortBy; reversed: boolean } | null>(null);
  const [byTown, setByTown] = useState(false);
  const [selectedId, select] = useState<string | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [userLocation, setUserLocation] = useState<UserCoordinates | null>(null);
  const [isLocated, setIsLocated] = useState(false);
  const request = useRef(0);
  const [preferences, setPreferences] = useState(DEFAULTS);
  const [recent, setRecent] = useState<readonly string[]>([]);
  const lastUid = useRef<string | undefined>(undefined);

  useEffect(() => {
    // Diuen on vol anar algú: són de cada compte, i en sortir s'esborren del telèfon
    const previous = lastUid.current;
    lastUid.current = uid;
    setRecent([]);
    if (previous && previous !== uid) AsyncStorage.removeItem(recentKey(previous)).catch(() => undefined);
    if (!uid) return undefined;
    let stale = false;
    AsyncStorage.getItem(recentKey(uid)).then((saved) => { if (saved && !stale) setRecent(JSON.parse(saved)); }).catch(() => undefined);
    return () => { stale = true; };
  }, [uid]);

  useEffect(() => {
    AsyncStorage.getItem(PREFERENCES_KEY).then((saved) => {
      // Abans les cerques recents es desaven aquí, sense dir de qui eren
      const { recent: shared, ...own } = saved ? JSON.parse(saved) : {} as { recent?: unknown };
      const stored: Preferences = { ...DEFAULTS, ...own };
      if (shared) AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(stored)).catch(() => undefined);
      if (saved) setPreferences(stored);
      return stored.showMe;
    }, () => DEFAULTS.showMe).then((showMe) => {
      // Sense demanar permís: el permís només es demana quan algú toca «La meva ubicació»
      return showMe ? locationRepository.getLastKnown() : null;
    }).then((position) => {
      if (!position) return;
      setUserLocation(position);
      setFocus((current) => current ?? { id: FIRST, lat: position.latitude, lng: position.longitude, zoom: 10 });
    }).catch(() => undefined);
  }, []);

  const { showMe } = preferences;
  useEffect(() => {
    // Si s'apaga la ubicació del mòbil, el punt ja no diu res de cert: es treu, i torna en encendre-la
    const check = async () => {
      if (!(await locationRepository.isAvailable())) {
        setUserLocation(null);
        setIsLocated(false);
      } else if (showMe) {
        const position = await locationRepository.getLastKnown();
        setUserLocation((current) => current ?? position);
      }
    };
    const run = () => void check().catch(() => undefined);
    const listeners = [AppState.addEventListener('change', (state) => state === 'active' && run())];
    // A Android, baixar la barra de dalt i tocar-hi l'interruptor no fa sortir de l'app: només li treu el focus
    if (Platform.OS === 'android') listeners.push(AppState.addEventListener('focus', run));
    return () => listeners.forEach((listener) => listener.remove());
  }, [showMe]);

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
    request.current += 1;
    const id = request.current;
    const place = (position: UserCoordinates) => {
      setUserLocation(position);
      moveTo(position.latitude, position.longitude, 12);
      setIsLocated(true);
      update({ showMe: true });
      return position;
    };
    // El GPS pot trigar uns quants segons: mentrestant, s'ensenya l'última posició que se'n sap
    const last = await locationRepository.getLastKnown().catch(() => null);
    if (!last) {
      const position = await locationRepository.getCurrent();
      return position && id === request.current ? place(position) : position;
    }
    void locationRepository.getCurrent().then((position) => {
      if (!position || id !== request.current) return;
      setUserLocation(position);
      if (distanceKm(last, { lat: position.latitude, long: position.longitude }) > FAR_KM) moveTo(position.latitude, position.longitude, 12);
    }).catch(() => undefined);
    return place(last);
  }, [moveTo, update]);
  const hideLocation = useCallback(() => {
    request.current += 1;
    setUserLocation(null);
    setIsLocated(false);
    update({ showMe: false });
  }, [update]);

  // Obrir l'app sense connexió lluny de la zona baixada deixava el mapa en blanc: s'obre a la més propera
  const opensEmpty = isOffline && !data && !!downloaded.data && focus?.id === FIRST;
  useEffect(() => {
    if (!opensEmpty || !focus) return undefined;
    let stale = false;
    const here = { latitude: focus.lat, longitude: focus.lng };
    offlineMapRepository.status().then((zones) => {
      const ready = MAP_ZONES.filter(({ id }) => zones[id]?.isComplete);
      if (stale || !ready.length || ready.some(({ bounds }) => contains(bounds, focus.lat, focus.lng))) return;
      const centres = ready.map(({ bounds }) => ({ lat: (bounds.north + bounds.south) / 2, long: (bounds.east + bounds.west) / 2 }));
      const [nearest] = centres.sort((a, b) => distanceKm(here, a) - distanceKm(here, b));
      moveTo(nearest.lat, nearest.long, 10);
    }).catch(() => undefined);
    return () => { stale = true; };
  }, [opensEmpty, focus, moveTo]);

  // Mentre es torna a demanar la llista, els baixats no marxen del mapa
  const all = data ?? (isMissing || isLoading ? downloaded.data : undefined) ?? NO_REFUGES;
  const byDefault = userLocation ? 'distance' : 'name';
  const sortBy = chosen && (chosen.sort !== 'distance' || userLocation) ? chosen.sort : byDefault;
  const canReverse = canReverseSort(sortBy);
  const isReversed = canReverse && !!chosen?.reversed;
  const setSortBy = useCallback((sort: SortBy) => setChosen({ sort, reversed: false }), []);
  const reverseSort = useCallback(() => setChosen((current) => current && { ...current, reversed: !current.reversed }), []);
  const names = useMemo(() => rankNames(all), [all]);
  const sorter = useMemo(() => createSorter(filterRefuges(all, filters), names), [all, filters, names]);
  const results = useMemo(() => sorter(sortBy, isReversed, userLocation), [sorter, sortBy, isReversed, userLocation]);
  const selected = useMemo(() => all.find((refuge) => refuge.id === selectedId) ?? null, [all, selectedId]);

  const saveRecent = useCallback((next: readonly string[]) => {
    setRecent(next);
    if (uid) AsyncStorage.setItem(recentKey(uid), JSON.stringify(next)).catch(() => undefined);
  }, [uid]);

  const value = useMemo<ExplorerValue>(() => ({
    ...preferences, recent, isOffline, all, results, isLoading, isError: isError && isMissing && !isOffline, retry: refetch, byTown, setByTown, filters, setFilters, sortBy, setSortBy, canReverse, isReversed, reverseSort, selected, select, focus, showOnMap, showArea, userLocation, locate, isLocated, hideLocation,
    setLayer: (layer) => update({ layer }),
    setRepresentation: (representation) => update({ representation }),
    setShowAvalanches: (showAvalanches) => update({ showAvalanches }),
    addRecent: (query) => saveRecent([query, ...recent.filter((item) => item !== query)].slice(0, MAX_RECENT)),
    removeRecent: (query) => saveRecent(recent.filter((item) => item !== query)),
  }), [preferences, recent, saveRecent, isOffline, all, results, isLoading, isError, isMissing, refetch, byTown, filters, sortBy, setSortBy, canReverse, isReversed, reverseSort, selected, focus, showOnMap, showArea, userLocation, locate, isLocated, hideLocation, update]);
  return <ExplorerContext.Provider value={value}>{children}</ExplorerContext.Provider>;
}

export function useExplorer(): ExplorerValue {
  const value = useContext(ExplorerContext);
  if (!value) throw new Error('useExplorer ha d’anar dins d’ExplorerProvider');
  return value;
}
