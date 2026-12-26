/** Zones amb butlletí d'allaus. Fora de temporada, `zones` és buit. */
export interface AvalancheZoneDTO {
  id: string;
  name: string;
  provider: { name: string; url: string };
  level: number | null;
  level_above?: number | null;
  level_below?: number | null;
  altitude_limit?: number | null;
  problems?: string[];
  valid_to: string;
  bulletin_url?: string | null;
  geometry: { type: string; coordinates: unknown };
}

export interface AvalanchesResponseDTO { zones: AvalancheZoneDTO[] }
