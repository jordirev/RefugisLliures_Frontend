export interface CoordDTO {
  long: number;
  lat: number;
}

export interface InfoCompDTO {
  manque_un_mur: number;
  cheminee: number;
  poele: number;
  couvertures: number;
  latrines: number;
  bois: number;
  eau: number;
  matelas: number;
  couchage: number;
  bas_flancs: number;
  lits: number;
  mezzanine_etage: number;
}

export interface ImageMetadataDTO {
  key: string;
  url: string;
  uploaded_at: string;
  creator_uid: string;
  experience_id?: string | null;
  thumb_url?: string | null;
  media_type?: 'image' | 'video' | null;
  width?: number | null;
  height?: number | null;
  blurhash?: string | null;
  taken_at?: string | null;
  external_source_url?: string | null;
  renovation_id?: string | null;
}


export interface RefugiDTO {
  id: string;
  name: string;
  surname?: string | null;
  coord: CoordDTO;
  altitude?: number | null;
  places?: number | null;
  info_comp?: InfoCompDTO;
  description?: string;
  links?: string[];
  type?: string;
  modified_at?: string | null;
  region?: string | null;
  departement?: string | null;
  condition?: number | null;
  visitors?: string[];
  images_metadata?: ImageMetadataDTO[];
}

export interface RefugiBodyDTO {
  name: string;
  surname?: string | null;
  coord: CoordDTO;
  altitude?: number | null;
  places?: number | null;
  info_comp?: InfoCompDTO;
  description?: string;
  links?: string[];
  type?: string;
  region?: string | null;
  departement?: string | null;
  condition?: number | null;
}

export interface RefugisResponseDTO {
  count: number;
  results: RefugiDTO[];
}

export interface RefugiSimpleDTO {
  id: string;
  name: string;
  surname?: string | null;
  coord: CoordDTO;
  geohash: string;
}

export interface RefugisSimpleResponseDTO {
  count: number;
  results: RefugiSimpleDTO[];
}


export interface UserRefugiInfoDTO {
  id: string;
  name: string;
  type?: string;
  coord?: CoordDTO;
  places?: number | null;
  region?: string | null;
  images_metadata?: ImageMetadataDTO[];
  /** Només als visitats: dia de la visita (AAAA-MM-DD) o null si no se sap */
  visited_on?: string | null;
}

export interface UserRefugiInfoResponseDTO {
  count: number;
  results: UserRefugiInfoDTO[];
}
