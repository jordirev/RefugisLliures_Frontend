/**
 * Contractes d'accés a dades (patró Repository).
 *
 * La interfície i els hooks només coneixen aquestes interfícies i els models de domini.
 * D'on surten les dades (API, memòria) es decideix a `index.ts`.
 */
import type {
  Answer, AvalancheZone, Doubt, Experience, ImageMetadata, Location, MediaReport, MediaReportAction, MediaReportReason, ModerationNotice, NotificationKind, NotificationSettings,
  RefugeProposal, RefugeProposalStatus, RefugeVisit, Renovation, TextReport, TextReportKind, User, VisitedRefuge,
} from '../models';
import type { LoginData, SignUpData } from '../services/AuthService';
import type { CreateRenovationRequest, UpdateRenovationRequest } from '../services/RenovationService';
import type { MediaUploadResult, PickedAsset, PreparedMediaFile, UploadFilesParams } from '../services/MediaUploadService';
import type { UserUpdateData } from '../services/UsersService';

export type { MediaUploadResult, PreparedMediaFile } from '../services/MediaUploadService';

/** La part de l'usuari de Firebase que fa servir l'app. */
export interface SessionUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  providerData?: readonly { providerId: string; email: string | null }[];
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
}

export interface SessionRepository {
  onChange(callback: (user: SessionUser | null) => void): () => void;
  currentUser(): SessionUser | null;
  signIn(data: LoginData): Promise<unknown>;
  signInWithGoogle(): Promise<unknown>;
  signUp(data: SignUpData): Promise<unknown>;
  signOut(): Promise<void>;
  deleteAccount(password?: string): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  resendVerification(): Promise<void>;
  reload(): Promise<void>;
  refreshToken(): Promise<string | null>;
  changePassword(current: string, next: string): Promise<void>;
  /** Per a qui només entra amb Google: des d'aleshores també pot entrar amb contrasenya. */
  createPassword(next: string): Promise<void>;
  changeEmail(password: string, email: string): Promise<void>;
  isAdmin(): Promise<boolean>;
  usesPassword(): boolean;
  canUseGoogle(): boolean;
}

export interface UserRepository {
  getById(uid: string, token?: string): Promise<User | null>;
  update(uid: string, data: UserUpdateData, token?: string): Promise<User | null>;
  confirmAge(uid: string, birthDate: string): Promise<User | null>;
  deleteAvatar(uid: string): Promise<boolean>;
  listFavourites(uid: string): Promise<Location[] | null>;
  addFavourite(uid: string, refugeId: string): Promise<Location | null>;
  removeFavourite(uid: string, refugeId: string): Promise<boolean>;
  listVisited(uid: string): Promise<Location[] | null>;
  listVisitedWithDates(uid: string): Promise<VisitedRefuge[]>;
  /** `visitedOn` és el dia de la visita (AAAA-MM-DD). Si ja era visitat, només n'actualitza la data. */
  addVisited(uid: string, refugeId: string, visitedOn?: string): Promise<Location | null>;
  removeVisited(uid: string, refugeId: string): Promise<boolean>;
}

export interface RefugeRepository {
  list(filters?: Record<string, any>): Promise<Location[]>;
  getById(id: string): Promise<Location | null>;
  getElevation(lat: number, lng: number): Promise<number | null>;
}

export interface CreateExperienceInput { refuge_id: string; comment: string; condition: number; visited_on?: string }
export interface UpdateExperienceInput { comment?: string; condition: number; visited_on?: string }

export interface ExperienceRepository {
  listByRefuge(refugeId: string): Promise<Experience[]>;
  create(input: CreateExperienceInput): Promise<{ experience: Experience; message?: string }>;
  update(id: string, input: UpdateExperienceInput): Promise<{ experience?: Experience; message?: string }>;
  remove(id: string): Promise<void>;
}

export interface DoubtRepository {
  listByRefuge(refugeId: string): Promise<Doubt[]>;
  create(input: { refuge_id: string; message: string }): Promise<Doubt>;
  remove(id: string): Promise<void>;
  answer(doubtId: string, message: string): Promise<Answer>;
  reply(doubtId: string, parentId: string, message: string): Promise<Answer>;
  removeAnswer(doubtId: string, answerId: string): Promise<void>;
}

