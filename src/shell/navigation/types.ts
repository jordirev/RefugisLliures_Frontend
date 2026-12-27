import type { NavigatorScreenParams } from '@react-navigation/native';

export type RefugeSection = 'info' | 'experiences' | 'doubts' | 'photos';
export type ReportTarget = 'media' | 'experience' | 'doubt' | 'answer';

export type TabParamList = {
  Map: { mode?: 'map' | 'list' } | undefined;
  Saved: { list?: 'favourites' | 'visited' | 'downloaded' } | undefined;
  Renovations: { list?: 'all' | 'mine' } | undefined;
  Profile: undefined;
};

/** Totes les pantalles de l'app i què necessita cadascuna. */
export type RootStackParamList = {
  // Entrada
  Login: undefined;
  SignUp: { step?: string } | undefined;
  VerifyEmail: { email: string };
  ResetPassword: { email?: string } | undefined;
  AgeGate: undefined;
  Terms: undefined;
  // Mapa
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Search: undefined;
  Filters: undefined;
  MapLayers: undefined;
  OfflineZones: undefined;
  // Refugi
  Refuge: { id: string; section?: RefugeSection };
  RefugeVisits: { id: string; date?: string };
  ExperienceForm: { refugeId: string; experienceId?: string };
  VisitReport: { refugeId: string };
  UploadPhotos: { refugeId: string };
  PhotoViewer: { refugeId: string; photoKey: string };
  Report: { target: ReportTarget; id: string; refugeId: string };
  /** Sense refugi, diu on ets tu. */
  Emergency: { refugeId?: string } | undefined;
  // Reformes
  Renovation: { id: string };
  RenovationForm: { id?: string; refugeId?: string } | undefined;
  // Perfil
  Notices: undefined;
  /** El que s'ha escrit i encara no és al servidor. */
  Unsent: undefined;
  Settings: undefined;
  /** `photo`: s'hi entra per canviar la foto. */
  EditProfile: { photo?: boolean } | undefined;
  ProfilePhoto: undefined;
  Language: undefined;
  Appearance: undefined;
  Notifications: undefined;
  ChangeEmail: undefined;
  ChangePassword: undefined;
  DeleteAccount: { confirm?: boolean } | undefined;
  Help: undefined;
  About: undefined;
  // Propostes i moderació
  MyProposals: undefined;
  ManageProposals: undefined;
  /** `review` obre la vista de qui administra. */
  Proposal: { id: string; review?: boolean };
  RejectProposal: { id: string };
  /** `queued`: un refugi que es va desar sense cobertura i no s'ha pogut enviar. */
  RefugeForm: { step?: string; queued?: string } | undefined;
  /** `section`: l'apartat que s'obre d'entrada. `latitude` i `longitude` arriben del mapa, quan s'hi ha triat un punt. */
  EditRefuge: { id: string; section?: 'amenities'; latitude?: string; longitude?: string };
  RefugePoint: { id: string; latitude: string; longitude: string };
  DeleteRefuge: { id: string };
  Reports: undefined;
  ReviewReport: { id: string };
  ReviewText: { id: string };
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
