import { Linking } from 'react-native';
import { getStateFromPath, type LinkingOptions } from '@react-navigation/native';
import { refreshAfter } from '../../hooks/usePush';
import { pushRepository, type OpenedNotification } from '../../repositories';
import { isDay } from '../../utils/dates';
import { isSafeId } from '../../utils/ids';
import type { RefugeSection, ReportTarget, RootStackParamList, TabParamList } from './types';

const ID_PARAMS = ['id', 'refugeId', 'experienceId', 'renovationId'];
type LinkState = NonNullable<ReturnType<typeof getStateFromPath>>;
type ListOf<Tab extends 'Saved' | 'Renovations'> = NonNullable<NonNullable<TabParamList[Tab]>['list']>;

const REQUIRED: Record<string, readonly string[]> = { Report: ['target', 'id', 'refugeId'], RefugePoint: ['latitude', 'longitude'], ProposalPoint: ['latitude', 'longitude'] };
const SAVED: readonly ListOf<'Saved'>[] = ['favourites', 'visited', 'downloaded'];
const RENOVATIONS: readonly ListOf<'Renovations'>[] = ['all', 'mine'];
const SECTIONS: readonly RefugeSection[] = ['info', 'experiences', 'doubts', 'photos'];
const TARGETS: readonly ReportTarget[] = ['media', 'experience', 'doubt', 'answer'];
const CHOICES: Record<string, { key: string; values: readonly string[] }> = {
  Saved: { key: 'list', values: SAVED },
  Renovations: { key: 'list', values: RENOVATIONS },
  Refuge: { key: 'section', values: SECTIONS },
  Report: { key: 'target', values: TARGETS },
};
const isCoordinate = (value: unknown, max: number) => typeof value === 'string' && value.trim() !== '' && Math.abs(Number(value)) <= max;

function hasWhatItNeeds(name: string, params: Record<string, unknown>): boolean {
  const choice = CHOICES[name];
  return (REQUIRED[name] ?? []).every((key) => typeof params[key] === 'string' && params[key] !== '')
    && (!choice || params[choice.key] === undefined || choice.values.includes(params[choice.key] as string))
    && (params.latitude === undefined || isCoordinate(params.latitude, 90))
    && (params.longitude === undefined || isCoordinate(params.longitude, 180));
}

function isSafeState(state: LinkState): boolean {
  return state.routes.every((route) => {
    const params = (route.params ?? {}) as Record<string, unknown>;
    const ids = route.name === 'Report' ? ID_PARAMS.filter((key) => key !== 'id') : ID_PARAMS;
    return ids.every((key) => params[key] === undefined || isSafeId(params[key]))
      && (params.date === undefined || isDay(params.date))
      && hasWhatItNeeds(route.name, params)
      && (!route.state || isSafeState(route.state as LinkState));
  });
}

const PREFIX = 'refugislliures://';
const urlOf = ({ path, kind }: OpenedNotification) => {
  if (kind) refreshAfter(kind);
  return PREFIX + path;
};

export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [PREFIX],
  getInitialURL: () => {
    const opened = pushRepository.takeOpened();
    return opened ? urlOf(opened) : Linking.getInitialURL();
  },
  subscribe: (listener) => {
    const links = Linking.addEventListener('url', ({ url }) => listener(url));
    const stopOpened = pushRepository.onOpened((opened) => listener(urlOf(opened)));
    return () => { links.remove(); stopOpened(); };
  },
  getStateFromPath: (path, options) => {
    const state = getStateFromPath(path, options);
    return state && isSafeState(state) ? state : undefined;
  },
  config: {
    initialRouteName: 'Tabs',
    screens: {
      Login: 'entrar',
      SignUp: 'registre',
      VerifyEmail: 'verificar',
      ResetPassword: 'recuperar',
      AgeGate: 'edat',
      Terms: 'termes',
      Tabs: { screens: { Map: '', Saved: 'desats', Renovations: 'reformes', Profile: 'perfil' } },
      Search: 'cerca',
      Filters: 'filtres',
      MapLayers: 'capes',
      OfflineZones: 'mapa-sense-connexio',
      Refuge: 'refugi/:id',
      RefugeVisits: 'refugi/:id/visites',
      ExperienceForm: 'refugi/:refugeId/experiencia',
      VisitReport: 'refugi/:refugeId/hi-he-estat',
      UploadPhotos: 'refugi/:refugeId/pujar-fotos',
      PhotoViewer: 'refugi/:refugeId/foto',
      Report: 'denunciar',
      Emergency: { path: 'emergencia/:refugeId?', alias: ['refugi/:refugeId/emergencia'] },
      Renovation: 'reforma/:id',
      RenovationResult: 'reforma/:id/com-ha-anat',
      RenovationForm: 'organitzar-reforma',
      Notices: 'avisos',
      Unsent: 'per-enviar',
      Settings: 'configuracio',
      EditProfile: 'editar-perfil',
      ProfilePhoto: 'foto-perfil',
      Language: 'idioma',
      Appearance: 'aparenca',
      Notifications: 'notificacions',
      ChangeEmail: 'canviar-correu',
      ChangePassword: { path: 'canviar-contrasenya' },
      DeleteAccount: 'eliminar-compte',
      MyData: 'les-meves-dades',
      Help: 'ajuda',
      About: 'sobre',
      MyProposals: 'propostes',
      ManageProposals: 'gestio-propostes',
      Proposal: 'proposta/:id',
      ProposalPoint: 'proposta/:id/mapa',
      RejectProposal: 'proposta/:id/rebutjar',
      RefugeForm: 'refugi-nou',
      EditRefuge: 'refugi/:id/editar',
      RefugePoint: 'refugi/:id/editar/mapa',
      DeleteRefuge: 'refugi/:id/eliminar',
      Reports: 'denuncies',
      ReviewReport: 'denuncia/:id',
      ReviewText: 'denuncia-text/:id',
    },
  },
};
