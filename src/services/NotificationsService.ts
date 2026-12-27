import { API_BASE_URL } from '../config/api';
import type { NotificationSettings } from '../models';
import { apiGet, apiPatch, apiPut } from './apiClient';
import { buildApiError, readJsonSafe } from './apiErrors';
import { pathId } from './apiPath';

const settingsUrl = (uid: string) => `${API_BASE_URL}/users/${pathId(uid)}/notification-settings/`;

export class NotificationsService {
  static async registerDevice(uid: string, token: string): Promise<void> {
    const response = await apiPut(`${API_BASE_URL}/users/${pathId(uid)}/push-devices/`, { token });
    if (!response.ok) throw await buildApiError(response, 'No s\'ha pogut registrar el mòbil');
  }

  static async getSettings(uid: string): Promise<NotificationSettings> {
    const response = await apiGet(settingsUrl(uid));
    if (!response.ok) throw await buildApiError(response, 'No s\'han pogut carregar les notificacions');
    return readJsonSafe(response);
  }

  static async updateSettings(uid: string, changes: Partial<NotificationSettings>): Promise<NotificationSettings> {
    const response = await apiPatch(settingsUrl(uid), changes);
    if (!response.ok) throw await buildApiError(response, 'No s\'han pogut desar les notificacions');
    return readJsonSafe(response);
  }
}
