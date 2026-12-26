import { Location } from '../models';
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
