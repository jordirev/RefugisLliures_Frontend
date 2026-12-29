import { RefugeProposalsService } from '../../services/RefugeProposalsService';
import * as apiClient from '../../services/apiClient';

jest.mock('../../services/apiClient');
const mockedApiClient = apiClient as jest.Mocked<typeof apiClient>;

const mockProposalDTO = {
  id: 'proposal-123',
  action: 'create',
  refuge_id: null,
  payload: {
    name: 'Test Refuge',
    coordinates: '42.0,2.0',
    altitude: 1500,
    region: 'Catalunya',
  },
  comment: 'Test comment',
  status: 'pending',
  proposed_by: {
    id: 'user-1',
    name: 'Test User',
    email: 'test@example.com',
  },
  reviewed_by: null,
  rejection_reason: null,
  created_at: '2024-01-15T10:00:00Z',
  updated_at: '2024-01-15T10:00:00Z',
};

const mockLocation = {
  id: 'new-refuge',
  name: 'New Refuge',
  coord: { lat: 42.5, long: 1.5 },
  altitude: 2000,
  region: 'Pyrenees',
};

const mockLocationForUpdate = {
  name: 'Updated Refuge',
  altitude: 2500,
};

describe('RefugeProposalsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createProposal', () => {
    it('should create a proposal successfully', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: true,
        json: async () => mockProposalDTO,
      } as Response);

      const result = await RefugeProposalsService.proposalCreateRefuge(mockLocation);

      expect(mockedApiClient.apiPost).toHaveBeenCalled();
      expect(result.id).toBe('proposal-123');
    });

    it('should handle validation error (400) with details', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({
          error: 'Validation failed',
          details: {
            name: ['Name is required'],
            coordinates: ['Invalid format'],
          },
        }),
      } as Response);

      await expect(RefugeProposalsService.proposalCreateRefuge(mockLocation))
        .rejects.toThrow('Dades invàlides');
    });

    it('should handle validation error (400) without details', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({
          error: 'Invalid data',
        }),
      } as Response);

      await expect(RefugeProposalsService.proposalCreateRefuge(mockLocation))
        .rejects.toThrow('Invalid data');
    });

    it('should handle validation error (400) with empty error', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.proposalCreateRefuge(mockLocation))
        .rejects.toThrow('Dades invàlides per crear la proposta');
    });

    it('should handle unauthorized error (401)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        json: async () => ({ error: 'Unauthorized' }),
      } as Response);

      await expect(RefugeProposalsService.proposalCreateRefuge(mockLocation))
        .rejects.toThrow('No estàs autenticat');
    });

    it('should handle server error (500)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.proposalCreateRefuge(mockLocation))
        .rejects.toThrow('Error del servidor');
    });

    it('should handle json parse error', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => { throw new Error('Parse error'); },
      } as unknown as Response);

      await expect(RefugeProposalsService.proposalCreateRefuge(mockLocation))
        .rejects.toThrow('Error 400: Bad Request');
    });

    it('should handle unknown error status', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 418,
        statusText: 'I\'m a teapot',
        json: async () => ({ error: 'Custom error' }),
      } as Response);

      await expect(RefugeProposalsService.proposalCreateRefuge(mockLocation))
        .rejects.toThrow('Custom error');
    });

    it('should handle network error', async () => {
      mockedApiClient.apiPost.mockRejectedValue(new Error('Network error'));

      await expect(RefugeProposalsService.proposalCreateRefuge(mockLocation))
        .rejects.toThrow('Network error');
    });
  });

  describe('completar i confirmar', () => {
    const answer = (status: number, body: object) => mockedApiClient.apiPost.mockResolvedValue({ ok: status < 400, status, statusText: '', json: async () => body } as Response);

    it('només demana completar el que falta quan toca', async () => {
      answer(201, mockProposalDTO);
      await RefugeProposalsService.proposalCreateRefuge(mockLocation);
      expect(mockedApiClient.apiPost.mock.calls[0][1]).not.toHaveProperty('complete_missing');
      await RefugeProposalsService.proposalCreateRefuge(mockLocation, undefined, true);
      expect(mockedApiClient.apiPost.mock.calls[1][1]).toHaveProperty('complete_missing', true);
    });

    it('confirma només amb el que canvia, i un camp buidat va com a null', async () => {
      answer(200, { ...mockProposalDTO, status: 'pending' });
      const result = await RefugeProposalsService.confirmProposal('p1', { payload: { name: 'Nou', region: null, altitude: 0 } as any, comment: null });
      expect(mockedApiClient.apiPost).toHaveBeenCalledWith(expect.stringContaining('/refuges-proposals/p1/confirm/'), { payload: { name: 'Nou', region: null, altitude: 0 }, comment: null });
      expect(result.status).toBe('pending');
      await RefugeProposalsService.confirmProposal('p1', { payload: {} });
      expect(mockedApiClient.apiPost.mock.lastCall![1]).toEqual({ payload: {} });
    });

    it.each([
      ['proposal_already_confirmed', { status: 409 }],
      ['possible_duplicates', { duplicates: [{ id: 'r1', name: 'Vell', distance_m: 40 }] }],
    ])('un 409 real, que només es pot llegir un cop, conserva el codi %s', async (code, expected) => {
      const body = { error: code, code, possible_duplicates: [{ id: 'r1', name: 'Vell', distance_m: 40 }] };
      mockedApiClient.apiPost.mockResolvedValue(new Response(JSON.stringify(body), { status: 409 }));
      await expect(RefugeProposalsService.confirmProposal('p1', { payload: {} })).rejects.toMatchObject({ code, ...expected });
    });

    it('si ja estava confirmada, l\'error porta el codi', async () => {
      answer(409, { error: 'Ja confirmada', code: 'proposal_already_confirmed' });
      await expect(RefugeProposalsService.confirmProposal('p1', { payload: {} })).rejects.toMatchObject({ code: 'proposal_already_confirmed', status: 409 });
    });

    it('si ja no existeix, l\'error porta el codi', async () => {
      answer(404, { error: 'Proposal not found', code: 'proposal_not_found' });
      await expect(RefugeProposalsService.confirmProposal('p1', { payload: {} })).rejects.toMatchObject({ code: 'proposal_not_found', status: 404 });
    });

    it.each([400, 401, 404, 500])('un %i també falla', async (status) => {
      answer(status, {});
      await expect(RefugeProposalsService.confirmProposal('p1', { payload: {} })).rejects.toThrow();
    });
  });

  describe('listProposals', () => {
    it('should list all proposals', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: true,
        json: async () => [mockProposalDTO],
      } as Response);

      const result = await RefugeProposalsService.listProposals();

      expect(mockedApiClient.apiGet).toHaveBeenCalledWith(
        expect.stringContaining('/refuges-proposals/')
      );
      expect(result).toHaveLength(1);
    });

    it('should list proposals with status filter', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: true,
        json: async () => [mockProposalDTO],
      } as Response);

      await RefugeProposalsService.listProposals('pending');

      expect(mockedApiClient.apiGet).toHaveBeenCalledWith(
        expect.stringContaining('status=pending')
      );
    });

    it('should return empty array for non-array response', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: true,
        json: async () => ({ data: 'invalid' }),
      } as Response);

      const result = await RefugeProposalsService.listProposals();

      expect(result).toEqual([]);
    });

    it('should handle forbidden error (403)', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: false,
        status: 403,
        statusText: 'Forbidden',
        json: async () => ({ error: 'Forbidden' }),
      } as Response);

      await expect(RefugeProposalsService.listProposals())
        .rejects.toThrow('No tens permisos');
    });

    it('should handle validation error (400)', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({ error: 'Invalid filter' }),
      } as Response);

      await expect(RefugeProposalsService.listProposals())
        .rejects.toThrow('Invalid filter');
    });

    it('should handle unauthorized error (401)', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.listProposals())
        .rejects.toThrow('No estàs autenticat');
    });

    it('should handle server error (500)', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.listProposals())
        .rejects.toThrow('Error del servidor');
    });

    it('should handle unknown error status', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        json: async () => ({ error: 'Gateway error' }),
      } as Response);

      await expect(RefugeProposalsService.listProposals())
        .rejects.toThrow('Gateway error');
    });
  });

  describe('listMyProposals', () => {
    it('should list user proposals', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: true,
        json: async () => [mockProposalDTO],
      } as Response);

      const result = await RefugeProposalsService.listMyProposals();

      expect(mockedApiClient.apiGet).toHaveBeenCalledWith(
        expect.stringContaining('/my-refuges-proposals/')
      );
      expect(result).toHaveLength(1);
    });

    it('should return empty array for non-array response', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: true,
        json: async () => null,
      } as Response);

      const result = await RefugeProposalsService.listMyProposals();

      expect(result).toEqual([]);
    });

    it('should handle validation error (400)', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({ error: 'Invalid status' }),
      } as Response);

      await expect(RefugeProposalsService.listMyProposals())
        .rejects.toThrow('Invalid status');
    });

    it('should handle unauthorized error (401)', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.listMyProposals())
        .rejects.toThrow('No estàs autenticat');
    });

    it('should handle server error (500)', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.listMyProposals())
        .rejects.toThrow('Error del servidor');
    });

    it('should handle unknown error status', async () => {
      mockedApiClient.apiGet.mockResolvedValue({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        json: async () => ({ error: 'Service down' }),
      } as Response);

      await expect(RefugeProposalsService.listMyProposals())
        .rejects.toThrow('Service down');
    });
  });

  describe('approveProposal', () => {
    it('should approve a proposal successfully', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: true,
        json: async () => ({ message: 'Approved' }),
      } as Response);

      const result = await RefugeProposalsService.approveProposal('proposal-1');

      expect(mockedApiClient.apiPost).toHaveBeenCalledWith(
        expect.stringContaining('/refuges-proposals/proposal-1/approve/'),
        {}
      );
      expect(result).toBe(true);
    });

    it('should handle validation error (400)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({ error: 'Invalid proposal' }),
      } as Response);

      await expect(RefugeProposalsService.approveProposal('invalid'))
        .rejects.toThrow('Invalid proposal');
    });

    it('should handle unauthorized error (401)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.approveProposal('proposal-1'))
        .rejects.toThrow('No estàs autenticat');
    });

    it('should handle not found error (404)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.approveProposal('invalid-id'))
        .rejects.toThrow('No s\'ha trobat la proposta');
    });

    it('should handle conflict error (409)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 409,
        statusText: 'Conflict',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.approveProposal('proposal-1'))
        .rejects.toThrow('ja ha estat revisada');
    });

    it('should handle forbidden error (403)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 403,
        statusText: 'Forbidden',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.approveProposal('proposal-1'))
        .rejects.toThrow('No tens permisos');
    });

    it('should handle server error (500)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.approveProposal('proposal-1'))
        .rejects.toThrow('Error del servidor');
    });

    it('should handle unknown error status', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        json: async () => ({ error: 'Gateway error' }),
      } as Response);

      await expect(RefugeProposalsService.approveProposal('proposal-1'))
        .rejects.toThrow('Gateway error');
    });
  });

  describe('rejectProposal', () => {
    it('should reject a proposal without reason', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: true,
        json: async () => ({ message: 'Rejected' }),
      } as Response);

      const result = await RefugeProposalsService.rejectProposal('proposal-1');

      expect(mockedApiClient.apiPost).toHaveBeenCalledWith(
        expect.stringContaining('/refuges-proposals/proposal-1/reject/'),
        {}
      );
      expect(result).toBe(true);
    });

    it('should reject a proposal with reason', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: true,
        json: async () => ({ message: 'Rejected' }),
      } as Response);

      await RefugeProposalsService.rejectProposal('proposal-1', 'Invalid data');

      expect(mockedApiClient.apiPost).toHaveBeenCalledWith(
        expect.stringContaining('/refuges-proposals/proposal-1/reject/'),
        { reason: 'Invalid data' }
      );
    });

    it('should handle validation error (400)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({ error: 'Invalid reason' }),
      } as Response);

      await expect(RefugeProposalsService.rejectProposal('proposal-1', 'reason'))
        .rejects.toThrow('Invalid reason');
    });

    it('should handle unauthorized error (401)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.rejectProposal('proposal-1'))
        .rejects.toThrow('No estàs autenticat');
    });

    it('should handle not found error (404)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.rejectProposal('invalid-id'))
        .rejects.toThrow('No s\'ha trobat la proposta');
    });

    it('should handle conflict error (409)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 409,
        statusText: 'Conflict',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.rejectProposal('proposal-1'))
        .rejects.toThrow('ja ha estat revisada');
    });

    it('should handle forbidden error (403)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 403,
        statusText: 'Forbidden',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.rejectProposal('proposal-1'))
        .rejects.toThrow('No tens permisos');
    });

    it('should handle server error (500)', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => ({}),
      } as Response);

      await expect(RefugeProposalsService.rejectProposal('proposal-1'))
        .rejects.toThrow('Error del servidor');
    });

    it('should handle unknown error status', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        json: async () => ({ error: 'Gateway error' }),
      } as Response);

      await expect(RefugeProposalsService.rejectProposal('proposal-1'))
        .rejects.toThrow('Gateway error');
    });
  });

  describe('proposalCreateRefuge', () => {
    it('should create a create proposal', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: true,
        json: async () => mockProposalDTO,
      } as Response);

      await RefugeProposalsService.proposalCreateRefuge(mockLocation, 'New refuge');

      expect(mockedApiClient.apiPost).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          action: 'create',
          comment: 'New refuge',
        })
      );
    });

    it('should create a create proposal without comment', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: true,
        json: async () => mockProposalDTO,
      } as Response);

      await RefugeProposalsService.proposalCreateRefuge(mockLocation);

      expect(mockedApiClient.apiPost).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          action: 'create',
          comment: null,
        })
      );
    });
  });

  describe('proposalEditRefuge', () => {
    it('should create an update proposal', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: true,
        json: async () => mockProposalDTO,
      } as Response);

      await RefugeProposalsService.proposalEditRefuge(
        'refuge-1', 
        { name: 'Updated Name' }, 
        'Correcting name'
      );

      expect(mockedApiClient.apiPost).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          action: 'update',
          refuge_id: 'refuge-1',
          comment: 'Correcting name',
        })
      );
    });

    it('should create an update proposal without comment', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: true,
        json: async () => mockProposalDTO,
      } as Response);

      await RefugeProposalsService.proposalEditRefuge('refuge-1', { altitude: 2000 });

      expect(mockedApiClient.apiPost).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          action: 'update',
          refuge_id: 'refuge-1',
          comment: null,
        })
      );
    });
  });

  describe('proposalDeleteRefuge', () => {
    it('should create a delete proposal', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: true,
        json: async () => mockProposalDTO,
      } as Response);

      await RefugeProposalsService.proposalDeleteRefuge('refuge-1', 'Duplicate');

      expect(mockedApiClient.apiPost).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          action: 'delete',
          refuge_id: 'refuge-1',
          comment: 'Duplicate',
        })
      );
    });

    it('should create a delete proposal without comment', async () => {
      mockedApiClient.apiPost.mockResolvedValue({
        ok: true,
        json: async () => mockProposalDTO,
      } as Response);

      await RefugeProposalsService.proposalDeleteRefuge('refuge-1');

      expect(mockedApiClient.apiPost).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          action: 'delete',
          refuge_id: 'refuge-1',
          comment: null,
        })
      );
    });
  });
});

