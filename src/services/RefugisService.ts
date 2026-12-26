import { Location } from '../models';
import { RefugisResponseDTO, RefugisSimpleResponseDTO } from './dto/RefugiDTO';
import { mapRefugisFromDTO } from './mappers/RefugiMapper';
import { apiGet } from './apiClient';
import { pathId } from './apiPath';
import { API_BASE_URL } from '../config/api';
import { fetchAllRefuges } from './allRefuges';

export class RefugisService {
  /**
   * Get a single refugi by id.
   */
  static async getRefugiById(id: string): Promise<Location | null> {
    try {
      const url = `${API_BASE_URL}/refuges/${pathId(id)}/`;
      // No requereix autenticació, però hem de passar el token igualmet i usem apiGet per consistència i logging.
      const response = await apiGet(url);
      
      if (!response.ok) {
        return null;
      }
      
      const data = await response.json();
      const mapped = mapRefugisFromDTO([data]);
      return mapped.length > 0 ? mapped[0] : null;
    } catch (err) {
      console.error(`Error fetching refugi ${id}:`, err);
      return null;
    }
  }
  /** Tots els refugis, amb el que cal per pintar-los i filtrar-los sense tornar a preguntar. */
  static async getAllRefugis(): Promise<Location[]> {
    try {
      return mapRefugisFromDTO(await fetchAllRefuges(apiGet));
    } catch (error) {
      console.error('Error loading refugis:', error);
      throw new Error('No s\'han pogut carregar els refugis');
    }
  }
  /**
   * Obté els refugis que compleixen uns filtres. Sense cap, el backend només dona nom i coordenades: vegeu `getAllRefugis`.
   */
  static async getRefugis(filters?: {
    altitude_min?: number;
    altitude_max?: number;
    places_min?: number;
    places_max?: number;
    type?: string;
    condition?: string;
    search?: string;
  }): Promise<Location[]> {

    try {
      const params = new URLSearchParams();
      if (filters?.search) {
        params.append('name', filters.search);
      } else {
        if (filters?.altitude_min !== undefined) {
          params.append('altitude_min', filters.altitude_min.toString());
        }
        if (filters?.altitude_max !== undefined) {
          params.append('altitude_max', filters.altitude_max.toString());
        }
        if (filters?.places_min !== undefined) {
          params.append('places_min', filters.places_min.toString());
        }
        if (filters?.places_max !== undefined) {
          params.append('places_max', filters.places_max.toString());
        }
        if (filters?.type) {
          params.append('type', filters.type);
        }
        if (filters?.condition) {
          params.append('condition', filters.condition);
        }
      }

      // URLSearchParams encodes spaces as '+' (application/x-www-form-urlencoded).
      // The backend expects spaces encoded as '%20' in the query string, so
      // replace '+' with '%20' after serializing. This preserves proper
      // percent-encoding for accented characters while avoiding '+' for spaces.
      const queryString = params.toString().replace(/\+/g, '%20');
      const url = `${API_BASE_URL}/refuges/?${queryString}`;
      // No requereix autenticació, però hem de passar el token igualmet i usem apiGet per consistència i logging.
      const response = await apiGet(url);
      
      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }
      
      const data: RefugisResponseDTO | RefugisSimpleResponseDTO = await response.json();
      if (!data || typeof data !== 'object' || !('results' in data) || !Array.isArray(data.results)) {
        return [];
      }
      
      return mapRefugisFromDTO(data.results);
    } catch (error) {
      console.error('Error loading refugis:', error);
      throw new Error('No s\'han pogut carregar els refugis');
    }
  }

  /**
   * Altitud (m) d'unes coordenades. La consulta al proveïdor extern la fa el backend (RGPD: el client
   * no exposa la seva IP a tercers). Retorna null si no es pot obtenir.
   */
  static async getElevation(lat: number, lng: number): Promise<number | null> {
    try {
      const response = await apiGet(`${API_BASE_URL}/refuges/elevation/?lat=${lat}&lng=${lng}`);
      if (!response.ok) return null;
      const data = await response.json();
      return typeof data.elevation === 'number' ? data.elevation : null;
    } catch (err) {
      console.error('Error fetching elevation:', err);
      return null;
    }
  }
}
