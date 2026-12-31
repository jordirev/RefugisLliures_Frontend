
export interface Coord {
  long: number;
  lat: number;
}

export const INFO_COMP_KEYS = ['manque_un_mur', 'cheminee', 'poele', 'couvertures', 'latrines', 'bois', 'eau', 'matelas', 'couchage', 'bas_flancs', 'lits', 'mezzanine_etage'] as const;
export type InfoComp = Record<(typeof INFO_COMP_KEYS)[number], boolean>;

export type MediaType = 'image' | 'video';

export interface ImageMetadata {
  key: string;
  url: string;
  uploaded_at: string;
  creator_uid: string;
  experience_id?: string | null;
  thumb_url?: string | null;
  media_type?: MediaType;
  width?: number | null;
  height?: number | null;
  blurhash?: string | null;
  taken_at?: string | null;
  external_source_url?: string | null;
  renovation_id?: string | null;
}

export type MediaItem = ImageMetadata;

export interface Location {
  id: string;
  name: string;
  surname?: string | null;
  coord: Coord;
  altitude?: number | null;
  places?: number | null;
  info_comp?: InfoComp;
  description?: string;
  links?: string[];
  type?: string;
  modified_at?: string;
  /** El municipi: Benasque, Laruns. El nom del camp ve del backend. */
  region?: string | null;
  /** La zona gran: departament francès, comunitat autònoma o Andorra. */
  departement?: string | null;
  condition?: number; // 0: pobre, 1: normal, 2: bé, 3: excel·lent
  visitors?: string[] | null;
  images_metadata?: ImageMetadata[];
  emergency_radio?: boolean;
  last_visit_on?: string | null;
}

export interface VisitedRefuge {
  refuge: Location;
  visited_on: string | null;
}

export type VisitedLocation = Location & { visited_on?: string };

export type TextReportKind = 'experience' | 'doubt' | 'answer';

export interface Filters {
  types: string[];
  altitude: [number, number];
  places: [number, number];
  condition: number[];
}



export interface AvatarMetadata {
  key: string;
  url: string;
  uploaded_at: string;
}

export interface User {
  uid: string;
  username: string;
  avatar_metadata?: AvatarMetadata | null;
  language: string;
  favourite_refuges?: string[];
  visited_refuges?: string[];
  uploaded_photos_keys?: string[];
  num_shared_experiences: number | null;
  num_renovated_refuges: number | null;
  created_at: string;
  /** false si l'usuari encara no ha confirmat l'edat mínima (16 anys); undefined amb backends antics */
  age_confirmed?: boolean;
}

export type MediaReportReason =
  | 'child_sexual_abuse'
  | 'child_endangerment'
  | 'sexual_nonconsensual'
  | 'violence_gore'
  | 'terrorism_extremism'
  | 'hate_speech'
  | 'harassment_bullying'
  | 'animal_cruelty'
  | 'self_harm'
  | 'illegal_goods'
  | 'my_image'
  | 'privacy_personal_data'
  | 'intellectual_property'
  | 'fraud_scam_spam'
  | 'misleading_irrelevant'
  | 'other';

export type MediaReportStatus = 'pending' | 'resolved';
export type MediaReportAction = 'dismiss' | 'remove' | 'remove_and_strike';

export interface MediaReport {
  id: string;
  /** null si el refugi s'ha esborrat o és una denúncia d'avatar/automàtica */
  refuge_id: string | null;
  media_key: string;
  reason: MediaReportReason | string;
  details?: string | null;
  status: MediaReportStatus | string;
  reporter_uid?: string | null;
  media_creator_uid?: string | null;
  priority?: string | null;
  reports_count?: number | null;
  created_at?: string | null;
  resolved_at?: string | null;
  resolution_action?: MediaReportAction | string | null;
  statement?: string | null;
  media?: ImageMetadata | null;
}

export interface TextReport {
  id: string;
  content_type: TextReportKind;
  content_id: string;
  text: string;
  /** El que diu ara; null si ja no existeix */
  current_text: string | null;
  refuge_id: string | null;
  refuge_name: string | null;
  content_creator_uid: string | null;
  reason: MediaReportReason | string;
  details: string | null;
  status: MediaReportStatus | string;
  priority: string | null;
  created_at: string | null;
}

export interface ModerationNotice {
  id: string;
  type?: string | null;
  automated?: boolean | null;
  redress?: string | null;
  content_type?: 'media' | TextReportKind | string | null;
  media_key?: string | null;
  refuge_id?: string | null;
  action?: string | null;
  reason?: string | null;
  statement?: string | null;
  strikes?: number | null;
  created_at?: string | null;
}


