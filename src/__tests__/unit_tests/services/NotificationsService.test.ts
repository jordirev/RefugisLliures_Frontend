import { API_BASE_URL } from '../../../config/api';
import { apiGet, apiPatch, apiPut } from '../../../services/apiClient';
import { NotificationsService } from '../../../services/NotificationsService';

jest.mock('../../../services/apiClient', () => ({ apiGet: jest.fn(), apiPatch: jest.fn(), apiPut: jest.fn() }));
const answer = (status: number, body?: unknown) => ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body ?? '') });
const url = (rest: string) => `${API_BASE_URL}/users/marta/${rest}/`;
beforeEach(() => jest.clearAllMocks());

it('registra el mòbil i llegeix i canvia les preferències del compte', async () => {
  jest.mocked(apiPut).mockResolvedValue(answer(204) as never);
  jest.mocked(apiGet).mockResolvedValue(answer(200, { proposals: true }) as never);
  jest.mocked(apiPatch).mockResolvedValue(answer(200, { proposals: false }) as never);
  await NotificationsService.registerDevice('marta', 'token');
  expect(apiPut).toHaveBeenCalledWith(url('push-devices'), { token: 'token' });
  expect(await NotificationsService.getSettings('marta')).toEqual({ proposals: true });
  expect(apiGet).toHaveBeenCalledWith(url('notification-settings'));
  expect(await NotificationsService.updateSettings('marta', { proposals: false })).toEqual({ proposals: false });
  expect(apiPatch).toHaveBeenCalledWith(url('notification-settings'), { proposals: false });
});

it('si el servidor falla, llança', async () => {
  for (const call of [apiPut, apiGet, apiPatch]) jest.mocked(call).mockResolvedValue(answer(500, { error: 'x' }) as never);
  await expect(NotificationsService.registerDevice('marta', 'token')).rejects.toMatchObject({ status: 500 });
  await expect(NotificationsService.getSettings('marta')).rejects.toMatchObject({ status: 500 });
  await expect(NotificationsService.updateSettings('marta', {})).rejects.toMatchObject({ status: 500 });
});