export interface VisitRepository {
  listByRefuge(refugeId: string): Promise<RefugeVisit[]>;
  listByUser(uid: string): Promise<RefugeVisit[]>;
  create(refugeId: string, date: string, people: number): Promise<RefugeVisit>;
  update(refugeId: string, date: string, people: number): Promise<RefugeVisit>;
  remove(refugeId: string, date: string): Promise<boolean>;
}

export interface RenovationRepository {
  list(): Promise<Renovation[]>;
  getById(id: string): Promise<Renovation | null>;
  listByRefuge(refugeId: string): Promise<Renovation[]>;
  create(input: CreateRenovationRequest): Promise<Renovation>;
  update(id: string, input: UpdateRenovationRequest): Promise<Renovation>;
  remove(id: string): Promise<void>;
  join(id: string): Promise<Renovation>;
  removeParticipant(id: string, uid: string): Promise<Renovation>;
}

export interface ProposalRepository {
  listAll(status?: RefugeProposalStatus, refugeId?: string): Promise<RefugeProposal[]>;
  listMine(status?: RefugeProposalStatus): Promise<RefugeProposal[]>;
  approve(id: string): Promise<unknown>;
  reject(id: string, reason?: string): Promise<unknown>;
  proposeCreate(payload: Location, comment?: string): Promise<RefugeProposal>;
  proposeUpdate(refugeId: string, payload: Partial<Location>, comment?: string): Promise<RefugeProposal>;
  proposeDelete(refugeId: string, comment?: string): Promise<RefugeProposal>;
}

export interface MediaRepository {
  listByRefuge(refugeId: string): Promise<ImageMetadata[]>;
  remove(refugeId: string, key: string): Promise<boolean>;
  /** Obre la galeria del telèfon. `null` si es cancel·la. */
  pick(options: { imagesOnly: boolean; limit: number }): Promise<PickedAsset[] | null>;
  /** Valida i comprimeix. Falla amb un codi si el fitxer no s'accepta. */
  prepare(asset: PickedAsset, options: { avatar: boolean }): Promise<PreparedMediaFile>;
  upload(params: UploadFilesParams): Promise<MediaUploadResult>;
  /** Copia els fitxers a un lloc que el sistema no buida, per pujar-los més endavant. Falla amb `no_space` si no hi caben. */
  keep(files: readonly PreparedMediaFile[]): Promise<PreparedMediaFile[]>;
  /** On és ara un fitxer copiat amb `keep`: la carpeta pot canviar de lloc en actualitzar l'app. */
  locate(file: PreparedMediaFile): PreparedMediaFile;
  /** Esborra còpies que ja no calen. */
  release(files: readonly PreparedMediaFile[]): void;
  /** Esborra totes les còpies menys aquestes. */
  sweep(inUse: readonly PreparedMediaFile[]): void;
  /** Esborra les còpies temporals del que s'ha triat a la galeria. No toca les de `keep`. */
  clearPicked(): void;
}

export interface ModerationRepository {
  reportMedia(input: { refugeId: string; mediaKey: string; reason: MediaReportReason; details?: string }): Promise<void>;
  reportText(input: { kind: TextReportKind; id: string; reason: MediaReportReason; details?: string }): Promise<void>;
  listReports(status: 'pending' | 'resolved'): Promise<MediaReport[]>;
  listTextReports(status: 'pending' | 'resolved'): Promise<TextReport[]>;
  resolveReport(id: string, action: MediaReportAction, statement: string): Promise<unknown>;
  resolveTextReport(id: string, action: MediaReportAction, statement: string): Promise<unknown>;
  listNotices(uid: string): Promise<ModerationNotice[]>;
}

export interface UserCoordinates { latitude: number; longitude: number }
/** Una posició per dir a emergències: amb el marge d'error i quant fa que es va prendre. */
export interface ExactPosition extends UserCoordinates { /** Metres. `null` si el mòbil no ho diu. */ accuracy: number | null; minutesOld: number }
export interface LocationRepository {
  /** Demana permís si cal. `null` si l'usuari no el dona o el GPS no respon. */
  getCurrent(): Promise<UserCoordinates | null>;
  /** Com `getCurrent` però tan precisa com pugui el GPS. Si no respon a temps, l'última que se'n sap. */
  getExact(): Promise<ExactPosition | null>;
  /** Última posició coneguda sense demanar cap permís. `null` si la ubicació del mòbil és apagada. */
  getLastKnown(): Promise<UserCoordinates | null>;
  /** Si la ubicació del mòbil és encesa i l'app hi té permís. No demana res. */
  isAvailable(): Promise<boolean>;
}