interface ExportedItem { refuge_name?: string | null; created_at?: string | null }
export interface DataExport {
  account: {
    username: string | null; language?: string | null; created_at: string; age_confirmed_at?: string | null; age_threshold?: number | null;
    moderation_strikes?: number | null; is_blocked?: boolean;
  };
  sign_in: {
    email: string | null; display_name?: string | null; phone_number?: string | null; last_sign_in_at?: string | null;
    providers: readonly { provider: string; email?: string | null; display_name?: string | null }[];
  };
  activity: {
    favourite_refuges: readonly ExportedItem[];
    visited_refuges: readonly (ExportedItem & { visited_on?: string | null })[];
    planned_visits: readonly (ExportedItem & { visit_date: string; num_visitors: number })[];
    experiences: readonly (ExportedItem & { comment: string; condition?: number | null; visited_on?: string | null })[];
    doubts: readonly (ExportedItem & { message: string })[];
    answers: readonly (ExportedItem & { message: string })[];
    renovations_created: readonly (ExportedItem & { ini_date: string; fin_date: string; description: string; materials_needed?: string | null; group_link?: string | null })[];
    renovations_joined: readonly (ExportedItem & { ini_date?: string; fin_date?: string })[];
    renovations_expelled: readonly (ExportedItem & { ini_date?: string; fin_date?: string; expelled_at: string })[];
    proposals: readonly (ExportedItem & Pick<RefugeProposal, 'action' | 'payload' | 'comment' | 'status' | 'rejection_reason'>)[];
  };
  avatar: readonly { uploaded_at: string }[];
  media: readonly { refuge_name?: string | null; media_type?: string | null; uploaded_at: string }[];
  moderation: {
    reports_sent: readonly (ExportedItem & { content_type: string; reason: string; details?: string | null })[];
    notices: readonly (ExportedItem & Pick<ModerationNotice, 'action' | 'content_type' | 'statement'>)[];
  };
  notifications: { devices: readonly { seen_at: string }[]; muted: readonly string[] };
}

export interface Renovation {
  id: string
  creator_uid: string
  refuge_id: string
  ini_date: string
  fin_date: string
  description: string
  materials_needed?: string | null
  /** Absent si l'usuari no és creador, participant ni admin (o creador esborrat) */
  group_link?: string
  participants_uids?: string[] | null
  finished_at?: string | null
}


export type RefugeProposalAction = 'create' | 'update' | 'delete';
export type RefugeProposalStatus = 'to_check' | 'pending' | 'approved' | 'rejected';

export const PLACE_FIELDS = ['region', 'departement', 'altitude'] as const;
export type PlaceField = (typeof PLACE_FIELDS)[number];

export interface ProposalChanges {
  payload: Partial<Location>;
  comment?: string | null;
}

export interface RefugeProposal {
  id: string;
  refuge_id: string | null;
  refuge_snapshot: Location | null;
  action: RefugeProposalAction;
  payload: any;
  unreadable_fields?: string[];
  fields_to_check?: readonly PlaceField[];
  comment: string | null;
  status: RefugeProposalStatus;
  creator_uid: string;
  created_at: string;
  reviewer_uid: string | null;
  reviewed_at: string | null;
  rejection_reason?: string | null;
}

export interface RefugeVisit {
  date: string;
  refuge_id: string;
  total_visitors: number;
  is_visitor: boolean;
  num_visitors: number;
}

export interface Experience {
  id: string;
  refuge_id: string;
  creator_uid: string;
  modified_at: string;
  comment: string;
  condition?: number;
  visited_on?: string | null;
  images_metadata?: ImageMetadata[];
}


export interface Doubt {
  id: string;
  refuge_id: string;
  creator_uid: string;
  message: string;
  created_at: string;
  answers_count: number;
  answers?: Answer[];
}

export interface Answer {
  id: string;
  creator_uid: string;
  message: string;
  created_at: string;
  parent_answer_id?: string | null;
}

/** De l'1 (feble) al 5 (molt fort), segons l'escala europea. */
export type AvalancheLevel = 1 | 2 | 3 | 4 | 5;
export type AvalancheProblem = 'new_snow' | 'wind_slab' | 'persistent_weak_layers' | 'wet_snow' | 'gliding_snow';

export interface AvalancheZone {
  id: string;
  name: string;
  provider: { name: string; url: string };
  /** El més alt del dia. `null` si el servei no el dona o no ens deixa ensenyar-lo. */
  level: AvalancheLevel | null;
  /** Quan el perill canvia amb l'altitud: a sobre i a sota de `limit` metres. */
  byAltitude: { limit: number; above: AvalancheLevel; below: AvalancheLevel } | null;
  problems: AvalancheProblem[];
  valid_to: string;
  bulletin_url: string | null;
  geometry: { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] };
}

export const NOTIFICATION_KINDS = ['renovation_changes', 'renovation_on_visit', 'renovation_joined', 'renovation_finished', 'doubt_answers', 'proposals', 'moderation'] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];
export type NotificationSettings = Record<NotificationKind, boolean>;
