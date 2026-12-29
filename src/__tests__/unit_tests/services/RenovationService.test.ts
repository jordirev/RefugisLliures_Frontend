import { API_BASE_URL } from '../../../config/api';
import { RenovationService } from '../../../services/RenovationService';
import { apiGet, apiPost, apiPatch, apiDelete } from '../../../services/apiClient';

jest.mock('../../../services/apiClient', () => ({
  apiGet: jest.fn(),
  apiPost: jest.fn(),
  apiPatch: jest.fn(),
  apiDelete: jest.fn(),
}));

describe('RenovationService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getAllRenovations', () => {
    it('hauria de retornar totes les renovacions', async () => {
      const mockRenovations = [
        {
          id: 'renovation-1',
          refuge_id: 'refuge-123',
          ini_date: '2025-07-15',
          fin_date: '2025-07-20',
          description: 'Renovació del sostre',
          group_link: 'https://chat.whatsapp.com/abc',
          creator_uid: 'user-123',
          participants_uids: ['user-123'],
        },
      ];

      (apiGet as jest.Mock).mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue(mockRenovations),
      });

      const result = await RenovationService.getAllRenovations();

      expect(apiGet).toHaveBeenCalledWith(
        `${API_BASE_URL}/renovations/`
      );
      expect(result).toEqual(mockRenovations);
    });

    it('hauria de llançar error per errors de servidor', async () => {
      (apiGet as jest.Mock).mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      });

      await expect(RenovationService.getAllRenovations()).rejects.toThrow(
        "No s'han pogut carregar les renovations"
      );
    });
  });

  describe('finishRenovation', () => {
    const answer = (status: number, body: unknown) => (apiPost as jest.Mock).mockResolvedValue({ ok: status < 400, status, statusText: '', json: jest.fn().mockResolvedValue(body) });

    it('la dona per acabada', async () => {
      answer(200, { id: 'r', finished_at: 'x' });
      await expect(RenovationService.finishRenovation('r')).resolves.toEqual({ id: 'r', finished_at: 'x' });
      expect(apiPost).toHaveBeenCalledWith(`${API_BASE_URL}/renovations/r/finish/`, {});
    });

    it.each([
      [409, { error: 'x', code: 'renovation_not_started', message: 'Encara no' }, 'renovation_not_started'],
      [403, { error: 'x', code: 'not_owner', message: 'No' }, 'not_owner'],
      [403, { error: 'No ets el creador' }, 'not_owner'],
      [403, { error: 'user_blocked', code: 'user_blocked' }, 'user_blocked'],
    ])('%s %j', async (status, body, code) => {
      answer(status, body);
      await expect(RenovationService.finishRenovation('r')).rejects.toMatchObject({ status, code });
    });
  });

  it('canviar les dates d\'una d\'acabada no es confon amb un solapament', async () => {
    (apiPatch as jest.Mock).mockResolvedValue({ ok: false, status: 409, json: jest.fn().mockResolvedValue({ error: 'renovation_finished', code: 'renovation_finished', message: 'Ja' }) });
    await expect(RenovationService.updateRenovation('r', { fin_date: '2026-01-01' })).rejects.toMatchObject({ name: 'ApiError', code: 'renovation_finished' });
  });

  describe('getFinishedRenovations', () => {
    it('demana les acabades de l\'usuari', async () => {
      (apiGet as jest.Mock).mockResolvedValue({ ok: true, json: jest.fn().mockResolvedValue([{ id: 'r' }]) });
      await expect(RenovationService.getFinishedRenovations()).resolves.toEqual([{ id: 'r' }]);
      expect(apiGet).toHaveBeenCalledWith(`${API_BASE_URL}/renovations/finished/`);
    });

    it('llança si el servidor falla', async () => {
      (apiGet as jest.Mock).mockResolvedValue({ ok: false, status: 500, json: jest.fn().mockResolvedValue({ error: 'x' }) });
      await expect(RenovationService.getFinishedRenovations()).rejects.toThrow();
    });
  });

  describe('getRenovationById', () => {
    it('hauria de retornar una renovació per ID', async () => {
      const mockRenovation = {
        id: 'renovation-123',
        refuge_id: 'refuge-456',
        ini_date: '2025-08-01',
        fin_date: '2025-08-05',
        description: 'Neteja general',
        group_link: 'https://t.me/neteja',
        creator_uid: 'user-abc',
        participants_uids: ['user-abc', 'user-def'],
      };

      (apiGet as jest.Mock).mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue(mockRenovation),
      });

      const result = await RenovationService.getRenovationById('renovation-123');

      expect(apiGet).toHaveBeenCalledWith(
        `${API_BASE_URL}/renovations/renovation-123/`
      );
      expect(result).toEqual(mockRenovation);
    });

    it('hauria de retornar null quan no existeix', async () => {
      (apiGet as jest.Mock).mockResolvedValue({
        ok: false,
        status: 404,
      });

      const result = await RenovationService.getRenovationById('inexistent');

      expect(result).toBeNull();
    });

    it('hauria de retornar null per errors generals', async () => {
      (apiGet as jest.Mock).mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Server Error',
      });

      const result = await RenovationService.getRenovationById('renovation-123');

      expect(result).toBeNull();
    });
  });

  describe('createRenovation', () => {
    it('hauria de crear una renovació correctament', async () => {
      const newRenovation = {
        refuge_id: 'refuge-123',
        ini_date: '2025-09-01',
        fin_date: '2025-09-05',
        description: 'Nova renovació',
        group_link: 'https://chat.whatsapp.com/new',
      };

      const mockResponse = {
        id: 'renovation-new',
        ...newRenovation,
        creator_uid: 'user-123',
        participants_uids: ['user-123'],
      };

      (apiPost as jest.Mock).mockResolvedValue({
        ok: true,
        status: 201,
        json: jest.fn().mockResolvedValue(mockResponse),
      });

      const result = await RenovationService.createRenovation(newRenovation);

      expect(apiPost).toHaveBeenCalledWith(
        `${API_BASE_URL}/renovations/`,
        newRenovation
      );
      expect(result).toEqual(mockResponse);
    });

    it('hauria de llançar error per dates solapades', async () => {
      (apiPost as jest.Mock).mockResolvedValue({
        ok: false,
        status: 400,
        json: jest.fn().mockResolvedValue({
          error: 'Ja existeix una renovació per aquestes dates',
        }),
      });

      await expect(
        RenovationService.createRenovation({
          refuge_id: 'refuge-123',
          ini_date: '2025-07-15',
          fin_date: '2025-07-20',
          description: 'Conflicte',
          group_link: 'https://link.com',
        })
      ).rejects.toThrow('Ja existeix una renovació per aquestes dates');
    });
  });

  describe('updateRenovation', () => {
    it('hauria d\'actualitzar una renovació correctament', async () => {
      const updateData = {
        description: 'Descripció actualitzada',
      };

      const mockResponse = {
        id: 'renovation-123',
        refuge_id: 'refuge-456',
        ini_date: '2025-08-01',
        fin_date: '2025-08-05',
        description: 'Descripció actualitzada',
        group_link: 'https://link.com',
        creator_uid: 'user-abc',
        participants_uids: ['user-abc'],
      };

      (apiPatch as jest.Mock).mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue(mockResponse),
      });

      const result = await RenovationService.updateRenovation('renovation-123', updateData);

      expect(apiPatch).toHaveBeenCalledWith(
        `${API_BASE_URL}/renovations/renovation-123/`,
        updateData
      );
      expect(result).toEqual(mockResponse);
    });
  });

  describe('deleteRenovation', () => {
    it('hauria d\'eliminar una renovació correctament', async () => {
      (apiDelete as jest.Mock).mockResolvedValue({
        ok: true,
        status: 204,
      });

      await expect(
        RenovationService.deleteRenovation('renovation-123')
      ).resolves.toBeUndefined();

      expect(apiDelete).toHaveBeenCalledWith(
        `${API_BASE_URL}/renovations/renovation-123/`
      );
    });

    it('hauria de llançar error per falta de permisos', async () => {
      (apiDelete as jest.Mock).mockResolvedValue({
        ok: false,
        status: 403,
        json: jest.fn().mockResolvedValue({
          error: 'Només el creador pot eliminar aquesta renovation',
        }),
      });

      await expect(RenovationService.deleteRenovation('renovation-123')).rejects.toThrow(
        'Només el creador pot eliminar aquesta renovation'
      );
    });
  });

  describe('joinRenovation', () => {
    it('hauria de permetre unir-se a una renovació', async () => {
      const mockResponse = {
        id: 'renovation-123',
        participants_uids: ['user-abc', 'user-new'],
      };

      (apiPost as jest.Mock).mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue(mockResponse),
      });

      const result = await RenovationService.joinRenovation('renovation-123');

      expect(apiPost).toHaveBeenCalledWith(
        `${API_BASE_URL}/renovations/renovation-123/participants/`,
        {}
      );
      expect(result).toEqual(mockResponse);
    });

    it('hauria de llançar error si ja és participant', async () => {
      (apiPost as jest.Mock).mockResolvedValue({
        ok: false,
        status: 400,
        json: jest.fn().mockResolvedValue({
          error: "L'usuari ja és participant d'aquesta renovació",
        }),
      });

      await expect(RenovationService.joinRenovation('renovation-123')).rejects.toThrow(
        "L'usuari ja és participant d'aquesta renovació"
      );
    });
  });

  describe('removeParticipant', () => {
    it('hauria de permetre eliminar un participant', async () => {
      const mockResponse = {
        id: 'renovation-123',
        participants_uids: ['user-abc'],
      };

      (apiDelete as jest.Mock).mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue(mockResponse),
      });

      const result = await RenovationService.removeParticipant('renovation-123', 'user-to-remove');

      expect(apiDelete).toHaveBeenCalledWith(
        `${API_BASE_URL}/renovations/renovation-123/participants/user-to-remove/`
      );
      expect(result).toEqual(mockResponse);
    });

    it('hauria de llançar error si no té permisos', async () => {
      (apiDelete as jest.Mock).mockResolvedValue({
        ok: false,
        status: 403,
        json: jest.fn().mockResolvedValue({
          error: 'No tens permisos per eliminar aquest participant',
        }),
      });

      await expect(RenovationService.removeParticipant('renovation-123', 'user-xyz')).rejects.toThrow(
        'No tens permís per eliminar aquest participant'
      );
    });
  });
});