describe('createProposal / approveProposal: errors amb codi', () => {
  const res = (status: number, body: any): any => ({ ok: false, status, statusText: '', json: async () => body });

  it('409 possible_duplicates llança PossibleDuplicatesError amb la llista', async () => {
    mockedApiClient.apiPost.mockResolvedValueOnce(res(409, {
      error: 'possible_duplicates', code: 'possible_duplicates', message: 'Hi ha refugis',
      possible_duplicates: [{ id: 'r1', name: 'Refugi X', distance_m: 120 }],
    }));
    await expect(RefugeProposalsService.createProposal({ action: 'create', payload: { name: 'X' } as any }))
      .rejects.toMatchObject({ code: 'possible_duplicates', status: 409, duplicates: [{ id: 'r1', name: 'Refugi X', distance_m: 120 }] });
  });

  it.each(['user_blocked', 'age_not_confirmed'])('403 %s es conserva com a codi', async (code) => {
    mockedApiClient.apiPost.mockResolvedValueOnce(res(403, { error: code, code, message: 'no' }));
    await expect(RefugeProposalsService.createProposal({ action: 'delete', refuge_id: 'r1' }))
      .rejects.toMatchObject({ code, status: 403 });
  });

  it('approve 409 enllaç ja usat vs proposta ja revisada', async () => {
    mockedApiClient.apiPost.mockResolvedValueOnce(res(409, { error: 'A link of the proposal already belongs to another refuge', code: 'link_already_used' }));
    await expect(RefugeProposalsService.approveProposal('p1')).rejects.toMatchObject({ code: 'link_already_used' });
    mockedApiClient.apiPost.mockResolvedValueOnce(res(409, { error: 'The refuge of the proposal no longer exists', code: 'refuge_not_found' }));
    await expect(RefugeProposalsService.approveProposal('p1')).rejects.toMatchObject({ code: 'refuge_not_found' });
    mockedApiClient.apiPost.mockResolvedValueOnce(res(409, { error: 'Proposal is already approved' }));
    await expect(RefugeProposalsService.approveProposal('p1')).rejects.toMatchObject({ code: 'already_reviewed' });
  });
});

