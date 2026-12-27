import { ImageMetadataDTO } from './RefugiDTO';

export interface ExperienceDTO {
  id: string;
  refuge_id: string;
  creator_uid: string;
  modified_at: string; // Format: DD/MM/YYYY
  /** Dia de la visita (AAAA-MM-DD); null a les antigues */
  visited_on?: string | null;
  comment: string;
  condition?: number;
  images_metadata?: ImageMetadataDTO[];
}

export interface ExperienceListResponseDTO {
  experiences: ExperienceDTO[];
}

export interface ExperienceCreateResponseDTO {
  experience: ExperienceDTO;
  uploaded_files?: string[];
  failed_files?: string[];
  message?: string;
}

export interface ExperienceUpdateResponseDTO {
  experience?: ExperienceDTO;
  uploaded_files?: string[];
  failed_files?: string[];
  message?: string;
}

export interface ExperienceDeleteResponseDTO {
  success: boolean;
  message: string;
}
