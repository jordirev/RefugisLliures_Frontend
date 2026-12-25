import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { discard, enqueue, flush, forgetOutbox, pendingCount, queuedRefuges } from '../../../features/shared/outbox';
import { sendOrQueue } from '../../../features/shared/sendOrQueue';
import { EMPTY_DRAFT } from '../../../features/proposals/refugeDraft';
import { doubtRepository, proposalRepository, sessionRepository, userRepository } from '../../../repositories';

jest.mock('../../../repositories', () => ({ doubtRepository: { create: jest.fn(), answer: jest.fn() }, experienceRepository: {}, proposalRepository: { proposeCreate: jest.fn() }, visitRepository: {}, userRepository: { addVisited: jest.fn().mockResolvedValue({}) }, sessionRepository: { currentUser: jest.fn(), onChange: jest.fn() } }));

const create = doubtRepository.create as jest.Mock;
const as = (uid: string | null) => (sessionRepository.currentUser as jest.Mock).mockReturnValue(uid ? { uid } : null);
const client = { invalidateQueries: jest.fn() } as any;
const doubt = (message: string) => ({ kind: 'doubt' as const, refugeId: 'a', message });

describe('Bústia de sortida', () => {
  beforeEach(async () => { await AsyncStorage.clear(); create.mockReset().mockResolvedValue({}); as('marta'); });

  it('sense cobertura desa, i en tenir-ne envia i ho treu de la llista', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValueOnce({ isConnected: false });
    const send = jest.fn();
    expect(await sendOrQueue(doubt('Hi ha aigua?'), send)).toBe('queued');
    expect(send).not.toHaveBeenCalled();
    expect(await flush(client)).toBe(1);
    expect(create).toHaveBeenCalledWith({ refuge_id: 'a', message: 'Hi ha aigua?' });
    expect(await pendingCount()).toBe(0);
  });
  it('marcar com a visitat sense cobertura s\'envia després, amb el dia de la visita', async () => {
    await enqueue({ kind: 'visited', refugeId: 'a', date: '2026-12-20' });
    expect(await flush(client)).toBe(1);
    expect(userRepository.addVisited).toHaveBeenCalledWith('marta', 'a', '2026-12-20');
  });
  it('dues escriptures alhora no se\'n perd cap', async () => {
    await Promise.all([enqueue(doubt('1')), enqueue(doubt('2')), enqueue(doubt('3'))]);
    expect(await pendingCount()).toBe(3);
  });
  it('el que va escriure un altre compte no s\'envia amb aquest', async () => {
    await enqueue(doubt('de la Marta'));
    as('pau');
    expect(await flush(client)).toBe(0);
    expect(create).not.toHaveBeenCalled();
    as(null);
    await flush(client);
    expect(await pendingCount()).toBe(1);
  });
  it('si el compte canvia a mig enviar, la resta espera', async () => {
    await enqueue(doubt('1'));
    await enqueue(doubt('2'));
    create.mockImplementationOnce(async () => { as('pau'); return {}; });
    expect(await flush(client)).toBe(1);
    expect(create).toHaveBeenCalledTimes(1);
    as('marta');
    expect(await pendingCount()).toBe(1);
  });
  it('en esborrar un compte només se\'n va el seu', async () => {
    await enqueue(doubt('de la Marta'));
    as('pau');
    await enqueue(doubt('d\'en Pau'));
    await forgetOutbox('marta');
    expect(await flush(client)).toBe(1);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ message: 'd\'en Pau' }));
    expect(await pendingCount()).toBe(0);
  });
  it('un error del servidor es reintenta fins a cinc vegades; un rebuig s\'abandona', async () => {
    create.mockRejectedValue(Object.assign(new Error('500'), { status: 500 }));
    await enqueue(doubt('1'));
    for (let attempt = 1; attempt < 5; attempt += 1) await flush(client);
    expect(await pendingCount()).toBe(1);
    await flush(client);
    expect(await pendingCount()).toBe(0);
    create.mockRejectedValue(Object.assign(new Error('400'), { status: 400 }));
    await enqueue(doubt('2'));
    await flush(client);
    expect(await pendingCount()).toBe(0);
  });

  describe('Refugi nou', () => {
    const propose = proposalRepository.proposeCreate as jest.Mock;
    const payload = { name: 'Cabana' } as any;
    const refuge = { kind: 'refuge' as const, payload, comment: 'Hi vaig dormir.', form: { draft: { ...EMPTY_DRAFT, name: 'Cabana' }, comment: 'Hi vaig dormir.', approximate: false, approximateAltitude: false, dismissedIds: [] } };
    beforeEach(() => { propose.mockReset().mockResolvedValue({}); });

    it('s\'envia en tornar la connexió i deixa d\'estar pendent', async () => {
      await enqueue(refuge);
      expect(await queuedRefuges()).toEqual([expect.objectContaining({ failed: false, form: refuge.form })]);
      expect(await flush(client)).toBe(1);
      expect(propose).toHaveBeenCalledWith(payload, 'Hi vaig dormir.');
      expect(await queuedRefuges()).toEqual([]);
    });
    it.each([['rebutjat', 409, 1], ['amb el servidor caigut', 500, 5]])('%s, no es perd: es queda per revisar i no es torna a enviar sol', async (_case, status, attempts) => {
      propose.mockRejectedValue(Object.assign(new Error('x'), { status }));
      await enqueue(refuge);
      for (let attempt = 0; attempt < attempts; attempt += 1) await flush(client);
      expect(await queuedRefuges()).toEqual([expect.objectContaining({ failed: true, form: refuge.form })]);
      await flush(client);
      expect(propose).toHaveBeenCalledTimes(attempts);
    });
    it('descartar-lo es pot desfer', async () => {
      await enqueue(refuge);
      const [{ id }] = await queuedRefuges();
      const restore = await discard(id);
      expect(await queuedRefuges()).toEqual([]);
      await restore();
      expect(await queuedRefuges()).toHaveLength(1);
    });
    it('un altre compte no el veu', async () => {
      await enqueue(refuge);
      as('pau');
      expect(await queuedRefuges()).toEqual([]);
    });
  });
});