describe('cancelProposal / removeProposal', () => {
  const answer = (status: number, body: unknown = null) => ({ ok: status < 400, status, statusText: 'x', json: async () => body }) as Response;
  const gone = { error: 'Proposal not found', code: 'proposal_not_found' };
  beforeEach(() => jest.clearAllMocks());

  it('cancel·la amb POST i elimina amb DELETE', async () => {
    mockedApiClient.apiPost.mockResolvedValue(answer(204));
    mockedApiClient.apiDelete.mockResolvedValue(answer(204));
    await RefugeProposalsService.cancelProposal('p1');
    await RefugeProposalsService.removeProposal('p1');
    await expect(RefugeProposalsService.removeProposal('p1/approve')).rejects.toMatchObject({ code: 'invalid_id' });
    expect(mockedApiClient.apiPost).toHaveBeenCalledWith(expect.stringMatching(/\/refuges-proposals\/p1\/cancel\/$/), {});
    expect(mockedApiClient.apiDelete).toHaveBeenCalledWith(expect.stringMatching(/\/refuges-proposals\/p1\/$/));
  });

  it('si ja no hi és, està fet: el primer enviament havia arribat', async () => {
    mockedApiClient.apiPost.mockResolvedValue(answer(404, gone));
    mockedApiClient.apiDelete.mockResolvedValue(answer(404, gone));
    await expect(RefugeProposalsService.cancelProposal('p1')).resolves.toBeUndefined();
    await expect(RefugeProposalsService.removeProposal('p1')).resolves.toBeUndefined();
  });

  it('un 404 que no parla de la proposta és un error', async () => {
    mockedApiClient.apiPost.mockResolvedValue(answer(404));
    mockedApiClient.apiDelete.mockResolvedValue(answer(404));
    await expect(RefugeProposalsService.cancelProposal('p1')).rejects.toThrow();
    await expect(RefugeProposalsService.removeProposal('p1')).rejects.toThrow();
  });

  it('cancel·lar-ne una que ja han revisat falla amb codi', async () => {
    mockedApiClient.apiPost.mockResolvedValue(answer(409, { error: 'Proposal is already approved' }));
    await expect(RefugeProposalsService.cancelProposal('p1')).rejects.toMatchObject({ code: 'already_reviewed' });
  });

  it('eliminar-ne una d\'aprovada falla amb codi', async () => {
    mockedApiClient.apiDelete.mockResolvedValue(answer(409, { error: 'Proposal is already approved' }));
    await expect(RefugeProposalsService.removeProposal('p1')).rejects.toMatchObject({ code: 'already_reviewed' });
  });

  it('eliminar falla amb 500', async () => {
    mockedApiClient.apiDelete.mockResolvedValue(answer(500, { error: 'x' }));
    await expect(RefugeProposalsService.removeProposal('p1')).rejects.toThrow();
  });

  it('revisar-ne una de cancel·lada falla amb codi', async () => {
    mockedApiClient.apiPost.mockResolvedValue(answer(404, gone));
    await expect(RefugeProposalsService.approveProposal('p1')).rejects.toMatchObject({ code: 'proposal_not_found' });
    await expect(RefugeProposalsService.rejectProposal('p1')).rejects.toMatchObject({ code: 'proposal_not_found' });
  });
});
