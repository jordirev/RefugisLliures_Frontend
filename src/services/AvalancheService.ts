/**
 * Butlletins d'allaus. El backend els recull dels serveis oficials un cop al dia: l'app no
 * demana res a tercers (RGPD).
 */
import { API_BASE_URL } from '../config/api';
import { apiGet } from './apiClient';
import { ApiError } from './apiErrors';
import type { AvalanchesResponseDTO, AvalancheZoneDTO } from './dto/AvalancheDTO';

export class AvalancheService {
  /** Zones amb butlletí. Buit fora de temporada, o si el servidor encara no té aquesta funció. */
  static async getZones(): Promise<AvalancheZoneDTO[]> {
    const response = await apiGet(`${API_BASE_URL}/avalanches/`);
    if (response.status === 404) return [];
    if (!response.ok) throw new ApiError('No s\'han pogut carregar els butlletins d\'allaus', 'request_failed', response.status);
    const data: AvalanchesResponseDTO = await response.json();
    return Array.isArray(data?.zones) ? data.zones : [];
  }
}
