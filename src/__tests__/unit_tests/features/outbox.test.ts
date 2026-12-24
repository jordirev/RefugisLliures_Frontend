import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { enqueue, flush, pendingCount } from '../../../features/shared/outbox';
import { sendOrQueue } from '../../../features/shared/sendOrQueue';
import { doubtRepository, sessionRepository, userRepository } from '../../../repositories';

jest.mock('../../../repositories', () => ({ doubtRepository: { create: jest.fn(), answer: jest.fn() }, experienceRepository: {}, visitRepository: {}, userRepository: { addVisited: jest.fn().mockResolvedValue({}) }, sessionRepository: { currentUser: jest.fn(), onChange: jest.fn() } }));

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
});