export interface OfflineZoneStatus { progress: number; isComplete: boolean; downloadedAt: string | null; sizeMb: number; /** Hi ha el mapa, però no la fitxa de tots els refugis. */ needsRefuges?: boolean }
export interface OfflineMapRepository {
  /** Fals on no es poden desar fitxers (navegador). */
  isAvailable: boolean;
  /** Només les zones de `MAP_ZONES` de les quals hi ha alguna cosa baixada. */
  status(): Promise<Record<string, OfflineZoneStatus>>;
  /** Quantes imatges té una zona, per calcular-ne la mida. */
  tileCount(zoneId: string): number;
  /** Baixa el que falti d'una zona. `true` si ha acabat, `false` si s'ha aturat o ha fallat alguna peça. */
  download(zoneId: string, onProgress: (progress: number) => void, signal: AbortSignal): Promise<boolean>;
  remove(zoneId: string): Promise<void>;
  /** Peça del mapa com a `data:`, o `null` si no està baixada. */
  readTile(z: number, x: number, y: number): Promise<string | null>;
  /** Els refugis de les zones baixades. */
  listRefuges(): Promise<Location[]>;
}

/** Tot el que se sap d'un refugi el dia que es va baixar. */
export interface RefugeCopy {
  refuge: Location;
  experiences: Experience[];
  doubts: Doubt[];
  media: ImageMetadata[];
  savedAt: string;
  /** La zona amb què es va baixar. Sense, es va baixar tot sol. */
  zoneId?: string;
}
export interface DownloadRepository {
  /** Fals on no es poden desar fitxers (navegador). */
  isAvailable: boolean;
  /** Quants se'n poden tenir alhora dels que es baixen un per un. */
  limit: number;
  /** Del més nou al més vell. */
  list(): Promise<RefugeCopy[]>;
  /** Baixa el refugi, o posa al dia la còpia que ja hi hagi. */
  save(refugeId: string): Promise<void>;
  remove(refugeId: string): Promise<void>;
}

export interface AvalancheRepository {
  /** Zones amb butlletí d'allaus. Buit fora de temporada. */
  listZones(): Promise<AvalancheZone[]>;
}

/** Què sap fer l'origen de dades. La interfície amaga el que encara no existeix al backend. */
export interface Capabilities {
  reportText: boolean;
  visitDates: boolean;
}

export interface ServerRepository {
  /** Fals si el servidor diu que no està bé. Si no contesta, falla. */
  isUp(): Promise<boolean>;
}

export interface OpenedNotification { path: string; kind?: NotificationKind }
export interface PushRepository {
  /** De moment, només Android. */
  isSupported: boolean;
  /** `blocked`: el sistema ja no ho torna a preguntar, només es pot canviar als ajustos del telèfon. */
  permission(): Promise<'granted' | 'askable' | 'blocked'>;
  /** Torna si hi ha permís. Android deixa de preguntar tot sol quan s'ha dit que no dues vegades. */
  ask(): Promise<boolean>;
  register(uid: string): Promise<void>;
  onTokenChange(uid: string, onError: (error: unknown) => void): () => void;
  /** Aquest mòbil deixa de rebre els avisos del compte que hi havia. */
  forget(): Promise<void>;
  /** L'avís que ha obert l'app. Només el dona un cop. */
  takeOpened(): OpenedNotification | null;
  onOpened(listener: (opened: OpenedNotification) => void): () => void;
  /** Un avís que arriba amb l'app oberta. */
  onReceived(listener: (kind: NotificationKind) => void): () => void;
  getSettings(uid: string): Promise<NotificationSettings>;
  updateSettings(uid: string, changes: Partial<NotificationSettings>): Promise<NotificationSettings>;
}

export interface Repositories {
  capabilities: Capabilities;
  session: SessionRepository;
  users: UserRepository;
  refuges: RefugeRepository;
  experiences: ExperienceRepository;
  doubts: DoubtRepository;
  visits: VisitRepository;
  renovations: RenovationRepository;
  proposals: ProposalRepository;
  media: MediaRepository;
  moderation: ModerationRepository;
  location: LocationRepository;
  offlineMap: OfflineMapRepository;
  downloads: DownloadRepository;
  avalanches: AvalancheRepository;
  server: ServerRepository;
  push: PushRepository;
}
