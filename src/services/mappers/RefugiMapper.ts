import { INFO_COMP_KEYS, type InfoComp, Location, Coord, ImageMetadata, VisitedLocation } from '../../models';
import { 
  RefugiDTO, 
  RefugiBodyDTO, 
  CoordDTO, 
  UserRefugiInfoDTO, 
  ImageMetadataDTO 
} from '../dto/RefugiDTO';

export function mapCoordFromDTO(coordDTO: CoordDTO): Coord {
  return {
    long: coordDTO.long,
    lat: coordDTO.lat,
  };
}

export function mapInfoCompFromDTO(dto?: Record<string, any> | null): InfoComp | undefined {
  return dto ? (Object.fromEntries(INFO_COMP_KEYS.map((key) => [key, dto[key] === 1])) as InfoComp) : undefined;
}

export function mapImageMetadataFromDTO(imageDTO: ImageMetadataDTO): ImageMetadata {
  const media: ImageMetadata = {
    key: imageDTO.key,
    url: imageDTO.url,
    uploaded_at: imageDTO.uploaded_at,
    creator_uid: imageDTO.creator_uid,
    experience_id: imageDTO.experience_id,
  };
  if (imageDTO.thumb_url) media.thumb_url = imageDTO.thumb_url;
  if (imageDTO.media_type === 'image' || imageDTO.media_type === 'video') media.media_type = imageDTO.media_type;
  if (imageDTO.width != null) media.width = imageDTO.width;
  if (imageDTO.height != null) media.height = imageDTO.height;
  if (imageDTO.blurhash) media.blurhash = imageDTO.blurhash;
  if (imageDTO.taken_at !== undefined) media.taken_at = imageDTO.taken_at;
  if (imageDTO.external_source_url) media.external_source_url = imageDTO.external_source_url;
  if (imageDTO.renovation_id) media.renovation_id = imageDTO.renovation_id;
  return media;
}

export function mapRefugiFromDTO(refugiDTO: RefugiDTO): Location {
  try {
    if (!refugiDTO.coord) {
      console.warn('[RefugiMapper] Missing coord for refuge:', refugiDTO.id || 'unknown');
    }
    
    return {
      id: refugiDTO.id,
      name: refugiDTO.name,
      surname: refugiDTO.surname || undefined,
      coord: refugiDTO.coord ? mapCoordFromDTO(refugiDTO.coord) : { lat: 0, long: 0 },
      altitude: refugiDTO.altitude,
      places: refugiDTO.places,
      info_comp: mapInfoCompFromDTO(refugiDTO.info_comp),
      description: refugiDTO.description,
      links: refugiDTO.links,
      type: refugiDTO.type,
      modified_at: refugiDTO.modified_at,
      region: refugiDTO.region,
      departement: refugiDTO.departement,
      condition: refugiDTO.condition ?? undefined,
      visitors: refugiDTO.visitors,
      images_metadata: refugiDTO.images_metadata ? refugiDTO.images_metadata.map(mapImageMetadataFromDTO) : undefined,
    };
  } catch (error) {
    console.error('[RefugiMapper] Error mapping refuge:', refugiDTO?.id || 'unknown', error);
    throw error;
  }
}

export function mapRefugisFromDTO(refugisDTO: RefugiDTO[]): Location[] {
  return refugisDTO.map(mapRefugiFromDTO);
}

export function mapperUserRefugiInfoDTO(userRefugiInfoDTO: UserRefugiInfoDTO): VisitedLocation {
  const coordData = userRefugiInfoDTO.coord;
  
  if (!coordData) {
    throw new Error('Missing coordinate data in UserRefugiInfoDTO');
  }
  
  return {
    id: userRefugiInfoDTO.id,
    name: userRefugiInfoDTO.name,
    type: userRefugiInfoDTO.type,
    coord: mapCoordFromDTO(coordData),
    places: userRefugiInfoDTO.places,
    region: userRefugiInfoDTO.region,
    images_metadata: userRefugiInfoDTO.images_metadata ? userRefugiInfoDTO.images_metadata.map(mapImageMetadataFromDTO) : undefined,
    ...(userRefugiInfoDTO.visited_on ? { visited_on: userRefugiInfoDTO.visited_on } : null),
  };
}

export function mapperUserRefugiInfoResponseDTO(userRefugiInfoDTOs: UserRefugiInfoDTO[]): VisitedLocation[] {
  return userRefugiInfoDTOs.map(mapperUserRefugiInfoDTO);
}

export function mapCoordToDTO(coord: Coord): CoordDTO {
  return {
    long: coord.long,
    lat: coord.lat,
  };
}

export function mapInfoCompToDTO(info?: Partial<InfoComp> | null): any {
  return info ? Object.fromEntries(INFO_COMP_KEYS.map((key) => [key, info[key] ? 1 : 0])) : undefined;
}

export function mapPartialRefugiToDTO(location: Partial<Location>, action: string): Partial<RefugiBodyDTO> {
  const dto: Partial<RefugiBodyDTO> = {};

  if (action === 'create' && (!location.name || !location.coord)) {
    throw new Error('Name and coordinate data is mandatory in UserRefugiInfoDTO');
  }
  
  if (location.name !== undefined) dto.name = location.name;
  if (location.surname !== undefined) dto.surname = location.surname || null;
  if (location.coord !== undefined && location.coord !== null) dto.coord = mapCoordToDTO(location.coord);
  if (location.altitude !== undefined) dto.altitude = location.altitude ?? null;
  if (location.places !== undefined) dto.places = location.places ?? null;
  if (location.info_comp !== undefined) dto.info_comp = mapInfoCompToDTO(location.info_comp);
  if (location.description !== undefined) dto.description = location.description;
  if (location.links !== undefined) dto.links = location.links;
  if (location.type !== undefined) dto.type = location.type;
  if (location.region !== undefined) dto.region = location.region ?? null;
  if (location.departement !== undefined) dto.departement = location.departement ?? null;
  if (location.condition !== undefined) dto.condition = location.condition;
    
  return dto;
}
